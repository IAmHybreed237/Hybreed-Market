// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_FEEDBACK_MODULE } from "../../../modules/product-feedback/service"

/**
 * POST /store/product-reports - flag a product for admin review.
 * Body: { product_id, reason, details? }. One open report per
 * customer+product; repeats are idempotent.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Sign in to report content" })
    return
  }
  const productId = String(req.body?.product_id ?? "")
  const reason = String(req.body?.reason ?? "").trim()
  if (!productId || !reason) {
    res.status(400).json({ message: "product_id and reason are required" })
    return
  }

  const service = req.scope.resolve(PRODUCT_FEEDBACK_MODULE) as any
  const existing = await service.listProductReports(
    { customer_id: customerId, product_id: productId, status: "open" },
    { take: 1 }
  )
  if (existing[0]) {
    res.json({ ok: true, report: existing[0] })
    return
  }

  const created = await service.createProductReports({
    customer_id: customerId,
    product_id: productId,
    reason: reason.slice(0, 120),
    details: req.body?.details ? String(req.body.details).slice(0, 1000) : null,
  })
  res.status(201).json({ report: Array.isArray(created) ? created[0] : created })
}
