import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  createCustomerPickupToken,
  pickupDay,
} from "../../../../lib/pickup-token"
import { PICKUP_MODULE } from "../../../../modules/pickup/service"

/**
 * POST /store/pickup/reset - kill the current pickup code immediately.
 * Bumps the customer epoch (signed into every token) and mints a fresh
 * spoken code for today. Use for lost phone, code shared by mistake, etc.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customerId = (req as any).auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }
  const pickup = req.scope.resolve(PICKUP_MODULE) as any
  const day = pickupDay()
  const epoch = await pickup.bumpEpoch(customerId)
  const codeRow = await pickup.rotateDailyCode(customerId, day)
  res.json({
    token: createCustomerPickupToken(customerId, epoch, day),
    code: codeRow.code,
    valid_until: day,
  })
}
