// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_FEEDBACK_MODULE } from "../../../modules/product-feedback/service"

const REASONS = ["purchased", "not_interested", "bad_content"]

/**
 * GET /store/hidden-products - ids of products the customer hid.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.json({ product_ids: [] })
    return
  }
  const service = req.scope.resolve(PRODUCT_FEEDBACK_MODULE) as any
  const rows = await service.listHiddenProducts(
    { customer_id: customerId },
    { select: ["product_id"], take: 2000 }
  )
  res.json({ product_ids: rows.map((r) => r.product_id) })
}

/**
 * POST /store/hidden-products - body: { product_id, reason? }.
 * Idempotent: re-hiding just updates the reason.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Sign in required" })
    return
  }
  const productId = String(req.body?.product_id ?? "")
  if (!productId) {
    res.status(400).json({ message: "product_id is required" })
    return
  }
  const reason = REASONS.includes(req.body?.reason)
    ? req.body.reason
    : "not_interested"

  const service = req.scope.resolve(PRODUCT_FEEDBACK_MODULE) as any
  const existing = await service.listHiddenProducts(
    { customer_id: customerId, product_id: productId },
    { take: 1 }
  )
  if (existing[0]) {
    if (existing[0].reason !== reason) {
      await service.updateHiddenProducts({
        id: existing[0].id,
        reason,
      })
    }
    res.json({ ok: true })
    return
  }
  await service.createHiddenProducts({
    customer_id: customerId,
    product_id: productId,
    reason,
  })
  res.status(201).json({ ok: true })
}
