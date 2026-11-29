// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_FEEDBACK_MODULE } from "../../../modules/product-feedback/service"

/**
 * GET /admin/product-reports - staff queue of reported products.
 * Query: status (open|resolved, default open), product_id, limit, offset.
 * Enriched with product title/handle/thumbnail and reporter name.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve(PRODUCT_FEEDBACK_MODULE) as any
  const query = req.scope.resolve("query") as any

  const filters: Record<string, unknown> = {
    status: req.query.status === "resolved" ? "resolved" : "open",
  }
  if (req.query.product_id) filters.product_id = String(req.query.product_id)

  const limit = Math.min(Number(req.query.limit) || 50, 200)
  const offset = Number(req.query.offset) || 0
  const [reports, count] = await service.listAndCountProductReports(filters, {
    order: { created_at: "DESC" },
    skip: offset,
    take: limit,
  })

  const productIds = [...new Set(reports.map((r) => r.product_id))]
  const productById = new Map<string, any>()
  if (productIds.length) {
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "title", "handle", "thumbnail"],
      filters: { id: productIds },
    })
    for (const p of products) productById.set(p.id, p)
  }

  res.json({
    reports: reports.map((r) => ({
      ...r,
      product: productById.get(r.product_id) ?? null,
    })),
    count,
    limit,
    offset,
  })
}
