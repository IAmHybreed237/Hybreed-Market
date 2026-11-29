// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { TRENDING_MODULE } from "../../../modules/trending/service"

/**
 * GET /store/similar-items?product_id=xxx&limit=12
 *
 * Ranked item-to-item neighbors for the PDP "others are buying" rail.
 * Returns product IDs ONLY — a few hundred bytes — so clients hydrate
 * through their normal product paths. Lists are precomputed hourly by
 * the aggregation job; this route is a single indexed lookup plus a
 * short in-process cache.
 *
 * Always 200 with { ids } — empty ids just means "no neighbors yet",
 * and clients fall back to their own similarity logic.
 */

const CACHE = new Map<string, { at: number; ids: string[] }>()
const CACHE_TTL_MS = 60 * 1000

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const productId = String(req.query?.product_id ?? "")
  const limit = Math.min(Math.max(Number(req.query?.limit) || 12, 1), 30)
  if (!productId) {
    res.json({ ids: [] })
    return
  }

  const key = `${productId}:${limit}`
  const hit = CACHE.get(key)
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) {
    res.json({ ids: hit.ids })
    return
  }

  try {
    const service = req.scope.resolve(TRENDING_MODULE)
    const ids = (await service.getSimilarIds(productId)).slice(0, limit)
    if (CACHE.size > 2000) CACHE.clear()
    CACHE.set(key, { at: Date.now(), ids })
    res.json({ ids })
  } catch {
    res.json({ ids: [] })
  }
}
