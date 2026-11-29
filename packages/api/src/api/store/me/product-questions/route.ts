// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { PRODUCT_QA_MODULE } from "../../../../modules/product-qa/service"
import { resolveSellerId } from "../../../../lib/me-seller"

/**
 * GET /store/me/product-questions — the seller's question inbox for the
 * mobile app. Pending (unanswered) questions first, then newest answers.
 * Each row carries enough product context to render without extra calls.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const sellerId = await resolveSellerId(req)
  if (!sellerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }

  const qa = req.scope.resolve(PRODUCT_QA_MODULE) as any
  const status = req.query.status as string | undefined
  const filters: Record<string, unknown> = { seller_id: sellerId }
  if (status === "pending" || status === "answered") filters.status = status

  const questions = (await qa.listProductQuestions(filters, {
    order: { created_at: "DESC" },
    take: 100,
  })) as any[]

  // attach product title + thumbnail for the inbox rows
  const productIds = [...new Set(questions.map((q) => q.product_id))]
  const productById = new Map<string, { title?: string; thumbnail?: string }>()
  if (productIds.length) {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "title", "thumbnail", "images.url"],
      filters: { id: productIds },
    })
    for (const p of (products ?? []) as any[]) {
      productById.set(p.id, {
        title: p.title,
        thumbnail: p.thumbnail ?? p.images?.[0]?.url ?? null,
      })
    }
  }

  res.json({
    questions: questions.map((q) => ({
      ...q,
      product_title: productById.get(q.product_id)?.title ?? null,
      product_thumbnail: productById.get(q.product_id)?.thumbnail ?? null,
    })),
  })
}
