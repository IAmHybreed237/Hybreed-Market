import { MedusaRequest } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { PICKUP_MODULE } from "../modules/pickup/service"
import { pickupDay, verifyCustomerPickupToken } from "./pickup-token"

/**
 * Resolves the credential an agent presented — either the scanned QR token
 * or the spoken 6-digit code plus the last digits of the buyer's phone —
 * to a customer id. Returns { error } when the credential can't be trusted.
 */
export const resolvePickupCredential = async (
  req: MedusaRequest,
): Promise<
  | { customerId: string; method: "qr" | "code" }
  | { error: { status: number; message: string } }
> => {
  const pickup = req.scope.resolve(PICKUP_MODULE) as any

  const token = String(req.body?.token ?? "").trim()
  if (token) {
    const parsed = verifyCustomerPickupToken(token)
    if (!parsed) {
      return {
        error: { status: 400, message: "Invalid or expired pickup code" },
      }
    }
    // epoch mismatch → the customer reset their code after this was shown
    if ((await pickup.getEpoch(parsed.customerId)) !== parsed.epoch) {
      return {
        error: { status: 400, message: "This pickup code was reset" },
      }
    }
    return { customerId: parsed.customerId, method: "qr" }
  }

  const code = String(req.body?.code ?? "").trim()
  const phoneTail = String(req.body?.phone_tail ?? "").trim()
  if (code) {
    if (!phoneTail) {
      return {
        error: {
          status: 400,
          message: "phone_tail (buyer's phone ending) is required for codes",
        },
      }
    }
    const row = await pickup.findDailyCode(pickupDay(), code)
    if (!row) {
      return { error: { status: 400, message: "Invalid pickup code" } }
    }
    if (row.attempts >= 5) {
      return {
        error: {
          status: 429,
          message: "Too many failed attempts on this code — ask for the QR",
        },
      }
    }
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "customer",
      fields: ["id", "phone"],
      filters: { id: row.customer_id },
    })
    const phone = String(data?.[0]?.phone ?? "").replace(/\D/g, "")
    if (!phone.endsWith(phoneTail.replace(/\D/g, ""))) {
      await pickup.recordCodeAttempt(row.id)
      return {
        error: { status: 403, message: "Phone digits don't match this code" },
      }
    }
    return { customerId: row.customer_id, method: "code" }
  }

  return { error: { status: 400, message: "token or code is required" } }
}
