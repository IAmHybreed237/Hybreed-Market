import { MedusaService } from "@medusajs/framework/utils"
import WhatsappOtpChallenge from "./models/challenge"

export const WHATSAPP_OTP_MODULE = "whatsappOtp"

export default class WhatsappOtpService extends MedusaService({
  WhatsappOtpChallenge,
}) {}
