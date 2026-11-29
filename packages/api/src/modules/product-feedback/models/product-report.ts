import { model } from "@medusajs/framework/utils"

// Buyer report of bad product content. Admins review the queue via
// GET /admin/product-reports.
const ProductReport = model.define("product_report", {
  id: model.id().primaryKey(),
  customer_id: model.text().index(),
  product_id: model.text().index(),
  reason: model.text(),
  details: model.text().nullable(),
  status: model.enum(["open", "resolved"]).default("open"),
  resolved_at: model.dateTime().nullable(),
  metadata: model.json().nullable(),
})

export default ProductReport
