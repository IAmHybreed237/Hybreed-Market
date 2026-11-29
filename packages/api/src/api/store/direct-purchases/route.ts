// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  addShippingMethodToCartWorkflow,
  addToCartWorkflow,
  createOrderFulfillmentWorkflow,
  createPaymentCollectionForCartWorkflow,
  createPaymentSessionsWorkflow,
  markOrderFulfillmentAsShippedWorkflow,
  updateCartWorkflow,
} from "@medusajs/medusa/core-flows"
import {
  completeCartWithSplitOrdersWorkflow,
  createSellerShippingOptionsWorkflow,
} from "@mercurjs/core/workflows"

const WALLET_PROVIDER_ID = "pp_wallet_wallet"
const MEETUP_CODE = "meetup"

const toNum = (v: unknown): number => {
  if (v == null) return 0
  if (typeof v === "number") return v
  const n = (v as { numeric?: unknown })?.numeric
  return n == null ? Number(v) : Number(n)
}

/** Shipping options linked to a seller (fulfillment_shipping_option_seller link). */
const sellerShippingOptions = async (query: any, sellerId: string) => {
  const { data } = await query.graph({
    entity: "shipping_option",
    fields: [
      "id",
      "name",
      "service_zone_id",
      "shipping_profile_id",
      "provider_id",
      "type.code",
    ],
    filters: { seller: { id: sellerId } },
  })
  return (data ?? []) as any[]
}

/** Lazily create a free "Meetup — hand delivery" option per shipping profile
 *  the purchase touches, copying zone/provider from an existing seller option. */
const ensureMeetupOptions = async (
  req: MedusaRequest,
  query: any,
  sellerId: string,
  profileIds: string[],
): Promise<Map<string, string>> => {
  const existing = await sellerShippingOptions(query, sellerId)
  const meetupByProfile = new Map<string, string>()
  for (const o of existing) {
    if (o.type?.code === MEETUP_CODE) {
      meetupByProfile.set(o.shipping_profile_id, o.id)
    }
  }
  const missing = profileIds.filter(p => !meetupByProfile.has(p))
  if (!missing.length) return meetupByProfile

  const template = existing.find(o => o.service_zone_id) ?? existing[0]
  if (!template?.service_zone_id) {
    throw new Error("Seller has no shipping setup for direct purchases")
  }

  const wfEngine = req.scope.resolve(Modules.WORKFLOW_ENGINE)
  await wfEngine.run(createSellerShippingOptionsWorkflow, {
    input: {
      seller_id: sellerId,
      shipping_options: missing.map(profileId => ({
        name: "Meetup — hand delivery",
        price_type: "flat",
        provider_id: template.provider_id ?? "manual_manual",
        service_zone_id: template.service_zone_id,
        shipping_profile_id: profileId,
        type: {
          label: "Meetup",
          description: "Hand over in person — no delivery fee.",
          code: MEETUP_CODE,
        },
        prices: [{ currency_code: "xaf", amount: 0 }],
        rules: [
          { attribute: "enabled_in_store", value: "true", operator: "eq" },
          { attribute: "is_return", value: "false", operator: "eq" },
        ],
      })),
    },
  })

  const after = await sellerShippingOptions(query, sellerId)
  for (const o of after) {
    if (o.type?.code === MEETUP_CODE) {
      meetupByProfile.set(o.shipping_profile_id, o.id)
    }
  }
  return meetupByProfile
}

