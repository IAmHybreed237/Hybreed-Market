// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SELLER_APPLICATION_MODULE } from "../../../../modules/seller-application/service"

/**
 * POST /store/seller-applications/cancel — the customer withdraws their own
 * pending onboarding request (before or after the visit is scheduled).
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }

  const appService = req.scope.resolve(SELLER_APPLICATION_MODULE)
  const active = await appService.listSellerApplications({
    customer_id: customerId,
    status: ["new", "confirmed"],
  })
  if (!active?.length) {
    res.status(404).json({ message: "No application in progress" })
    return
  }

  await appService.updateSellerApplications({
    id: active[0].id,
    status: "cancelled",
  })
  res.json({ ok: true })
}
