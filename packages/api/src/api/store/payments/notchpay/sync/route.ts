// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  captureMomoFromTxn,
  getNotchPayClient,
} from "../../../../../lib/momo"

/**
 * POST /store/payments/notchpay/sync - the app calls this when the customer
 * returns from Notch Pay's hosted checkout. Re-fetches the transaction
 * server-side, reports the real status, and silently captures the payer's
 * MoMo/Orange number onto their profile for prefill next time.
 * Body: { transaction_id }  (session.data.notchpay_transaction_id)
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Sign in required" })
    return
  }

  const txnId = String(req.body?.transaction_id ?? "").trim()
  if (!txnId) {
    res.status(400).json({ message: "transaction_id is required" })
    return
  }

  try {
    const client = getNotchPayClient()
    const txn = await client.getPayment(txnId)
    if (txn?.status === "complete" || txn?.status === "success") {
      await captureMomoFromTxn(req.scope, customerId, txn)
    }
    res.json({
      status: txn?.status ?? "unknown",
      channel: txn?.channel ?? null,
      captured: txn?.customer?.phone ? true : false,
    })
  } catch (e) {
    res.status(502).json({ message: "Could not reach Notch Pay", status: "unknown" })
  }
}
