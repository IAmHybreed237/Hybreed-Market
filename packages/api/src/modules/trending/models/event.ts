import { model } from "@medusajs/framework/utils"

const TrendingEvent = model.define("trending_event", {
  id: model.id().primaryKey(),
  // "search" | "view" | "impression" | "like" | "list_add" | "cart_add"
  // | "purchase" | "follow_seller" | "share" | "unlike"
  type: model.text(),
  term: model.text().nullable(), // normalized search term
  product_id: model.text().nullable(),
  category_ids: model.text().nullable(), // comma-joined
  customer_id: model.text().nullable(),
  device_id: model.text().nullable(), // anonymous pre-signup identity
  seller_id: model.text().nullable(),
  city: model.text().nullable(), // coarse city only, never GPS coords
  weight: model.float().nullable(), // dwell-weighted strength, default 1
  price: model.float().nullable(), // product price in major units at event time
})

export default TrendingEvent
