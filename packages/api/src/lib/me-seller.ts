// @ts-nocheck
import { MedusaRequest } from "@medusajs/framework/http"
import { SELLER_APPLICATION_MODULE } from "../modules/seller-application/service"

/**
 * Resolves the caller's seller id from a customer-authenticated request —
 * the same lookup the other /store/me/* routes inline: latest application
 * first, then the customer metadata link.
 */
export async function resolveSellerId(
  req: MedusaRequest
): Promise<string | null> {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) return null
  const appService = req.scope.resolve(SELLER_APPLICATION_MODULE)
  const customerModule = req.scope.resolve("customer") as any
  const [customer] = await customerModule.listCustomers({ id: customerId })
  const applications = await appService.listSellerApplications(
    { customer_id: customerId },
    { order: { created_at: "DESC" }, take: 1 }
  )
  return (
    applications?.[0]?.seller_id ??
    (customer?.metadata?.seller_id as string | undefined) ??
    null
  )
}