/**
 * POST /store/direct-purchases - buy from a seller in person (street deal).
 * Body: { seller_id, items: [{ variant_id, quantity }], note? }
 *
 * Rides the normal cart → order pipeline so the payment is captured by the
 * wallet provider and the order lands in escrow like any other purchase.
 * Shipping is a free "meetup" option; the buyer confirms receipt to release.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }

  const sellerId = String(req.body?.seller_id ?? "")
  const items = Array.isArray(req.body?.items) ? req.body.items : []
  const note = req.body?.note ? String(req.body.note) : undefined
  if (!sellerId || !items.length) {
    res.status(400).json({ message: "seller_id and items are required" })
    return
  }
  const cleanItems = items
    .map((i: any) => ({
      offer_id: String(i?.offer_id ?? i?.variant_id ?? ""),
      quantity: Math.floor(Number(i?.quantity)),
    }))
    .filter(i => i.offer_id && i.quantity > 0)
  if (!cleanItems.length || cleanItems.length !== items.length) {
    res.status(400).json({ message: "Invalid items" })
    return
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const cartModule = req.scope.resolve(Modules.CART) as any
  const customerModule = req.scope.resolve("customer") as any
  const wfEngine = req.scope.resolve(Modules.WORKFLOW_ENGINE)

  try {
    // --- every offer must belong to this seller; that check is also the
    // seller-existence check (no offers = nothing to buy) ---
    const offerIds = cleanItems.map(i => i.offer_id)
    const { data: offers } = await query.graph({
      entity: "offer",
      fields: ["id", "variant_id", "product_id", "shipping_profile_id"],
      filters: { seller_id: sellerId, id: offerIds },
    })
    const offerById = new Map((offers ?? []).map((o: any) => [o.id, o]))
    const bad = cleanItems.filter(i => !offerById.has(i.offer_id))
    if (bad.length || !offers?.length) {
      res.status(400).json({ message: "Those items are not sold by this seller" })
      return
    }

    // --- region + customer ---
    const { data: regions } = await query.graph({
      entity: "region",
      fields: ["id", "name", "currency_code"],
    })
    const region =
      (regions ?? []).find((r: any) => r.currency_code === "xaf") ?? regions?.[0]
    if (!region) {
      res.status(500).json({ message: "No region configured" })
      return
    }

    const [customer] = await customerModule.listCustomers({ id: [customerId] })
    const email = customer?.email ?? "guest@hybreed"

    // --- meetup shipping options per profile ---
    const profileIds = [
      ...new Set(
        cleanItems
          .map(i => offerById.get(i.offer_id)?.shipping_profile_id)
          .filter(Boolean),
      ),
    ]
    const meetupByProfile = await ensureMeetupOptions(
      req,
      query,
      sellerId,
      profileIds,
    )

    // --- cart pipeline (workflows hydrate line items + validate address) ---
    const { data: channels } = await query.graph({
      entity: "sales_channel",
      fields: ["id"],
    })
    const salesChannelId = channels?.[0]?.id
    const cart = await cartModule.createCarts({
      region_id: region.id,
      currency_code: (region.currency_code ?? "xaf").toLowerCase(),
      email,
      ...(salesChannelId ? { sales_channel_id: salesChannelId } : {}),
    })
    await wfEngine.run(addToCartWorkflow, {
      input: {
        cart_id: cart.id,
        items: cleanItems.map(i => ({
          offer_id: i.offer_id,
          variant_id: offerById.get(i.offer_id)?.variant_id,
          quantity: i.quantity,
          requires_shipping: true,
          metadata: { offer_id: i.offer_id },
        })),
      },
    })
    await wfEngine.run(updateCartWorkflow, {
      input: {
        id: cart.id,
        customer_id: customerId,
        email,
        shipping_address: {
          first_name: customer?.first_name ?? "Hybreed",
          last_name: customer?.last_name ?? "Customer",
          address_1: "Direct meetup",
          city: "Douala",
          province: "Littoral",
          country_code: "cm",
        },
      },
    })

    // one shipping method per distinct profile — meetup option for each
    for (const profileId of profileIds) {
      const optionId = meetupByProfile.get(profileId)
      if (!optionId) {
        throw new Error(`No meetup shipping option for profile ${profileId}`)
      }
      await wfEngine.run(addShippingMethodToCartWorkflow, {
        input: {
          cart_id: cart.id,
          options: [{ id: optionId, data: {} }],
        },
      })
    }

    const { result: pc } = await wfEngine.run(
      createPaymentCollectionForCartWorkflow,
      { input: { cart_id: cart.id } },
    )
    const paymentCollectionId =
      (pc as any)?.id ?? (pc as any)?.payment_collection?.id
    if (!paymentCollectionId) throw new Error("No payment collection")

    await wfEngine.run(createPaymentSessionsWorkflow, {
      input: {
        payment_collection_id: paymentCollectionId,
        provider_id: WALLET_PROVIDER_ID,
        customer_id: customerId,
        data: {},
      },
    })

    // Mercur's split-order completion creates the order group that the
    // wallet-debit subscriber and escrow flows key off.
    const { result: completion } = await wfEngine.run(
      completeCartWithSplitOrdersWorkflow,
      { input: { cart_id: cart.id } },
    )
    const orderGroupId = (completion as any)?.order_group_id
    if (!orderGroupId) throw new Error("Order was not created")

    // --- orders live inside the group (split per seller; ours is one) ---
    const { data: groups } = await query.graph({
      entity: "order_group",
      fields: [
        "id",
        "orders.id",
        "orders.metadata",
        "orders.items.*",
        "orders.shipping_address.*",
      ],
      filters: { id: orderGroupId },
    })
    const orders = (groups?.[0] as any)?.orders ?? []
    const orderIds = orders.map((o: any) => o.id)
    if (!orderIds.length) throw new Error("Order group has no orders")

    // --- mark as a direct purchase + attach note ---
    const orderModule = req.scope.resolve(Modules.ORDER) as any
    for (const order of orders) {
      try {
        await orderModule.updateOrders(order.id, {
          metadata: {
            ...(order?.metadata ?? {}),
            direct_purchase: true,
            delivery_mode: "meetup",
            seller_id: sellerId,
            order_group_id: orderGroupId,
            ...(note ? { buyer_note: note } : {}),
          },
        })
      } catch (e: any) {
        req.scope.resolve("logger")?.warn?.(
          `direct-purchase: metadata update failed for ${order.id}: ${e?.message ?? e}`,
        )
      }
    }

    // --- fulfillment: meetup orders are "shipped" instantly (hand delivery
    // happens in person); the buyer's confirm-delivery marks it delivered ---
    for (const order of orders) {
      const orderItems = order.items ?? []
      if (!orderItems.length) continue
      try {
        const { result: fulfillment } = await wfEngine.run(
          createOrderFulfillmentWorkflow,
          {
            input: {
              order_id: order.id,
              items: orderItems.map((i: any) => ({
                id: i.id,
                quantity: toNum(i.quantity),
              })),
            },
          },
        )
        const fulfillmentId = (fulfillment as any)?.id
        if (fulfillmentId) {
          await wfEngine
            .run(markOrderFulfillmentAsShippedWorkflow, {
              input: {
                orderId: order.id,
                fulfillmentId,
                shippedAt: new Date().toISOString(),
                labels: [],
                data: {},
              },
            })
            .catch(() => {})
        }
      } catch (e) {
        // fulfillment can lag — the order still stands; the confirm
        // endpoint creates it lazily if needed
        req.scope.resolve("logger")?.warn?.(
          `direct-purchase: fulfillment creation failed for ${order.id}: ${(e as any)?.message ?? e} ${(e as any)?.stack ?? ""}`,
        )
      }
    }

    res.json({
      ok: true,
      order_group_id: orderGroupId,
      order_ids: orderIds,
    })
  } catch (error: any) {
    const status = error?.status ?? 500
    req.scope.resolve("logger")?.error?.(`direct-purchase failed: ${error?.stack ?? error}`)
    res.status(status).json({ message: error?.message ?? "Purchase failed" })
  }
}
