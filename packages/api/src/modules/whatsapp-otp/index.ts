import { Module } from "@medusajs/framework/utils"
import WhatsappOtpService from "./service"

export default Module("whatsappOtp", {
  service: WhatsappOtpService,
})
