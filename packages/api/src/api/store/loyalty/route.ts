import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  getLoyaltyCustomer,
  loyaltyState,
  readLoyalty,
  saveLoyalty,
} from "../../../lib/loyalty"
import { loadPlatformConfig } from "../../../lib/platform-config"

/**
 * GET /store/loyalty - loyalty state for the authenticated customer.
 * POST /store/loyalty - claim today's daily XP (idempotent).
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const customer = await getLoyaltyCustomer(req)
  if (!customer) {
    res.status(401).json({ message: "Authentication required" })
    return
  }
  res.json(loyaltyState(readLoyalty(customer)))
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customer = await getLoyaltyCustomer(req)
  if (!customer) {
    res.status(401).json({ message: "Authentication required" })
    return
  }

  const l = readLoyalty(customer)
  const s = loyaltyState(l)
  if (s.claimedToday) {
    res.json(s)
    return
  }

  const { loyalty } = await loadPlatformConfig(req.scope)
  const streakDay =
    s.streakDone + 1 > loyalty.streak_days.length ? 1 : s.streakDone + 1
  const earned = loyalty.streak_days[streakDay - 1]
  const next = {
    ...l,
    streakDay,
    lastClaim: new Date().toISOString().slice(0, 10),
    xp: l.xp + earned,
    points: l.points + earned,
  }

  try {
    await saveLoyalty(req, customer, next)
    res.json(loyaltyState(next))
  } catch {
    res.status(500).json({ message: "Could not save daily XP" })
  }
}
