// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getOrdersListWorkflow } from "@medusajs/core-flows"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

const PAID = new Set(["captured", "authorized", "partially_captured"])
const RELEASED = new Set([
  "delivered",
  "canceled",
  "returned",
  "partially_returned",
])

function stateOf(o: any): string {
  const f = o.fulfillment_status ?? "not_fulfilled"
  if (f === "not_fulfilled" || f === "partially_fulfilled") {
    return "waiting_on_seller"
  }
  if (f === "fulfilled") return "waiting_for_buyer"
  return "on_the_way"
}

/**
 * GET /admin/escrow - platform-wide view of buyer money still held.
 *
 * Money sits in escrow once paid until the order is delivered. This lists
 * every paid-not-delivered order, NET of commission, with the seller and
 * a plain-language state, so ops can see what is stuck and where.
 * Query: ?limit=200 (default 100), ?seller_id=... (optional filter).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY) as any
  const limit = Math.min(Number(req.query.limit) || 100, 500)
  const sellerFilter = req.query.seller_id
    ? String(req.query.seller_id)
    : null

  // payment_status / fulfillment_status are derived fields — they only
  // exist on orders that came through getOrdersListWorkflow
  const { result: ordersResult } = await getOrdersListWorkflow(
    req.scope
  ).run({
    input: {
      fields: [
        "id",
        "display_id",
        "status",
        "canceled_at",
        "total",
        "currency_code",
        "created_at",
        "email",
        "items.id",
      ],
      variables: {
        filters: {},
        skip: 0,
        take: 500,
        order: { created_at: "DESC" },
      },
    },
  })
  const orders = (ordersResult as any)?.rows ?? ordersResult ?? []

  // seller per order via the order_seller link
  const { data: links } = await query.graph({
    entity: "order_seller",
    fields: ["order_id", "seller_id"],
  })
  const sellerByOrder = new Map<string, string>()
  for (const l of links ?? []) {
    if (l.order_id && l.seller_id) sellerByOrder.set(l.order_id, l.seller_id)
  }
  const sellerIds = [...new Set([...sellerByOrder.values()])]
  const sellerById = new Map<string, any>()
  if (sellerIds.length) {
    try {
      const sellerModule = req.scope.resolve("seller") as any
      const sellers = await sellerModule.listSellers({ id: sellerIds })
      for (const s of sellers ?? []) sellerById.set(s.id, s)
    } catch {
      // names are a convenience
    }
  }

  // commission per order, same derivation as the seller money page
  const itemIds: string[] = []
  const itemOrder = new Map<string, string>()
  for (const o of orders ?? []) {
    for (const it of o.items ?? []) {
      itemIds.push(it.id)
      itemOrder.set(it.id, o.id)
    }
  }
  const commissionByOrder = new Map<string, number>()
  if (itemIds.length) {
    try {
      const { data: lines } = await query.graph({
        entity: "commission_line",
        fields: ["item_id", "amount"],
        filters: { item_id: itemIds },
      })
      for (const l of lines ?? []) {
        const oid = itemOrder.get(l.item_id)
        if (!oid) continue
        commissionByOrder.set(
          oid,
          (commissionByOrder.get(oid) ?? 0) + Number(l.amount ?? 0)
        )
      }
    } catch {
      // zero commission lines means net equals gross
    }
  }

  const held: any[] = []
  let escrowTotal = 0
  const bySeller = new Map<string, { seller: any; total: number; count: number }>()

  for (const o of orders ?? []) {
    const paid = PAID.has(o.payment_status ?? "")
    const released = RELEASED.has(o.fulfillment_status ?? "")
    const canceled = o.status === "canceled" || !!o.canceled_at
    if (!paid || released || canceled) continue

    const sellerId = sellerByOrder.get(o.id) ?? null
    if (sellerFilter && sellerId !== sellerFilter) continue

    const net = Math.max(
      0,
      Math.round(Number(o.total ?? 0) - (commissionByOrder.get(o.id) ?? 0))
    )
    escrowTotal += net
    const seller = sellerId ? sellerById.get(sellerId) : null
    held.push({
      order_id: o.id,
      display_id: o.display_id ?? null,
      created_at: o.created_at ?? null,
      email: o.email ?? null,
      amount: net,
      currency_code: o.currency_code ?? "xaf",
      state: stateOf(o),
      fulfillment_status: o.fulfillment_status ?? "not_fulfilled",
      seller: seller
        ? { id: seller.id, name: seller.name ?? null }
        : sellerId
          ? { id: sellerId, name: null }
          : null,
    })

    const key = sellerId ?? "_unknown"
    const agg = bySeller.get(key) ?? { seller, total: 0, count: 0 }
    agg.total += net
    agg.count += 1
    bySeller.set(key, agg)
  }

  res.json({
    escrow_total: escrowTotal,
    count: held.length,
    held: held.slice(0, limit),
    by_seller: [...bySeller.entries()]
      .map(([id, v]) => ({
        seller_id: id === "_unknown" ? null : id,
        seller_name: v.seller?.name ?? null,
        total: v.total,
        orders: v.count,
      }))
      .sort((a, b) => b.total - a.total),
  })
}
