import { model } from "@medusajs/framework/utils"

// Products a customer chose to hide from their feeds. `reason` feeds
// personalization later; "bad_content" additionally creates a ProductReport.
const HiddenProduct = model.define("hidden_product", {
  id: model.id().primaryKey(),
  customer_id: model.text().index(),
  product_id: model.text().index(),
  reason: model
    .enum(["purchased", "not_interested", "bad_content"])
    .default("not_interested"),
  metadata: model.json().nullable(),
})

export default HiddenProduct
