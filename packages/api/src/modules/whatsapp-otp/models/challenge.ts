import { model } from "@medusajs/framework/utils"

const WhatsappOtpChallenge = model.define("whatsapp_otp_challenge", {
  id: model.id().primaryKey(),
  phone: model.text(),
  code_hash: model.text(),
  expires_at: model.dateTime(),
  attempts: model.number().default(0),
  last_sent_at: model.dateTime(),
  verified_at: model.dateTime().nullable(),
})

export default WhatsappOtpChallenge
