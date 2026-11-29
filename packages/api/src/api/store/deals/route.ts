// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { TRENDING_MODULE } from "../../../modules/trending/service"

/**
 * GET /store/deals
 *
 * Product ids currently carrying the "nice deal" badge — the whole list,
 * which is tiny (badges are rare by design). Clients fetch once per
 * session and check membership locally; no per-product queries.
 * State is precomputed hourly by the aggregation job with hysteresis,
 * so this route is a single indexed read plus a short in-process cache.
 *
 * Always 200 with { ids } — empty just means "no deals right now".
 */

let cache: { at: number; ids: string[] } | null = null
const CACHE_TTL_MS = 60 * 1000

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) {
    res.json({ ids: cache.ids })
    return
  }

  try {
    const service = req.scope.resolve(TRENDING_MODULE)
    const ids = await service.getDealBadgeIds()
    cache = { at: Date.now(), ids }
    res.json({ ids })
  } catch {
    res.json({ ids: [] })
  }
}
