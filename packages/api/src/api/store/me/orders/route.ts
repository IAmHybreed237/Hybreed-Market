// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SELLER_APPLICATION_MODULE } from "../../../../modules/seller-application/service"

/**
 * GET /store/me/orders — the seller's order book for the mobile app.
 *
 * Orders reach the seller through the order_seller link table (Mercur splits
 * a multi-vendor checkout into one order per seller, so every item in these
 * orders belongs to this shop). Each order is bucketed by the action it
 * needs from the seller: "action" (prepare / hand off), "progress"
 * (with delivery), or "done" (delivered / canceled / returned).
 */
const ACTION_FULFILLMENT = new Set([
  "not_fulfilled",
  "partially_fulfilled",
  "fulfilled",
])
const PROGRESS_FULFILLMENT = new Set([
  "shipped",
  "partially_shipped",
  "partially_delivered",
  "out_for_delivery",
])

const bucketOf = (o: any): "action" | "progress" | "done" => {
  if (o.status === "canceled") return "done"
  const f = o.fulfillment_status ?? "not_fulfilled"
  if (ACTION_FULFILLMENT.has(f)) return "action"
  if (PROGRESS_FULFILLMENT.has(f)) return "progress"
  return "done" // delivered / canceled / returned / unknown terminal
}

async function resolveSellerId(req: MedusaRequest): Promise<string | null> {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) return null
  const appService = req.scope.resolve(SELLER_APPLICATION_MODULE)
  const customerModule = req.scope.resolve("customer") as any
  const [customer] = await customerModule.listCustomers({ id: customerId })
  const applications = await appService.listSellerApplications(
    { customer_id: customerId },
    { order: { created_at: "DESC" }, take: 1 }
  )
  return (
    applications?.[0]?.seller_id ??
    (customer?.metadata?.seller_id as string | undefined) ??
    null
  )
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const sellerId = await resolveSellerId(req)
  if (!sellerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }

  const query = req.scope.resolve("query") as any
  const { data: links } = await query.graph({
    entity: "order_seller",
    fields: ["order_id"],
    filters: { seller_id: sellerId },
  })
  const orderIds = [
    ...new Set(
      ((links ?? []) as any[]).map((l) => l.order_id).filter(Boolean)
    ),
  ] as string[]

  if (!orderIds.length) {
    res.json({ orders: [], counts: { action: 0, progress: 0, done: 0 } })
    return
  }

  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "status",
      "fulfillment_status",
      "payment_status",
      "total",
      "currency_code",
      "created_at",
      "items.id",
      "items.title",
      "items.variant_title",
      "items.quantity",
      "items.thumbnail",
      "items.unit_price",
      "items.product.thumbnail",
      "customer.id",
      "customer.first_name",
      "customer.last_name",
      "customer.phone",
      "customer.email",
    ],
    filters: { id: orderIds },
    pagination: { take: 100, order: { created_at: "DESC" } },
  })

  const counts = { action: 0, progress: 0, done: 0 }
  const shaped = ((orders ?? []) as any[]).map((o) => {
    const bucket = bucketOf(o)
    counts[bucket]++
    const c = o.customer ?? {}
    return {
      id: o.id,
      display_id: o.display_id,
      bucket,
      status: o.status,
      fulfillment_status: o.fulfillment_status,
      payment_status: o.payment_status,
      total: o.total,
      currency_code: o.currency_code ?? "xaf",
      created_at: o.created_at,
      items: (o.items ?? []).map((i: any) => ({
        id: i.id,
        title: i.title,
        variant: i.variant_title ?? null,
        quantity: i.quantity ?? 1,
        thumbnail: i.thumbnail ?? i.product?.thumbnail ?? null,
        unit_price: i.unit_price ?? null,
      })),
      buyer: {
        name:
          [c.first_name, c.last_name].filter(Boolean).join(" ").trim() ||
          "Customer",
        phone: c.phone ?? null,
        email: c.email ?? null,
      },
    }
  })

  res.json({ orders: shaped, counts })
}
