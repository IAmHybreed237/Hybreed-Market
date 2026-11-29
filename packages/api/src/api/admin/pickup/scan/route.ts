// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { PICKUP_MODULE } from "../../../../modules/pickup/service"
import { resolvePickupCredential } from "../../../../lib/pickup-agent"

const READY = (f: any) =>
  !!f?.shipped_at && !f?.delivered_at && !f?.canceled_at

/**
 * POST /admin/pickup/scan - resolve a customer's pickup credential and list
 * every shipment ready to hand over.
 * Body: { token } (scanned QR) or { code, phone_tail } (spoken code).
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const cred = await resolvePickupCredential(req)
  if ("error" in cred) {
    res.status(cred.error.status).json({ message: cred.error.message })
    return
  }

  const pickup = req.scope.resolve(PICKUP_MODULE) as any
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const [{ data: cust }, { data: groups }] = await Promise.all([
    query.graph({
      entity: "customer",
      fields: ["id", "first_name", "last_name", "phone"],
      filters: { id: cred.customerId },
    }),
    query.graph({
      entity: "order_group",
      fields: [
        "id",
        "display_id",
        "status",
        "created_at",
        "orders.id",
        "orders.display_id",
        "orders.status",
        "orders.canceled_at",
        "orders.items.id",
        "orders.items.title",
        "orders.items.thumbnail",
        "orders.items.quantity",
        "orders.fulfillments.id",
        "orders.fulfillments.shipped_at",
        "orders.fulfillments.delivered_at",
        "orders.fulfillments.canceled_at",
      ],
      filters: { customer_id: cred.customerId },
    }),
  ])
  const customer = cust?.[0] ?? null

  const shipments: any[] = []
  for (const g of groups ?? []) {
    for (const o of g.orders ?? []) {
      if (o.canceled_at || o.status === "canceled") continue
      const handed = !!(await pickup.isHandedOver(o.id))
      const ready = (o.fulfillments ?? []).some(READY)
      shipments.push({
        order_id: o.id,
        order_display_id: o.display_id ?? null,
        order_group_id: g.id,
        order_no: g.display_id ?? null,
        items: (o.items ?? []).map((it: any) => ({
          title: it.title ?? null,
          thumbnail: it.thumbnail ?? null,
          quantity: it.quantity ?? 1,
        })),
        ready,
        handed_over: handed,
        deliverable: ready && !handed,
      })
    }
  }
  shipments.sort((a, b) =>
    a.deliverable === b.deliverable ? 0 : a.deliverable ? -1 : 1,
  )

  res.json({
    customer: {
      id: cred.customerId,
      name:
        [customer?.first_name, customer?.last_name]
          .filter(Boolean)
          .join(" ") || null,
      phone_tail: String(customer?.phone ?? "").replace(/\D/g, "").slice(-4),
    },
    shipments,
  })
}
