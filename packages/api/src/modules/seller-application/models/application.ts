import { model } from "@medusajs/framework/utils"

const SellerApplication = model.define("seller_application", {
  id: model.id().primaryKey(),
  customer_id: model.text(),
  business_name: model.text(),
  what_they_sell: model.text(),
  city: model.text(),
  // visit = agent goes to them (Buea), call = onboarding phone call (elsewhere)
  channel: model.enum(["visit", "call"]),
  visit_location: model.text().nullable(),
  preferred_day: model.dateTime().nullable(),
  preferred_slot: model.enum(["morning", "afternoon", "evening"]).nullable(),
  has_physical_shop: model.boolean().default(false),
  contact_phone: model.text().nullable(),
  status: model
    .enum(["new", "confirmed", "completed", "cancelled"])
    .default("new"),
  scheduled_at: model.dateTime().nullable(),
  agent_notes: model.text().nullable(),
  seller_id: model.text().nullable(),
})

export default SellerApplication
