import { model } from "@medusajs/framework/utils"

const SiteFlag = model.define("site_flag", {
  id: model.id().primaryKey(),
  key: model.text(),
  enabled: model.boolean().default(false),
  payload: model.json().nullable(),
})

export default SiteFlag
