import { model } from "@medusajs/framework/utils"

// Buyer questions on a product. The seller answers directly in the vendor
// portal; staff only step in for questions escalated after 48h without a
// reply (escalated_at marks when the admin queue was alerted).
const ProductQuestion = model.define("product_question", {
  id: model.id().primaryKey(),
  product_id: model.text(),
  seller_id: model.text().nullable(),
  customer_id: model.text().nullable(),
  author_name: model.text(),
  body: model.text(),
  answer: model.text().nullable(),
  answered_by: model.enum(["seller", "admin"]).nullable(),
  status: model
    .enum(["pending", "answered"])
    .default("pending"),
  answered_at: model.dateTime().nullable(),
  escalated_at: model.dateTime().nullable(),
  metadata: model.json().nullable(),
})

export default ProductQuestion
