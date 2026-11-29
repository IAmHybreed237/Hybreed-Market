import { model } from "@medusajs/framework/utils"

// The 6-digit spoken pickup code, per customer per Douala day. One row per
// (customer_id, day) — created lazily on first request that day. `code` is
// unique per day so two customers never share a code on the same day, and
// `attempts` counts failed agent lookups (phone-tail check) to throttle
// guessing.
const PickupCode = model.define("pickup_code", {
  id: model.id().primaryKey(),
  customer_id: model.text(),
  day: model.text(),
  code: model.text(),
  attempts: model.number().default(0),
})

export default PickupCode
