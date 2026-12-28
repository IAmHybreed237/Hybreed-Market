// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { WALLET_MODULE } from "../../../../modules/wallet/service"

/**
 * GET /admin/wallet/topups - list top-up requests for staff review.
 * Query: status (pending|approved|rejected|cancelled), limit, offset.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve(WALLET_MODULE)
  const status = req.query.status as string | undefined
  const limit = Math.min(Number(req.query.limit) || 50, 200)
  const offset = Number(req.query.offset) || 0

  const filters: Record<string, unknown> = {}
  if (status) filters.status = status

  const [topups, count] = await service.listAndCountTopupRequests(filters, {
    order: { created_at: "DESC" },
    skip: offset,
    take: limit,
  })

  // attach the customer's identity — staff verify against the sender, so
  // knowing WHO submitted matters as much as the proof itself
  const accountIds = [...new Set(topups.map((t) => t.account_id))]
  const customerByAccount = new Map<string, Record<string, unknown>>()
  if (accountIds.length) {
    const accounts = await service.listWalletAccounts({ id: accountIds })
    const customerIds = [
      ...new Set(accounts.map((a) => a.customer_id).filter(Boolean)),
    ]
    const customerById = new Map<string, any>()
    if (customerIds.length) {
      try {
        const customerModule = req.scope.resolve("customer") as any
        const customers = await customerModule.listCustomers({
          id: customerIds,
        })
        for (const c of customers ?? []) customerById.set(c.id, c)
      } catch {
        // names are a convenience, never block the queue
      }
    }
    for (const a of accounts ?? []) {
      const c = customerById.get(a.customer_id)
      customerByAccount.set(a.id, {
        id: a.customer_id,
        name:
          [c?.first_name, c?.last_name].filter(Boolean).join(" ") || null,
        phone: c?.phone ?? null,
        email: c?.email ?? null,
      })
    }
  }

  res.json({
    topups: topups.map((t) => ({
      ...t,
      customer: customerByAccount.get(t.account_id) ?? null,
    })),
    count,
    limit,
    offset,
  })
}
