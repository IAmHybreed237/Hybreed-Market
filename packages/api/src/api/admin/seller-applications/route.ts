// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SELLER_APPLICATION_MODULE } from "../../../modules/seller-application/service"

/**
 * GET /admin/seller-applications?status=new|confirmed|completed|cancelled
 * Staff pipeline for concierge onboarding - each row carries the applicant's
 * customer name/phone so the agent knows who they're visiting or calling.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const appService = req.scope.resolve(SELLER_APPLICATION_MODULE)
  const customerModule = req.scope.resolve("customer") as any

  const filters: Record<string, unknown> = {}
  if (req.query?.status) filters.status = req.query.status

  const applications = await appService.listSellerApplications(filters, {
    order: { created_at: "DESC" },
  })

  const customerIds = [
    ...new Set(applications.map((a: any) => a.customer_id).filter(Boolean)),
  ]
  let customersById: Record<string, any> = {}
  if (customerIds.length) {
    const customers = await customerModule.listCustomers({
      id: customerIds,
    })
    customersById = Object.fromEntries(
      (customers ?? []).map((c: any) => [c.id, c])
    )
  }

  res.json({
    applications: applications.map((a: any) => ({
      ...a,
      customer: customersById[a.customer_id]
        ? {
            id: customersById[a.customer_id].id,
            name: [
              customersById[a.customer_id].first_name,
              customersById[a.customer_id].last_name,
            ]
              .filter(Boolean)
              .join(" "),
            phone: customersById[a.customer_id].phone,
          }
        : null,
    })),
    count: applications.length,
  })
}
