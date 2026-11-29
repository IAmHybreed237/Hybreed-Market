// @ts-nocheck
import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

const GRAPH_API = "https://graph.facebook.com/v21.0"

export type OtpSendResult =
  | { sent: true }
  // Config missing → dev mode: caller returns the code in the API response
  // so the flow stays fully testable before a template is approved.
  | { sent: false; skipped: true }
  | { sent: false; skipped: false; error: string }

/**
 * Sends the OTP through the WhatsApp Cloud API using an authentication
 * template (WHATSAPP_TEMPLATE_NAME). Authentication templates take the code
 * as a body parameter plus a copy-code button parameter.
 */
export const sendOtpMessage = async (
  scope: MedusaContainer,
  to: string,
  code: string,
): Promise<OtpSendResult> => {
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME
  if (!phoneNumberId || !accessToken || !templateName) {
    return { sent: false, skipped: true }
  }

  const logger = scope.resolve(ContainerRegistrationKeys.LOGGER)
  try {
    const res = await fetch(`${GRAPH_API}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to,
        type: "template",
        template: {
          name: templateName,
          language: {
            code: process.env.WHATSAPP_TEMPLATE_LANGUAGE ?? "en",
          },
          components: [
            {
              type: "body",
              parameters: [{ type: "text", text: code }],
            },
            {
              type: "button",
              sub_type: "url",
              index: "0",
              parameters: [{ type: "text", text: code }],
            },
          ],
        },
      }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      const err =
        data?.error?.message ?? `Meta API returned ${res.status}`
      logger.warn(`whatsapp-otp: send failed for ${to}: ${err}`)
      return { sent: false, skipped: false, error: err }
    }
    return { sent: true }
  } catch (e) {
    const err = e instanceof Error ? e.message : "send failed"
    logger.warn(`whatsapp-otp: send failed for ${to}: ${err}`)
    return { sent: false, skipped: false, error: err }
  }
}
