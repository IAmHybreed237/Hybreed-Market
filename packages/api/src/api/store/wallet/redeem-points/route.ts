// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { WALLET_MODULE } from "../../../../modules/wallet/service"
import { loadPlatformConfig } from "../../../../lib/platform-config"

/**
 * POST /store/wallet/redeem-points - convert HB points into spendable wallet
 * balance at 1 pt = 1 XAF. Body: { points? } - omitted or "all" redeems the
 * full points balance. Minimum redemption: 100 pts.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }

  const service = req.scope.resolve(WALLET_MODULE)
  const cfg = await loadPlatformConfig(req.scope)
  const min = Math.floor(cfg.points.redeem_min)

  let points = Number(req.body?.points)
  if (!Number.isFinite(points) || req.body?.points === "all" || req.body?.points == null) {
    const { points: held } = await service.getBalance(customerId)
    points = Math.floor(held)
  }

  if (points < min) {
    res
      .status(400)
      .json({ message: `Minimum redemption is ${min} points` })
    return
  }

  try {
    const result = await service.redeemPoints({
      customerId,
      points,
      rate: cfg.points.redeem_rate,
    })
    res.json({
      redeemed: points,
      xaf_credited: Math.round(points * cfg.points.redeem_rate),
      balance: result.balance,
      points: result.points,
    })
  } catch (err) {
    const e = err as Error & { status?: number }
    res.status(e.status ?? 500).json({ message: e.message ?? "Redemption failed" })
  }
}
