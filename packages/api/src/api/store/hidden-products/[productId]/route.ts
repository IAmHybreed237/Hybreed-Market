// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_FEEDBACK_MODULE } from "../../../../modules/product-feedback/service"

/**
 * DELETE /store/hidden-products/:productId - unhide (undo).
 */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Sign in required" })
    return
  }
  const service = req.scope.resolve(PRODUCT_FEEDBACK_MODULE) as any
  const rows = await service.listHiddenProducts(
    { customer_id: customerId, product_id: req.params.productId },
    { take: 1 }
  )
  if (rows[0]) {
    await service.deleteHiddenProducts([rows[0].id])
  }
  res.json({ ok: true })
}
