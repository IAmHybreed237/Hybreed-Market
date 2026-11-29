import { model } from "@medusajs/framework/utils"

// Records that one order was physically handed over at a pickup point.
// One row per order — the unique order_id is what makes handover
// idempotent, while the customer code itself stays reusable all day.
const PickupHandover = model.define("pickup_handover", {
  id: model.id().primaryKey(),
  order_id: model.text().unique(),
  order_group_id: model.text(),
  customer_id: model.text(),
  method: model.text(), // "qr" | "code"
  redeemed_by: model.text().nullable(),
  agent_note: model.text().nullable(),
  redeemed_at: model.dateTime(),
  metadata: model.json().nullable(),
})

export default PickupHandover
