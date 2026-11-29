import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { REVIEW_EXTRAS_MODULE } from "../../../../modules/review-extras/service"

/**
 * GET /store/seller-stats/:id — public counters for the seller storefront
 * page: product reviews across the seller's catalogue (count + average
 * rating), delivered order count, and follower count.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const sellerId = req.params.id as string
  const query = req.scope.resolve("query") as any

  const { data: productLinks } = await query.graph({
    entity: "product_seller",
    fields: ["product_id"],
    filters: { seller_id: sellerId },
  })
  const productIds = [
    ...new Set(
      ((productLinks ?? []) as any[])
        .map((l) => l.product_id)
        .filter(Boolean),
    ),
  ] as string[]

  let reviews = 0
  let avgRating: number | null = null
  if (productIds.length) {
    const { data: revLinks } = await query.graph({
      entity: "product_review",
      fields: ["review_id"],
      filters: { product_id: productIds },
    })
    const reviewIds = [
      ...new Set(
        ((revLinks ?? []) as any[]).map((l) => l.review_id).filter(Boolean),
      ),
    ] as string[]
    if (reviewIds.length) {
      const { data: revs } = await query.graph({
        entity: "review",
        fields: ["rating"],
        filters: { id: reviewIds, status: "published" },
      })
      reviews = (revs ?? []).length
      if (reviews) {
        const sum = (revs as any[]).reduce((a, r) => a + (r.rating ?? 0), 0)
        avgRating = Math.round((sum / reviews) * 10) / 10
      }
    }
  }

  const { data: orderLinks } = await query.graph({
    entity: "order_seller",
    fields: ["order_id"],
    filters: { seller_id: sellerId },
  })
  const orders = new Set(
    ((orderLinks ?? []) as any[]).map((l) => l.order_id).filter(Boolean),
  ).size

  const extras = req.scope.resolve(REVIEW_EXTRAS_MODULE) as any
  const follows = await extras
    .listAuthorFollows({ author_id: sellerId })
    .catch(() => [])

  res.json({
    stats: {
      reviews,
      avg_rating: avgRating,
      orders,
      followers: (follows ?? []).length,
    },
  })
}
