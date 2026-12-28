// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { WALLET_MODULE } from "../../../../modules/wallet/service"

/**
 * POST /admin/wallet/adjust - manual credit/debit for support & ops.
 * Body: {
 *   customer_id: string
 *   direction: "credit" | "debit"
 *   amount: number (XAF, positive)
 *   note: string (required — goes on the ledger entry)
 *   points?: number (HB points to award or remove, optional)
 * }
 * Every adjustment writes a ledger entry so the trail is auditable.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as Record<string, unknown>
  const customerId = String(body.customer_id ?? "")
  const direction = body.direction === "debit" ? "debit" : "credit"
  const amount = Math.round(Number(body.amount ?? 0))
  const note = String(body.note ?? "").trim()
  const points = Math.floor(Number(body.points ?? 0))

  if (!customerId) {
    res.status(400).json({ message: "customer_id is required" })
    return
  }
  if (!(amount > 0) && !(points > 0)) {
    res.status(400).json({ message: "amount or points must be positive" })
    return
  }
  if (!note) {
    res.status(400).json({ message: "note is required" })
    return
  }

  const service = req.scope.resolve(WALLET_MODULE)
  const staffId =
    (req.auth_context?.actor_id as string | undefined) ?? "admin"
  const stamp = Date.now()

  try {
    let entry = null
    if (amount > 0) {
      entry =
        direction === "credit"
          ? await service.credit({
              customerId,
              amount,
              currencyCode: "xaf",
              type: "adjustment",
              reference: `adj_${customerId}_${stamp}`,
              description: `Admin credit — ${note} (by ${staffId})`,
            })
          : await service.debit({
              customerId,
              amount,
              currencyCode: "xaf",
              reference: `adj_${customerId}_${stamp}`,
              description: `Admin debit — ${note} (by ${staffId})`,
            })
    }

    if (points > 0) {
      if (direction === "debit") {
        await service.removePoints(customerId, points)
      } else {
        await service.awardPoints(customerId, points)
      }
    }

    const { balance, points: held } = await service.getBalance(customerId)
    res.json({ ok: true, entry, balance, points: held })
  } catch (err) {
    const e = err as Error & { status?: number }
    res.status(e.status ?? 500).json({ message: e.message ?? "Adjust failed" })
  }
}
