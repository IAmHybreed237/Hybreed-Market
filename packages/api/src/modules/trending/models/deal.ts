import { model } from "@medusajs/framework/utils"

/**
 * "Nice deal" badge state — one row per product.
 * Written hourly by the aggregation job with hysteresis (badge_since
 * drives the 7-day grace); read by /store/deals as a tiny id list.
 */
const ProductDeal = model.define("product_deal", {
  id: model.id().primaryKey(),
  product_id: model.text().unique(),
  badge: model.boolean().default(false),
  price_index: model.float().nullable(),
  badge_since: model.dateTime().nullable(),
})

export default ProductDeal
