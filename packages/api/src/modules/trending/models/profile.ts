import { model } from "@medusajs/framework/utils"

/**
 * Compressed per-actor interest profile — one row per customer_id or
 * device_id. This is the ONLY thing read at request time: small, indexed,
 * cheap. Raw events are aggregated into this by the personalization job
 * and then pruned.
 */
const InterestProfile = model.define("interest_profile", {
  id: model.id().primaryKey(),
  // "cus_xxx" or "dev_xxx" — whichever identity the events carried
  actor_id: model.text(),
  // JSON: { [category_id]: score } — time-decayed, event-weighted
  category_scores: model.json().nullable(),
  // JSON: { [seller_id]: score }
  seller_scores: model.json().nullable(),
  // JSON: { [product_id]: score } — recently/lately engaged products,
  // used for exclusion and item-to-item flavor
  product_scores: model.json().nullable(),
  // JSON: { sum, count, min, max } — price band affinity
  price_stats: model.json().nullable(),
  // JSON: array of recent search terms (max ~20)
  search_terms: model.json().nullable(),
  city: model.text().nullable(),
  events_count: model.number().default(0),
  last_active_at: model.dateTime().nullable(),
})

export default InterestProfile
