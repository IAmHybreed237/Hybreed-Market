// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { PRODUCT_QA_MODULE } from "../../../modules/product-qa/service"

/**
 * GET /vendor/product-questions - the authenticated seller's question queue.
 * Query: status (pending|answered), limit, offset.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const sellerId = req.seller_context?.seller_id as string | undefined
  if (!sellerId) {
    res.status(401).json({ message: "Seller context required" })
    return
  }

  const qa = req.scope.resolve(PRODUCT_QA_MODULE) as any
  const filters: Record<string, unknown> = { seller_id: sellerId }
  if (req.query.status) filters.status = String(req.query.status)

  const limit = Math.min(Number(req.query.limit) || 50, 200)
  const offset = Number(req.query.offset) || 0
  const [questions, count] = await qa.listAndCountProductQuestions(filters, {
    order: { created_at: "DESC" },
    skip: offset,
    take: limit,
  })

  // attach product titles for display
  const productIds = [
    ...new Set(questions.map((q: any) => q.product_id).filter(Boolean)),
  ] as string[]
  const productById = new Map<string, any>()
  if (productIds.length) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "title", "handle", "thumbnail"],
      filters: { id: productIds },
    })
    for (const p of products as any[]) productById.set(p.id, p)
  }

  res.json({
    questions: questions.map((q: any) => ({
      ...q,
      product: productById.get(q.product_id) ?? null,
    })),
    count,
    limit,
    offset,
  })
}
