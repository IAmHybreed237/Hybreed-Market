import { model } from "@medusajs/framework/utils"

// Per-customer pickup code state. `epoch` is mixed into the signed token —
// bumping it kills the current code immediately (lost phone, shared by
// mistake) without waiting for the daily rotation.
const PickupCustomerState = model.define("pickup_customer_state", {
  id: model.id().primaryKey(),
  customer_id: model.text().unique(),
  epoch: model.number().default(0),
})

export default PickupCustomerState
