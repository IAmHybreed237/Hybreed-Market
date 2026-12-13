import { ExecArgs } from "@medusajs/framework/types"
import type { CreateOfferDTO } from "@mercurjs/types"
import {
  approveSellerWorkflow,
  createOffersWorkflow,
  createSellerAccountWorkflow,
  createSellerShippingOptionsWorkflow,
  createSellerStockLocationsWorkflow,
  createProductsWorkflow,
} from "@mercurjs/core/workflows"
import {
  createLocationFulfillmentSetWorkflow,
  createServiceZonesWorkflow,
  createShippingProfilesWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"
import { Modules } from "@medusajs/framework/utils"

/**
 * Creates the "Hybreed Services" platform seller and the 500 FCFA
 * "Hybreed Priority" offer. Buyers opt into priority handling by adding
 * that offer to their cart — it rides the normal cart → order pipeline,
 * so wallet and NotchPay sessions cover it automatically.
 *
 * Idempotent: safe to re-run; prints the offer id at the end, which the
 * mobile app needs as EXPO_PUBLIC_PRIORITY_OFFER_ID.
 *
 * Run: node ./node_modules/@medusajs/cli/cli.js exec ./src/scripts/setup-priority-fee.ts
 */

const SELLER_EMAIL = "services@hybreed.dev"
const SELLER_PASSWORD = "supersecret"
const PRODUCT_HANDLE = "hybreed-priority"
const OFFER_SKU = "HYBREED-PRIORITY"
const FEE = 500

export default async function setupPriorityFee({ container }: ExecArgs) {
  const query = container.resolve("query") as any
  const logger = container.resolve("logger") as any

  // ---------- platform seller ----------
  const { data: existingSellers } = await query.graph({
    entity: "seller",
    fields: ["id"],
    filters: { email: SELLER_EMAIL },
  })
  let seller = existingSellers[0]

  if (!seller) {
    const authModuleService = container.resolve(Modules.AUTH) as any
    let authIdentityId: string
    const reg = await authModuleService.register("emailpass", {
      body: { email: SELLER_EMAIL, password: SELLER_PASSWORD },
    })
    if (reg.success && reg.authIdentity) {
      authIdentityId = reg.authIdentity.id
    } else {
      const [pi] = await authModuleService.listProviderIdentities({
        entity_id: SELLER_EMAIL,
        provider: "emailpass",
      })
      authIdentityId = pi.auth_identity_id!
    }

    const { result: created } = await createSellerAccountWorkflow(container).run({
      input: {
        auth_identity_id: authIdentityId,
        member_email: SELLER_EMAIL,
        first_name: "Hybreed",
        last_name: "Services",
        seller: {
          name: "Hybreed Services",
          email: SELLER_EMAIL,
          currency_code: "xaf",
          description: "Platform services — priority handling and fees.",
          metadata: { platform: true },
        },
      },
    })
    seller = created
    await approveSellerWorkflow(container).run({
      input: { seller_id: seller.id },
    })
    logger.info(`Platform seller created: ${seller.id}`)
  } else {
    logger.info(`Platform seller exists: ${seller.id}`)
  }

  // ---------- shipping plumbing (needed so its order group is fulfillable) ----------
  const { data: members } = await query.graph({
    entity: "member",
    fields: ["id"],
    filters: { email: SELLER_EMAIL },
  })
  const memberId = members[0]?.id
  if (!memberId) throw new Error("Hybreed Services member not found")

  const { data: locs } = await query.graph({
    entity: "stock_location",
    fields: ["id"],
    filters: { name: "Hybreed Services" },
  })
  let stockLocation = locs[0]

  if (!stockLocation) {
    const { result: stockLocations } =
      await createSellerStockLocationsWorkflow(container).run({
        input: {
          seller_id: seller.id,
          locations: [
            {
              name: "Hybreed Services",
              address: { city: "Douala", country_code: "cm", address_1: "Douala" },
            },
          ],
        },
      })
    stockLocation = stockLocations[0]

    const link = container.resolve("link") as any
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: stockLocation.id },
      [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
    })

    const { data: channels } = await query.graph({
      entity: "sales_channel",
      fields: ["id"],
      filters: {},
    })
    if (channels[0]?.id) {
      await linkSalesChannelsToStockLocationWorkflow(container).run({
        input: { id: stockLocation.id, add: [channels[0].id] },
      })
    }

    await createLocationFulfillmentSetWorkflow(container).run({
      input: {
        location_id: stockLocation.id,
        fulfillment_set_data: { name: "Hybreed Services", type: "shipping" },
      },
    })
    logger.info(`Stock location created: ${stockLocation.id}`)
  }

  const { data: profiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
    filters: {},
  })
  let shippingProfileId = profiles[0]?.id
  if (!shippingProfileId) {
    const {
      result: [p],
    } = await createShippingProfilesWorkflow(container).run({
      input: { data: [{ name: "Marketplace Shipping", type: "default" }] },
    })
    shippingProfileId = p.id
  }

  // service zone + free "included" option — priority orders carry no delivery cost
  const { data: existingOpts } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "type.code"],
    filters: { seller: { id: seller.id } },
  })
  if (!existingOpts?.length) {
    const {
      data: [locWithSet],
    } = await query.graph({
      entity: "stock_location",
      fields: ["id", "fulfillment_sets.id"],
      filters: { id: stockLocation.id },
    })
    const fulfillmentSetId = locWithSet?.fulfillment_sets?.[0]?.id
    if (fulfillmentSetId) {
      const { result: zones } = await createServiceZonesWorkflow(container).run({
        input: {
          data: [
            {
              fulfillment_set_id: fulfillmentSetId,
              name: "Hybreed Services zones",
              geo_zones: [{ country_code: "cm", type: "country" as const }],
            },
          ],
        },
      })
      await createSellerShippingOptionsWorkflow(container).run({
        input: {
          seller_id: seller.id,
          shipping_options: [
            {
              name: "Included — Hybreed service",
              price_type: "flat",
              provider_id: "manual_manual",
              service_zone_id: zones[0].id,
              shipping_profile_id: shippingProfileId,
              type: {
                label: "Included",
                description: "Platform service — no delivery.",
                code: "hybreed-service",
              },
              prices: [{ currency_code: "xaf", amount: 0 }],
              rules: [
                { attribute: "enabled_in_store", value: "true", operator: "eq" },
                { attribute: "is_return", value: "false", operator: "eq" },
              ],
            },
          ],
        },
      })
      logger.info("Shipping option created")
    }
  }

  // ---------- fee product ----------
  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["id", "variants.id"],
    filters: { handle: PRODUCT_HANDLE },
  })
  let product = existingProducts[0]

  if (!product) {
    const { result: products } = await createProductsWorkflow(container).run({
      input: {
        created_by: memberId,
        products: [
          {
            title: "Hybreed Priority — Traitement prioritaire",
            handle: PRODUCT_HANDLE,
            subtitle: "Special attention to your order",
            description:
              "Platform service: an agent personally follows up your order until it arrives.",
            status: "published",
            variants: [{ title: "Per order", sku: OFFER_SKU }],
            seller_ids: [seller.id],
            metadata: { service_fee: true },
          },
        ],
      } as any,
    })
    product = products[0]
    logger.info(`Fee product created: ${product.id}`)
  } else {
    logger.info(`Fee product exists: ${product.id}`)
  }

  // ---------- offer (the purchasable unit) ----------
  const { data: prod } = await query.graph({
    entity: "product",
    fields: ["id", "variants.id", "variants.sku"],
    filters: { id: product.id },
  })
  const variant = (prod[0] as any).variants?.find(
    (v: any) => v.sku === OFFER_SKU,
  ) ?? (prod[0] as any).variants?.[0]
  if (!variant) throw new Error("Priority variant not found")

  const { data: existingOffers } = await query.graph({
    entity: "offer",
    fields: ["id"],
    filters: { sku: OFFER_SKU },
  })

  let offer = existingOffers?.[0]
  if (!offer) {
    const offers: CreateOfferDTO[] = [
      {
        seller_id: seller.id,
        created_by: memberId,
        sku: OFFER_SKU,
        variant_id: variant.id,
        shipping_profile_id: shippingProfileId,
        inventory_items: [
          {
            sku: OFFER_SKU,
            stock_levels: [
              { location_id: stockLocation.id, stocked_quantity: 999999 },
            ],
          },
        ],
        prices: [{ amount: FEE, currency_code: "xaf" }],
      },
    ]
    const { result: created } = await createOffersWorkflow(container).run({
      input: { offers },
    })
    offer = created?.[0]
    logger.info(`Offer created: ${offer?.id}`)
  }

  logger.info(`\nSet in apps/mobile/.env:\nEXPO_PUBLIC_PRIORITY_OFFER_ID=${offer?.id ?? "(check offer list)"}\n`)
}
