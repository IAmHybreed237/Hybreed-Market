// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { INSTALLMENTS_MODULE } from "../../../modules/installments/service"

const toNum = (v: unknown): number => {
  if (v == null) return 0
  if (typeof v === "number") return v
  const n = (v as { numeric?: unknown }).numeric
  return n == null ? Number(v) : Number(n)
}

const nameOf = (c: any) =>
  [c?.first_name, c?.last_name].filter(Boolean).join(" ") || null

/**
 * GET /admin/installments - every Pay Small Small plan, newest first.
 * Query:
 *   status   (active|completed|cancelled|expired — default all)
 *   overdue  ("1" — only active plans past their next due date)
 *   limit, offset
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve(INSTALLMENTS_MODULE) as any
  const status = req.query.status as string | undefined
  const overdueOnly = String(req.query.overdue ?? "") === "1"
  const limit = Math.min(Number(req.query.limit) || 50, 200)
  const offset = Number(req.query.offset) || 0

  const filters: Record<string, unknown> = {}
  if (status && status !== "all") filters.status = status

  const [plans, count] = await service.listAndCountInstallmentPlans(
    filters,
    { order: { created_at: "DESC" }, skip: offset, take: limit }
  )

  const now = Date.now()
  const shaped = (plans ?? []).map((p) => ({
    ...p,
    total_amount: toNum(p.total_amount),
    amount_paid: toNum(p.amount_paid),
    overdue:
      p.status === "active" &&
      !!p.next_due_at &&
      new Date(p.next_due_at).getTime() < now,
  }))

  const filtered = overdueOnly ? shaped.filter((p) => p.overdue) : shaped

  // attach customer identity
  const customerIds = [...new Set(filtered.map((p) => p.customer_id))]
  const customerById = new Map<string, any>()
  if (customerIds.length) {
    try {
      const customerModule = req.scope.resolve("customer") as any
      const customers = await customerModule.listCustomers({
        id: customerIds,
      })
      for (const c of customers ?? []) customerById.set(c.id, c)
    } catch {
      // convenience only
    }
  }

  res.json({
    plans: filtered.map((p) => {
      const c = customerById.get(p.customer_id)
      return {
        ...p,
        customer: c
          ? {
              id: c.id,
              name: nameOf(c),
              phone: c.phone ?? null,
              email: c.email ?? null,
            }
          : { id: p.customer_id, name: null, phone: null, email: null },
      }
    }),
    count: overdueOnly ? filtered.length : count,
    limit,
    offset,
  })
}
