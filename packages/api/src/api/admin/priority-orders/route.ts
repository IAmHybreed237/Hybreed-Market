import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

/**
 * GET /admin/priority-orders — the ops queue for paid "priority" orders.
 *
 * An order is priority when its order group contained the Hybreed Priority
 * fee item; order-priority.ts stamps order.metadata at placement time.
 * follow_up_due_at is the 24h first-contact promise attached to the fee.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY) as any
  const limit = Math.min(Number(req.query.limit) || 50, 200)

  const fields = [
    "id",
    "display_id",
    "status",
    "created_at",
    "email",
    "metadata",
    "order_group_id",
    "shipping_address.first_name",
    "shipping_address.last_name",
    "shipping_address.phone",
  ]

  // fetch a window of recent orders, then keep only flagged ones — metadata
  // is jsonb and not filterable through the query graph
  const { data: recent } = await query.graph({
    entity: "order",
    fields,
    filters: {},
    pagination: { skip: 0, take: 400, order: { created_at: "DESC" } },
  })

  const flagged = (recent ?? []).filter(
    (o: any) => o?.metadata?.priority === true,
  )

  const pending = flagged
    .filter((o: any) => !o?.metadata?.priority_handled)
    .slice(0, limit)

  const shaped = pending.map((o: any) => {
    const a = o.shipping_address ?? {}
    return {
      id: o.id,
      display_id: o.display_id,
      order_group_id: o.order_group_id,
      status: o.status,
      created_at: o.created_at,
      follow_up_due_at: o.metadata?.follow_up_due_at ?? null,
      overdue:
        !!o.metadata?.follow_up_due_at &&
        new Date(o.metadata.follow_up_due_at).getTime() < Date.now(),
      customer: {
        name: [a.first_name, a.last_name].filter(Boolean).join(" ") || null,
        phone: a.phone ?? null,
        email: o.email ?? null,
      },
    }
  })

  res.json({ count: shaped.length, orders: shaped })
}

/**
 * POST /admin/priority-orders — mark a priority order's follow-up done.
 * Body: { order_id }
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = req.body as Record<string, unknown> | undefined
  const orderId = String(body?.order_id ?? "")
  if (!orderId) {
    res.status(400).json({ message: "order_id is required" })
    return
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY) as any
  const { data } = await query.graph({
    entity: "order",
    fields: ["id", "metadata"],
    filters: { id: orderId },
  })
  const order: any = data?.[0]
  if (!order) {
    res.status(404).json({ message: "Order not found" })
    return
  }
  if (order.metadata?.priority !== true) {
    res.status(400).json({ message: "Order is not flagged priority" })
    return
  }

  const orderService = req.scope.resolve(Modules.ORDER) as any
  await orderService.updateOrders(orderId, {
    metadata: {
      ...order.metadata,
      priority_handled: true,
      priority_handled_at: new Date().toISOString(),
    },
  })

  res.json({ ok: true })
}
