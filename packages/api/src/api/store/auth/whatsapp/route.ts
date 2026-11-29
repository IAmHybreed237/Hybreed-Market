// @ts-nocheck
import { createHash, randomInt } from "crypto"
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { WHATSAPP_OTP_MODULE } from "../../../../modules/whatsapp-otp/service"
import { sendOtpMessage } from "../../../../lib/whatsapp"
import { normalizeWhatsapp } from "../../../../lib/whatsapp-auth"

const CODE_TTL_MS = 10 * 60 * 1000
const RESEND_COOLDOWN_MS = 60 * 1000
const MAX_SENDS_PER_HOUR = 3

const hashCode = (phone: string, code: string) =>
  createHash("sha256").update(`${phone}:${code}`).digest("hex")

/**
 * POST /store/auth/whatsapp — step 1 of login/signup: send an OTP.
 * Body: { whatsapp }
 * Creates a challenge, rate-limits sends, and delivers the code through the
 * WhatsApp Cloud API. Same response whether or not the number has an
 * account — no enumeration. When Meta config/template is missing (dev), the
 * code is returned as `dev_otp` so the flow stays testable.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const whatsapp = normalizeWhatsapp(String(req.body?.whatsapp ?? ""))
  if (!whatsapp) {
    res.status(400).json({ message: "A valid WhatsApp number is required" })
    return
  }

  const otpService = req.scope.resolve(WHATSAPP_OTP_MODULE)
  const now = Date.now()

  // Rate limit: max sends per hour + a resend cooldown per number.
  const recent = await otpService.listWhatsappOtpChallenges(
    { phone: whatsapp },
    { order: { created_at: "DESC" }, take: MAX_SENDS_PER_HOUR }
  )
  const inWindow = (recent ?? []).filter(
    (c: any) => now - new Date(c.created_at).getTime() < 60 * 60 * 1000
  )
  if (inWindow.length >= MAX_SENDS_PER_HOUR) {
    const oldest = inWindow[inWindow.length - 1]
    const retryAfter = Math.ceil(
      (60 * 60 * 1000 - (now - new Date(oldest.created_at).getTime())) / 1000
    )
    res.status(429).json({
      message: "Too many codes requested. Try again later.",
      retry_after: retryAfter,
    })
    return
  }
  const last = recent?.[0]
  if (last && now - new Date(last.last_sent_at).getTime() < RESEND_COOLDOWN_MS) {
    const retryAfter = Math.ceil(
      (RESEND_COOLDOWN_MS - (now - new Date(last.last_sent_at).getTime())) / 1000
    )
    res.status(429).json({
      message: `Please wait ${retryAfter}s before requesting a new code`,
      retry_after: retryAfter,
    })
    return
  }

  const code = String(randomInt(0, 1_000_000)).padStart(6, "0")
  const challenge = await otpService.createWhatsappOtpChallenges({
    phone: whatsapp,
    code_hash: hashCode(whatsapp, code),
    expires_at: new Date(now + CODE_TTL_MS),
    attempts: 0,
    last_sent_at: new Date(now),
  })

  const send = await sendOtpMessage(req.scope, whatsapp, code)
  if (!send.sent && !send.skipped) {
    // Real send attempted and failed (bad token/template) — don't leave a
    // challenge the user can never satisfy, and don't consume rate limit.
    await otpService.deleteWhatsappOtpChallenges(challenge.id).catch(() => {})
    res
      .status(502)
      .json({ message: "Could not send the WhatsApp code. Try again." })
    return
  }

  res.status(201).json({
    challenge_id: challenge.id,
    expires_in: CODE_TTL_MS / 1000,
    resend_in: RESEND_COOLDOWN_MS / 1000,
    ...(send.skipped ? { dev_otp: code } : {}),
  })
}
