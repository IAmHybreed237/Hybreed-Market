// @ts-nocheck
import { createHash } from "crypto"
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { WHATSAPP_OTP_MODULE } from "../../../../../modules/whatsapp-otp/service"
import {
  createCustomerForWhatsapp,
  findCustomerByWhatsapp,
  mintCustomerToken,
} from "../../../../../lib/whatsapp-auth"

const MAX_ATTEMPTS = 5

const hashCode = (phone: string, code: string) =>
  createHash("sha256").update(`${phone}:${code}`).digest("hex")

/**
 * POST /store/auth/whatsapp/verify — step 2: check the code, mint the token.
 * Body: { challenge_id, code?, name? }
 *
 * Once a challenge is verified, `code` is no longer required — a new number
 * completes signup by re-posting with `name` only (needs_name flow).
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const challengeId = String(req.body?.challenge_id ?? "")
  const code = String(req.body?.code ?? "").trim()
  const name = String(req.body?.name ?? "").trim()

  const otpService = req.scope.resolve(WHATSAPP_OTP_MODULE)
  const challenge = await otpService
    .retrieveWhatsappOtpChallenge(challengeId)
    .catch(() => null)
  if (!challenge) {
    res.status(400).json({ code: "invalid", message: "Invalid challenge" })
    return
  }
  if (new Date(challenge.expires_at).getTime() < Date.now()) {
    res.status(400).json({
      code: "expired",
      message: "Code expired — request a new one",
    })
    return
  }

  if (!challenge.verified_at) {
    if (!/^\d{6}$/.test(code)) {
      res.status(400).json({ code: "invalid", message: "Enter the 6-digit code" })
      return
    }
    if (challenge.attempts >= MAX_ATTEMPTS) {
      res.status(400).json({
        code: "too_many_attempts",
        message: "Too many wrong attempts — request a new code",
      })
      return
    }
    if (hashCode(challenge.phone, code) !== challenge.code_hash) {
      await otpService.updateWhatsappOtpChallenges({
        id: challenge.id,
        attempts: challenge.attempts + 1,
      })
      res.status(400).json({
        code: "invalid",
        message: "That code is not right — try again",
        attempts_left: MAX_ATTEMPTS - challenge.attempts - 1,
      })
      return
    }
    await otpService.updateWhatsappOtpChallenges({
      id: challenge.id,
      verified_at: new Date(),
    })
  }

  // Verified: resolve or create the account behind the number.
  const { customer, identity } = await findCustomerByWhatsapp(
    req.scope,
    challenge.phone
  )
  if (!customer && !name) {
    res.json({ needs_name: true })
    return
  }
  if (!customer && (name.length < 2 || name.length > 80)) {
    res.status(400).json({ message: "Tell us your name (max 80 characters)" })
    return
  }

  const account =
    customer ?? (await createCustomerForWhatsapp(req.scope, challenge.phone, name))
  const token = await mintCustomerToken(
    req.scope,
    challenge.phone,
    account,
    identity
  )
  res.status(200).json({ token, customer: account })
}
