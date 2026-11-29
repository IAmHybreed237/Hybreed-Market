import { model } from "@medusajs/framework/utils"

/**
 * Precomputed per-product engagement stats — one row per product.
 * Written by the aggregation job; read at ranking time so product
 * quality scoring never touches raw events in the request path.
 */
const ProductStats = model.define("product_stats", {
  id: model.id().primaryKey(),
  product_id: model.text(),
  views: model.number().default(0),
  likes: model.number().default(0),
  cart_adds: model.number().default(0),
  purchases: model.number().default(0),
  impressions: model.number().default(0),
  // blended quality score 0..1 computed by the aggregation job
  quality: model.float().default(0),
  // JSON: { [city]: count } — where engagement happens, for city trending
  city_counts: model.json().nullable(),
})

export default ProductStats
