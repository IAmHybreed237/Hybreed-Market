import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MercurModules } from "@mercurjs/types"
import {
  createCustomerPickupToken,
  createPickupToken,
  pickupDay,
} from "../../../../lib/pickup-token"
import { PICKUP_MODULE } from "../../../../modules/pickup/service"

/**
 * GET /store/pickup/token
 * - `?order_group_id=…` → legacy v1 per-order token (kept for callers that
 *   haven't moved yet).
 * - no params → the customer's daily rotating pickup code (v2): one QR that
 *   covers every package waiting for them, Ozon/WB-style.
 * The HMAC secret stays server-side; clients only ever receive opaque
 * strings.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const customerId = (req as any).auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }
  const orderGroupId = String(req.query?.order_group_id ?? "")
  if (!orderGroupId) {
    const pickup = req.scope.resolve(PICKUP_MODULE) as any
    const day = pickupDay()
    const [epoch, codeRow] = await Promise.all([
      pickup.getEpoch(customerId),
      pickup.getDailyCode(customerId, day),
    ])
    res.json({
      token: createCustomerPickupToken(customerId, epoch, day),
      code: codeRow.code,
      valid_until: day,
    })
    return
  }
  const sellerService = req.scope.resolve(MercurModules.SELLER) as any
  const group = await sellerService
    .retrieveOrderGroup(orderGroupId)
    .catch(() => null)
  if (!group || group.customer_id !== customerId) {
    res.status(404).json({ message: "Order not found" })
    return
  }
  res.json({ token: createPickupToken(orderGroupId) })
}
