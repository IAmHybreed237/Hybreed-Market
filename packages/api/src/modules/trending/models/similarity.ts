import { model } from "@medusajs/framework/utils"

/**
 * Precomputed item-to-item neighbors — one row per product.
 * Written by the aggregation job; read by /store/similar-items so the
 * PDP "others are buying" rail is a single tiny lookup instead of a
 * live scoring pass (which would mean extra requests + latency on
 * slow connections).
 */
const ProductSimilarity = model.define("product_similarity", {
  id: model.id().primaryKey(),
  product_id: model.text().unique(),
  // ranked neighbor product ids, best first (top ~20)
  similar_ids: model.json(),
})

export default ProductSimilarity
