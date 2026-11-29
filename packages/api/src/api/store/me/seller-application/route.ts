// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SELLER_APPLICATION_MODULE } from "../../../../modules/seller-application/service"
import { PRODUCT_QA_MODULE } from "../../../../modules/product-qa/service"

/**
 * GET /store/me/seller-application — the customer's seller state in one call:
 * their latest onboarding application (if any) plus their linked shop once
 * staff has created it. The profile page renders from this.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }

  const appService = req.scope.resolve(SELLER_APPLICATION_MODULE)
  const customerModule = req.scope.resolve("customer") as any
  const [customer] = await customerModule.listCustomers({ id: customerId })

  const applications = await appService.listSellerApplications(
    { customer_id: customerId },
    { order: { created_at: "DESC" }, take: 1 }
  )
  const application = applications?.[0] ?? null

  // linked shop — set when staff completes onboarding
  let seller: any = null
  const sellerId =
    application?.seller_id ?? (customer?.metadata?.seller_id as string | undefined)
  if (sellerId) {
    try {
      const sellerModule = req.scope.resolve("seller") as any
      const [s] = await sellerModule.listSellers({ id: sellerId })
      seller = s
        ? {
            id: s.id,
            name: s.name,
            handle: s.handle,
            logo: s.logo,
            status: s.status,
          }
        : null
    } catch {
      seller = null
    }
  }

  // questions waiting on the seller — the "needs attention" badge
  let pendingQuestions = 0
  let ordersToShip = 0
  let ordersTotal: number | null = null
  let earningsWeek: number | null = null
  if (seller?.id) {
    try {
      const qaService = req.scope.resolve(PRODUCT_QA_MODULE)
      const pending = await qaService.listProductQuestions({
        seller_id: seller.id,
        status: "pending",
      })
      pendingQuestions = pending?.length ?? 0
    } catch {
      pendingQuestions = 0
    }

    if (seller.status === "open") {
      try {
        const query = req.scope.resolve("query") as any
        // orders link to sellers through the order_seller link table —
        // resolve the seller's order ids there first, then read the orders
        const { data: links } = await query.graph({
          entity: "order_seller",
          fields: ["order_id"],
          filters: { seller_id: seller.id },
        })
        const orderIds = [
          ...new Set(
            ((links ?? []) as any[])
              .map((l) => l.order_id)
              .filter(Boolean),
          ),
        ] as string[]
        ordersTotal = orderIds.length
        let orders: any[] = []
        if (orderIds.length) {
          const { data } = await query.graph({
            entity: "order",
            fields: [
              "id",
              "status",
              "fulfillment_status",
              "total",
              "created_at",
            ],
            filters: { id: orderIds },
            pagination: { take: 200, order: { created_at: "DESC" } },
          })
          orders = (data ?? []) as any[]
        }
        const weekAgo = Date.now() - 7 * 24 * 60 * 60 * 1000
        let earnings = 0
        for (const o of orders) {
          if (o.status === "canceled") continue
          if (
            !["delivered", "canceled", "returned"].includes(
              o.fulfillment_status ?? "",
            )
          ) {
            ordersToShip++
          }
          if (new Date(o.created_at).getTime() >= weekAgo) {
            earnings += Number(o.total ?? 0)
          }
        }
        earningsWeek = earnings
      } catch {
        ordersToShip = 0
        ordersTotal = null
        earningsWeek = null
      }
    }
  }

  res.json({
    application,
    seller,
    pending_questions: pendingQuestions,
    orders_to_ship: ordersToShip,
    orders_total: ordersTotal,
    earnings_week: earningsWeek,
  })
}
