// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { cancelOrderWorkflow } from "@medusajs/core-flows"
import { WALLET_MODULE } from "../../../../../modules/wallet/service"

/**
 * POST /store/orders/:id/cancel — buyer-initiated order cancellation.
 *
 * Only cancellable while the order is pending and nothing has been fulfilled.
 * Whatever the Hybreed Wallet actually debited for the order is credited back
 * (idempotent on `refund_<order_id>`); third-party provider refunds
 * (NotchPay) are a separate integration and are not touched here.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }

  const query = req.scope.resolve("query") as any
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "customer_id",
      "status",
      "fulfillment_status",
      "payment_status",
      "total",
      "currency_code",
    ],
    filters: { id: req.params.id },
  })
  const order = (data ?? [])[0]
  if (!order || order.customer_id !== customerId) {
    res.status(404).json({ message: "Order not found" })
    return
  }
  if (order.status === "canceled") {
    res.json({ canceled: true, already_canceled: true })
    return
  }
  const fulfillment = order.fulfillment_status ?? "not_fulfilled"
  if (order.status !== "pending" || fulfillment !== "not_fulfilled") {
    res
      .status(409)
      .json({ message: "This order can no longer be canceled" })
    return
  }

  await cancelOrderWorkflow(req.scope).run({
    input: { order_id: order.id },
  })

  const wallet = req.scope.resolve(WALLET_MODULE) as any
  const debits = await wallet.listWalletEntries({
    order_id: order.id,
    type: "purchase",
  })
  const spent = (debits ?? []).reduce(
    (s: number, e: any) => s + Math.abs(Number(e.amount?.numeric ?? e.amount ?? 0)),
    0,
  )
  if (spent > 0) {
    await wallet.credit({
      customerId,
      amount: spent,
      currencyCode: order.currency_code ?? "xaf",
      type: "refund",
      reference: `refund_${order.id}`,
      orderId: order.id,
      description: "Refund for canceled order",
    })
  }

  res.json({ canceled: true, refunded: spent })
}
