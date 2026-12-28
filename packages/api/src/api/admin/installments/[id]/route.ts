// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { INSTALLMENTS_MODULE } from "../../../../modules/installments/service"
import { cancelPlan } from "../../../../lib/layaway"

const toNum = (v: unknown): number => {
  if (v == null) return 0
  if (typeof v === "number") return v
  const n = (v as { numeric?: unknown }).numeric
  return n == null ? Number(v) : Number(n)
}

const shape = (p: any) => ({
  ...p,
  total_amount: toNum(p.total_amount),
  amount_paid: toNum(p.amount_paid),
})

/**
 * GET /admin/installments/:id - plan detail with its payment schedule
 * and the customer's identity.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve(INSTALLMENTS_MODULE) as any
  const plan = await service
    .retrieveInstallmentPlan(req.params.id)
    .catch(() => null)
  if (!plan) {
    res.status(404).json({ message: "Plan not found" })
    return
  }
  const payments = await service.listPlanPayments(plan.id)

  let customer: any = null
  try {
    const customerModule = req.scope.resolve("customer") as any
    const [c] = await customerModule.listCustomers({ id: plan.customer_id })
    customer = c ?? null
  } catch {
    customer = null
  }

  res.json({
    plan: shape(plan),
    payments: (payments ?? []).map((p) => ({ ...p, amount: toNum(p.amount) })),
    customer: customer
      ? {
          id: customer.id,
          name:
            [customer.first_name, customer.last_name]
              .filter(Boolean)
              .join(" ") || null,
          phone: customer.phone ?? null,
          email: customer.email ?? null,
        }
      : { id: plan.customer_id },
  })
}

/**
 * POST /admin/installments/:id - staff actions on a plan.
 * Body:
 *   { action: "pause", days? }          push pending payments out (default 14)
 *   { action: "cancel", reason? }       admin cancel — buyer refunded to wallet
 *   { action: "mark_paid", part_number }  record a manual (cash/transfer) payment
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve(INSTALLMENTS_MODULE) as any
  const body = (req.body ?? {}) as Record<string, unknown>
  const action = String(body.action ?? "")

  try {
    if (action === "pause") {
      const days = Math.min(Math.max(Number(body.days) || 14, 1), 60)
      const updated = await service.pausePlan(req.params.id, days)
      res.json({ plan: shape(Array.isArray(updated) ? updated[0] : updated) })
      return
    }

    if (action === "cancel") {
      const result = await cancelPlan(req.scope, {
        planId: req.params.id,
        reason: String(body.reason ?? "admin_cancelled"),
        initiatedBy: "admin",
      })
      res.json({ plan: shape(result.plan), split: result.split })
      return
    }

    if (action === "mark_paid") {
      const partNumber = Number(body.part_number)
      if (!Number.isFinite(partNumber) || partNumber < 1) {
        res.status(400).json({ message: "part_number is required" })
        return
      }
      const result = await service.markInstallmentPaid({
        planId: req.params.id,
        partNumber,
        method: "manual",
        reference: `lay_${req.params.id}_p${partNumber}`,
        metadata: { marked_by: req.auth_context?.actor_id ?? "admin" },
      })
      res.json({ plan: shape(result.plan), payment: result.payment })
      return
    }

    res.status(400).json({ message: "action must be pause|cancel|mark_paid" })
  } catch (err) {
    const e = err as Error & { status?: number }
    res.status(e.status ?? 500).json({ message: e.message ?? "Action failed" })
  }
}
