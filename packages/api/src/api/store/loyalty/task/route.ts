import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  getLoyaltyCustomer,
  loyaltyState,
  readLoyalty,
  saveLoyalty,
} from "../../../../lib/loyalty"
import { loadPlatformConfig } from "../../../../lib/platform-config"

/**
 * POST /store/loyalty/task { id } - claim XP for a completed task (once per task).
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customer = await getLoyaltyCustomer(req)
  if (!customer) {
    res.status(401).json({ message: "Authentication required" })
    return
  }

  const id = Number((req.body as any)?.id)
  const { loyalty } = await loadPlatformConfig(req.scope)
  const xp = loyalty.task_xp[String(id)]
  if (xp == null) {
    res.status(400).json({ message: "Unknown task" })
    return
  }

  const l = readLoyalty(customer)
  const claimed = l.claimedTasks ?? []
  if (claimed.includes(id)) {
    res.json(loyaltyState(l))
    return
  }

  const next = {
    ...l,
    claimedTasks: [...claimed, id],
    xp: l.xp + xp,
    points: l.points + xp,
  }

  try {
    await saveLoyalty(req, customer, next)
    res.json(loyaltyState(next))
  } catch {
    res.status(500).json({ message: "Could not claim task" })
  }
}
