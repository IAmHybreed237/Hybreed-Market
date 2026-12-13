import { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"

const PRIORITY_OFFER_SKU = "HYBREED-PRIORITY"
const PRIORITY_OFFER_ID = process.env.PRIORITY_OFFER_ID ?? ""
const PRIORITY_FEE = 500
const FOLLOW_UP_MS = 24 * 60 * 60 * 1000

/**
 * Flags every order in an order group that contains the "Hybreed Priority"
 * fee item. Buyers opt in at checkout by adding that offer to their cart —
 * its presence is the source of truth, so this needs no cart metadata.
 *
 * Ops reads order.metadata.priority via GET /admin/priority-orders and is
 * expected to make first contact within follow_up_due_at (24h); that is
 * the promise attached to the fee.
 *
 * Idempotent: re-flagging an already-flagged order is a no-op merge.
 */
export default async function flagPriorityOrders({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  const orderGroupId = event.data?.id
  if (!orderGroupId) return

  const logger = container.resolve("logger") as any

  try {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "order_group",
      fields: ["id", "orders.id", "orders.items.title", "orders.items.metadata"],
      filters: { id: orderGroupId },
    })
    const group: any = data?.[0]
    const orders: any[] = group?.orders ?? []
    if (!orders.length) return

    const hasFee = orders.some(o =>
      (o.items ?? []).some(
        (i: any) =>
          i?.variant_sku === PRIORITY_OFFER_SKU ||
          i?.product_sku === PRIORITY_OFFER_SKU ||
          (PRIORITY_OFFER_ID && i?.metadata?.offer_id === PRIORITY_OFFER_ID) ||
          (typeof i?.title === "string" &&
            i.title.startsWith("Hybreed Priority")),
      ),
    )
    if (!hasFee) return

    const orderService = container.resolve(Modules.ORDER) as any
    const due = new Date(Date.now() + FOLLOW_UP_MS).toISOString()

    for (const o of orders) {
      await orderService.updateOrders(o.id, {
        metadata: {
          priority: true,
          priority_fee: PRIORITY_FEE,
          follow_up_due_at: due,
        },
      })
    }
    logger.info(`Flagged ${orders.length} priority order(s) in ${orderGroupId}`)
  } catch (e) {
    logger.error(`Failed to flag priority orders for ${orderGroupId}: ${e}`)
  }
}

export const config: SubscriberConfig = {
  event: "order_group.created",
}
