// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_FEEDBACK_MODULE } from "../../../../../modules/product-feedback/service"

/**
 * POST /admin/product-reports/:id/resolve - mark a report handled.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve(PRODUCT_FEEDBACK_MODULE) as any
  const report = await service
    .retrieveProductReport(req.params.id)
    .catch(() => null)
  if (!report) {
    res.status(404).json({ message: "Report not found" })
    return
  }
  await service.updateProductReports({
    id: report.id,
    status: "resolved",
    resolved_at: new Date(),
  })
  res.json({ ok: true })
}
