// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { markOrderFulfillmentAsDeliveredWorkflow } from "@medusajs/core-flows"
import { PICKUP_MODULE } from "../../../../modules/pickup/service"
import { resolvePickupCredential } from "../../../../lib/pickup-agent"

/**
 * POST /admin/pickup/handover - mark shipments physically handed over.
 * Body: { token | code+phone_tail, order_ids: [...], agent_note? }
 * Each order is verified against the credential's customer, must have a
 * live shipment, and can only be handed over once.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const cred = await resolvePickupCredential(req)
  if ("error" in cred) {
    res.status(cred.error.status).json({ message: cred.error.message })
    return
  }

  const orderIds = Array.isArray(req.body?.order_ids)
    ? req.body.order_ids.map(String)
    : []
  if (!orderIds.length) {
    res.status(400).json({ message: "order_ids is required" })
    return
  }

  const agentId =
    (req.auth_context?.actor_id as string | undefined) ?? null
  const agentNote = req.body?.agent_note
    ? String(req.body.agent_note)
    : null
  const pickup = req.scope.resolve(PICKUP_MODULE) as any
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: groups } = await query.graph({
    entity: "order_group",
    fields: [
      "id",
      "orders.id",
      "orders.status",
      "orders.canceled_at",
      "orders.fulfillments.id",
      "orders.fulfillments.shipped_at",
      "orders.fulfillments.delivered_at",
      "orders.fulfillments.canceled_at",
    ],
    filters: { customer_id: cred.customerId },
  })
  const owned = new Map<string, { groupId: string; order: any }>()
  for (const g of groups ?? [])
    for (const o of g.orders ?? []) owned.set(o.id, { groupId: g.id, order: o })

  const delivered: string[] = []
  const skipped: { order_id: string; reason: string }[] = []

  for (const orderId of orderIds) {
    const hit = owned.get(orderId)
    if (!hit) {
      skipped.push({ order_id: orderId, reason: "not this customer's order" })
      continue
    }
    const { groupId, order } = hit
    if (order.canceled_at || order.status === "canceled") {
      skipped.push({ order_id: orderId, reason: "order canceled" })
      continue
    }
    const pending = (order.fulfillments ?? []).filter(
      (f: any) => f.shipped_at && !f.delivered_at && !f.canceled_at,
    )
    if (!pending.length) {
      skipped.push({ order_id: orderId, reason: "no shipment to hand over" })
      continue
    }
    if (await pickup.isHandedOver(orderId)) {
      skipped.push({ order_id: orderId, reason: "already handed over" })
      continue
    }

    try {
      await pickup.handover({
        orderId,
        orderGroupId: groupId,
        customerId: cred.customerId,
        method: cred.method,
        redeemedBy: agentId,
        agentNote,
      })
    } catch {
      skipped.push({ order_id: orderId, reason: "already handed over" })
      continue
    }

    for (const f of pending) {
      try {
        await markOrderFulfillmentAsDeliveredWorkflow(req.scope).run({
          input: { orderId, fulfillmentId: f.id },
        })
      } catch (e) {
        // handover is recorded regardless — delivery marking may lag
        req.scope.resolve("logger")?.warn?.(
          `pickup handover: mark-delivered failed for ${orderId}/${f.id}: ${e}`,
        )
      }
    }
    delivered.push(orderId)
  }

  res.json({ delivered, skipped })
}
