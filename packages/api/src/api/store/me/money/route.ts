// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { getOrdersListWorkflow } from "@medusajs/core-flows"
import { SELLER_APPLICATION_MODULE } from "../../../../modules/seller-application/service"

/**
 * GET /store/me/money — the seller's money page in one payload.
 *
 *   available    — released earnings minus recorded payouts: what could
 *                  be withdrawn today
 *   escrow_total — sum of `held`, buyer money still in escrow
 *   held[]       — per-order escrow rows, net of commission, with a
 *                  plain-language state telling the seller what releases it
 *   payouts[]    — recorded payout history
 *
 * Amounts are NET of commission lines recorded against the order's items —
 * the seller must never expect a gross figure they won't receive.
 */

const PAID = new Set(["captured", "authorized", "partially_captured"])
const RELEASED = new Set([
  "delivered",
  "canceled",
  "returned",
  "partially_returned",
])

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

/** What the seller reads — the state also teaches what releases the money. */
function stateOf(o: any): string {
  const f = o.fulfillment_status ?? "not_fulfilled"
  if (f === "not_fulfilled" || f === "partially_fulfilled") {
    return "waiting_on_you" // prepare it — the money moves when you do
  }
  if (f === "fulfilled") return "waiting_for_buyer" // at pickup / ready
  return "on_the_way" // shipped / out for delivery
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
    res.json({
      available: 0,
      escrow_total: 0,
      currency_code: "xaf",
      held: [],
      payouts: [],
    })
    return
  }

  // payment_status / fulfillment_status are NOT stored or graph-resolvable —
  // Medusa derives them from payment_collections + fulfillments inside
  // getOrdersListWorkflow. Reading them off a raw graph query yields
  // undefined for every order, which would silently empty this page.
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
        "items.id",
      ],
      variables: {
        filters: { id: orderIds },
        skip: 0,
        take: 200,
        order: { created_at: "DESC" },
      },
    },
  })
  const orders = (ordersResult as any)?.rows ?? ordersResult ?? []

  // commission per order — lines are recorded against order items; the
  // rate is 0% today but the math stays correct if that ever changes
  const itemIds = [] as string[]
  const itemOrder = new Map<string, string>()
  for (const o of (orders ?? []) as any[]) {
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
      for (const l of (lines ?? []) as any[]) {
        const oid = itemOrder.get(l.item_id)
        if (!oid) continue
        commissionByOrder.set(
          oid,
          (commissionByOrder.get(oid) ?? 0) + Number(l.amount ?? 0)
        )
      }
    } catch {
      // commission is a deduction — failing here must not inflate or
      // block the seller's numbers; zero lines means net equals gross
    }
  }

  const held: any[] = []
  let escrowTotal = 0
  let releasedTotal = 0
  let currency = "xaf"

  for (const o of (orders ?? []) as any[]) {
    if (o.currency_code) currency = o.currency_code
    const net = Math.max(
      0,
      Math.round(Number(o.total ?? 0) - (commissionByOrder.get(o.id) ?? 0))
    )
    const paid = PAID.has(o.payment_status ?? "")
    const released = RELEASED.has(o.fulfillment_status ?? "")
    const canceled = o.status === "canceled" || !!o.canceled_at

    if (!paid || canceled) continue
    if (released) {
      // delivered money is the seller's — canceled/returned never was
      if (o.fulfillment_status === "delivered") releasedTotal += net
      continue
    }
    escrowTotal += net
    held.push({
      order_id: o.id,
      display_id: o.display_id ?? null,
      created_at: o.created_at ?? null,
      amount: net,
      state: stateOf(o),
    })
  }

  // recorded payouts — the payout_seller link is Mercur's; the table is
  // empty until ops starts paying out, so fail soft to zero
  const payouts: any[] = []
  let payoutSum = 0
  try {
    const { data: pLinks } = await query.graph({
      entity: "payout_seller",
      fields: ["payout_id"],
      filters: { seller_id: sellerId },
    })
    const payoutIds = [
      ...new Set(((pLinks ?? []) as any[]).map((l) => l.payout_id)),
    ]
    if (payoutIds.length) {
      const { data: rows } = await query.graph({
        entity: "payout",
        fields: ["id", "amount", "currency_code", "created_at"],
        filters: { id: payoutIds },
        pagination: { take: 50, order: { created_at: "DESC" } },
      })
      for (const p of (rows ?? []) as any[]) {
        const amount = Number(p.amount ?? 0)
        payoutSum += amount
        payouts.push({
          id: p.id,
          amount,
          created_at: p.created_at ?? null,
        })
      }
    }
  } catch {
    // no payouts recorded yet — nothing to subtract
  }

  res.json({
    available: Math.max(0, Math.round(releasedTotal - payoutSum)),
    escrow_total: escrowTotal,
    currency_code: currency,
    held,
    payouts,
  })
}
