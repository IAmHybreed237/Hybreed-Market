// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import {
  createOrderFulfillmentWorkflow,
  markOrderFulfillmentAsDeliveredWorkflow,
  markOrderFulfillmentAsShippedWorkflow,
} from "@medusajs/medusa/core-flows"

const toNum = (v: unknown): number => {
  if (v == null) return 0
  if (typeof v === "number") return v
  const n = (v as { numeric?: unknown })?.numeric
  return n == null ? Number(v) : Number(n)
}

/**
 * POST /store/orders/[id]/confirm-delivery - buyer confirms they received a
 * direct (meetup) purchase. Marks the fulfillment delivered, which releases
 * the escrowed payment back to the seller through the normal order flow.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }
  const orderId = String(req.params.id ?? "")

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const wfEngine = req.scope.resolve(Modules.WORKFLOW_ENGINE)

  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "customer_id",
      "status",
      "canceled_at",
      "metadata",
      "items.id",
      "items.quantity",
      "fulfillments.id",
      "fulfillments.shipped_at",
      "fulfillments.delivered_at",
      "fulfillments.canceled_at",
    ],
    filters: { id: orderId },
  })
  const order: any = data?.[0]
  if (!order) {
    res.status(404).json({ message: "Order not found" })
    return
  }
  if (order.customer_id !== customerId) {
    res.status(403).json({ message: "Not your order" })
    return
  }
  if (order.metadata?.direct_purchase !== true) {
    res.status(400).json({ message: "Only direct purchases can be confirmed here" })
    return
  }
  if (order.canceled_at || order.status === "canceled") {
    res.status(400).json({ message: "Order is canceled" })
    return
  }

  const live = (order.fulfillments ?? []).filter(
    (f: any) => !f.delivered_at && !f.canceled_at,
  )
  if (live.some((f: any) => f.delivered_at)) {
    res.json({ ok: true, already: true })
    return
  }

  try {
    let fulfillmentId = live[0]?.id
    let shippedAt = live[0]?.shipped_at ?? null

    // no fulfillment yet (creation lagged at purchase) — create it now
    if (!fulfillmentId) {
      const items = (order.items ?? []).map((i: any) => ({
        id: i.id,
        quantity: toNum(i.quantity),
      }))
      if (!items.length) throw new Error("Order has no items")
      const { result: fulfillment } = await wfEngine.run(
        createOrderFulfillmentWorkflow,
        { input: { order_id: orderId, items } },
      )
      fulfillmentId = (fulfillment as any)?.id
      if (!fulfillmentId) throw new Error("Fulfillment was not created")
    }

    if (!shippedAt) {
      await wfEngine
        .run(markOrderFulfillmentAsShippedWorkflow, {
          input: {
            orderId,
            fulfillmentId,
            shippedAt: new Date().toISOString(),
            labels: [],
            data: {},
          },
        })
        .catch(() => {})
    }

    await wfEngine.run(markOrderFulfillmentAsDeliveredWorkflow, {
      input: { orderId, fulfillmentId },
    })

    res.json({ ok: true })
  } catch (error: any) {
    res.status(500).json({ message: error?.message ?? "Could not confirm delivery" })
  }
}
