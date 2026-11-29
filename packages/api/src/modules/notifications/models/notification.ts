import { model } from "@medusajs/framework/utils"

const Notification = model.define("app_notification", {
  id: model.id().primaryKey(),
  customer_id: model.text().nullable(),
  type: model.text(),
  title: model.text(),
  body: model.text(),
  link: model.text().nullable(),
  read_at: model.dateTime().nullable(),
})

export default Notification
