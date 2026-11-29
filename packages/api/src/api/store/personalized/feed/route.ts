// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  ProductStatus,
  QueryContext,
} from "@medusajs/framework/utils"
import { TRENDING_MODULE } from "../../../../modules/trending/service"

/**
 * GET /store/personalized/feed
 *
 * The one ranking endpoint every surface consumes. Returns ranked product
 * IDs ONLY — a tiny payload for slow networks; clients hydrate product
 * details through their normal cached paths.
 *
 * Query params:
 *   surface    — home | search | similar | category (affects diversity)
 *   limit      — max ids (default 20, cap 60)
 *   device_id  — anonymous identity when not signed in
 *   region_id  — pricing context (prices feed price-band affinity)
 *   city       — reserved for future city weighting
 *   seed       — client-generated session seed for stable-but-fresh shuffle
 *
 * Hard guarantee: ANY failure → newest-first fallback. This endpoint must
 * never be the reason the app shows nothing.
 */

// --- in-process candidate cache: the candidate pool is identical for all
// users in a region, so refetching per request would waste exactly the
// time personalization is supposed to save. 60s TTL.
const CANDIDATE_CACHE = new Map<
  string,
  { at: number; candidates: any[] }
>()
const CANDIDATE_TTL_MS = 60 * 1000
const MAX_CANDIDATES = 500

// --- per-actor result memo: pull-to-refresh storms shouldn't recompute.
// short TTL — the point is dedupe, not staleness.
const RESULT_CACHE = new Map<string, { at: number; ids: string[] }>()
const RESULT_TTL_MS = 3 * 60 * 1000

const pruneCache = (map: Map<string, { at: number }>, ttl: number) => {
  if (map.size < 500) return
  const now = Date.now()
  for (const [k, v] of map) {
    if (now - v.at > ttl) map.delete(k)
  }
}

const priceOf = (p: any): number | null => {
  let best: number | null = null
  for (const v of p.variants ?? []) {
    const calc = v.calculated_price?.calculated_amount
    const raw = Array.isArray(v.prices) && v.prices.length
      ? Math.min(...v.prices.map((x: any) => Number(x.amount) || Infinity))
      : null
    const amount = typeof calc === "number" ? calc : raw
    if (typeof amount === "number" && isFinite(amount)) {
      if (best == null || amount < best) best = amount
    }
  }
  return best
}

async function loadCandidates(query: any, regionId?: string) {
  const cacheKey = regionId || "all"
  const hit = CANDIDATE_CACHE.get(cacheKey)
  if (hit && Date.now() - hit.at < CANDIDATE_TTL_MS) return hit.candidates

  let pricingContext: Record<string, unknown> = {}
  if (regionId) {
    try {
      const { data: regions } = await query.graph({
        entity: "region",
        fields: ["id", "currency_code"],
        filters: { id: regionId },
      })
      const region = regions?.[0]
      if (region) {
        pricingContext = {
          region_id: regionId,
          currency_code: region.currency_code,
        }
      }
    } catch {
      // no pricing context — price-fit signal just degrades to neutral
    }
  }

  const fields = [
    "id",
    "created_at",
    "categories.id",
    "sellers.id",
    "variants.prices.*",
    ...(pricingContext.currency_code ? ["variants.calculated_price.*"] : []),
  ]

  const { data: products = [] } = await query.graph({
    entity: "product",
    fields,
    filters: { status: ProductStatus.PUBLISHED },
    pagination: { skip: 0, take: MAX_CANDIDATES },
    context: pricingContext.currency_code
      ? { variants: { calculated_price: QueryContext(pricingContext) } }
      : {},
  })

  const candidates = (products as any[]).map((p) => ({
    id: p.id as string,
    category_ids: (p.categories ?? []).map((c: any) => c.id as string),
    seller_id: Array.isArray(p.sellers) ? p.sellers[0]?.id ?? null : null,
    price: priceOf(p),
    created_at: p.created_at,
  }))

  pruneCache(CANDIDATE_CACHE, CANDIDATE_TTL_MS)
  CANDIDATE_CACHE.set(cacheKey, { at: Date.now(), candidates })
  return candidates
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const limit = Math.min(Math.max(Number(req.query?.limit) || 20, 1), 60)
  const offset = Math.max(Number(req.query?.offset) || 0, 0)
  const regionId = req.query?.region_id ? String(req.query.region_id) : undefined
  const deviceId = req.query?.device_id ? String(req.query.device_id) : null
  const seed = Math.max(1, Number(req.query?.seed) || 1)

  // identity: signed-in customer beats device id
  const customerId = (req.auth_context?.actor_id as string | undefined) ?? null
  const actorId = customerId || deviceId

  const memoKey = `${actorId ?? "anon"}:${regionId ?? ""}:${limit}:${offset}:${seed}`
  const memo = RESULT_CACHE.get(memoKey)
  if (memo && Date.now() - memo.at < RESULT_TTL_MS) {
    res.json({ ids: memo.ids, personalized: !!actorId, cached: true })
    return
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  try {
    const service = req.scope.resolve(TRENDING_MODULE)

    const [candidates, profile] = await Promise.all([
      loadCandidates(query, regionId),
      service.getProfile(actorId),
    ])

    if (!candidates.length) {
      res.json({ ids: [], personalized: false })
      return
    }

    const stats = await service.getStatsForProducts(
      candidates.map((c: any) => c.id)
    )

    // rank a FIXED window regardless of page — a window that grew with
    // offset would reshuffle the exploration mix and duplicate items at
    // page boundaries. 240 covers deep scrolling on any realistic catalog
    const rankWindow = 240
    const ranked = service.rank(profile, stats, candidates, {
      limit: rankWindow,
      explorationRatio: profile ? 0.25 : 0.5, // no profile → lean on discovery
      maxPerSeller: 2,
      maxPerCategory: 5,
      seed,
    })
    const ids = ranked.slice(offset, offset + limit)

    pruneCache(RESULT_CACHE, RESULT_TTL_MS)
    RESULT_CACHE.set(memoKey, { at: Date.now(), ids })

    res.json({ ids, personalized: !!profile })
  } catch (e) {
    // fallback: newest-first — exactly what the app does today without
    // personalization. Never an error to the client.
    try {
      const candidates = await loadCandidates(query, regionId)
      const ids = candidates
        .slice()
        .sort(
          (a: any, b: any) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )
        .slice(offset, offset + limit)
        .map((c: any) => c.id)
      res.json({ ids, personalized: false, fallback: true })
    } catch {
      res.json({ ids: [], personalized: false, fallback: true })
    }
  }
}
