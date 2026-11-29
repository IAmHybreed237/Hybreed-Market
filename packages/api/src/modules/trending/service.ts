import { MedusaService } from "@medusajs/framework/utils"
import TrendingEvent from "./models/event"
import InterestProfile from "./models/profile"
import ProductStats from "./models/product-stats"
import ProductSimilarity from "./models/similarity"
import ProductDeal from "./models/deal"
import {
  computeSimilarLists,
  type SimilarityInput,
} from "../../lib/product-similarity"
import {
  computeDealVerdicts,
  type DealProductDoc,
} from "../../lib/product-deals"

export const TRENDING_MODULE = "trending"

/**
 * Raw events are kept for a trailing window only â€” the aggregation job
 * compresses them into interest profiles + product stats, so history
 * survives pruning without storage growing unboundedly.
 */
const PRUNE_AFTER_MS = 30 * 24 * 60 * 60 * 1000 // 30 days of raw events
const AGGREGATE_WINDOW_MS = 90 * 24 * 60 * 60 * 1000 // 90d lookback for profiles
const HALF_LIFE_DAYS = 14 // engagement halves in weight every 2 weeks
const WINDOW_FALLBACK_TAKE = 5000
const MAX_EVENTS_PER_BATCH = 100

// how much each event type says "this user is interested"
const TYPE_WEIGHTS: Record<string, number> = {
  impression: 0,
  view: 1,
  search: 2,
  share: 1.5,
  like: 3,
  list_add: 3.5,
  unlike: -3,
  cart_add: 4,
  follow_seller: 4,
  purchase: 5,
  // promo impressions/taps: stored for analysis, zero weight so they never
  // distort a user's interest profile
  promo: 0,
}

export type TrackingEventInput = {
  type: string
  term?: string | null
  productId?: string | null
  categoryIds?: string[] | null
  sellerId?: string | null
  customerId?: string | null
  deviceId?: string | null
  city?: string | null
  weight?: number | null
  price?: number | null
}

const bump = (map: Map<string, number>, key: string | null | undefined, by = 1) => {
  if (!key) return
  map.set(key, (map.get(key) || 0) + by)
}

const top = (map: Map<string, number>, n: number) =>
  [...map.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([key, count]) => ({ key, count }))

/** recency decay: halves every HALF_LIFE_DAYS */
const decay = (ageMs: number) =>
  Math.pow(0.5, ageMs / (HALF_LIFE_DAYS * 24 * 60 * 60 * 1000))

const VALID_TYPES = new Set(Object.keys(TYPE_WEIGHTS))

export default class TrendingService extends MedusaService({
  TrendingEvent,
  InterestProfile,
  ProductStats,
  ProductSimilarity,
  ProductDeal,
}) {
  /** Normalize + validate a batch of client events. Drops junk silently â€”
   *  tracking must never fail the caller. */
  sanitizeBatch(raw: any[]): TrackingEventInput[] {
    const out: TrackingEventInput[] = []
    for (const e of raw.slice(0, MAX_EVENTS_PER_BATCH)) {
      if (!e || typeof e !== "object") continue
      const type = typeof e.type === "string" ? e.type : ""
      if (!VALID_TYPES.has(type)) continue
      if (type === "search" && !String(e.term ?? "").trim()) continue
      if (
        ["view", "impression", "like", "unlike", "list_add", "cart_add", "purchase", "share"].includes(type) &&
        !e.product_id && !e.productId
      ) continue
      if (type === "follow_seller" && !e.seller_id && !e.sellerId) continue
      out.push({
        type,
        term: typeof e.term === "string" ? e.term.trim().toLowerCase().slice(0, 120) : null,
        productId: (e.product_id ?? e.productId ?? null) as string | null,
        categoryIds: Array.isArray(e.category_ids ?? e.categoryIds)
          ? (e.category_ids ?? e.categoryIds).slice(0, 10).map(String)
          : [],
        sellerId: (e.seller_id ?? e.sellerId ?? null) as string | null,
        deviceId: (e.device_id ?? e.deviceId ?? null) as string | null,
        city: typeof e.city === "string" ? e.city.trim().slice(0, 80) : null,
        weight: typeof e.weight === "number" && e.weight > 0 && e.weight <= 10 ? e.weight : 1,
        price: typeof e.price === "number" && e.price >= 0 && e.price < 1e12 ? e.price : null,
      })
    }
    return out
  }

  async recordEvents(events: TrackingEventInput[], customerId?: string | null) {
    if (!events.length) return
    await this.createTrendingEvents(
      events.map((input) => ({
        type: input.type,
        term: input.term || null,
        product_id: input.productId || null,
        category_ids: input.categoryIds?.length ? input.categoryIds.join(",") : null,
        customer_id: customerId || input.customerId || null,
        device_id: input.deviceId || null,
        seller_id: input.sellerId || null,
        city: input.city || null,
        weight: input.weight ?? 1,
        price: input.price ?? null,
      }))
    )
  }

  /** legacy single-event entry point (kept for the old route) */
  async recordEvent(input: TrackingEventInput) {
    await this.recordEvents([input])
  }

  /**
   * Compress raw events into interest profiles + product stats.
   * Runs in the aggregation job â€” never in the request path.
   * Also prunes raw events past the retention window.
   */
  /**
   * @param enrichment optional product lookup (id -> categories/seller)
   *        supplied by the job, which can query the catalog. Events carry
   *        small payloads; the server fills in product context here.
   */
  async aggregate(
    enrichment?: Map<string, { category_ids: string[]; seller_id: string | null }>
  ) {
    const now = Date.now()

    // ---- prune raw events beyond retention ----
    try {
      const cutoff = new Date(now - PRUNE_AFTER_MS)
      for (;;) {
        const old = await this.listTrendingEvents(
          { created_at: { $lt: cutoff } },
          { take: 1000 }
        )
        if (!old?.length) break
        await this.deleteTrendingEvents(old.map((e: any) => e.id))
        if (old.length < 1000) break
      }
    } catch {
      // pruning is best-effort
    }

    // ---- load the aggregation window ----
    let events: any[] = []
    try {
      events =
        (await this.listTrendingEvents(
          { created_at: { $gte: new Date(now - AGGREGATE_WINDOW_MS) } },
          { take: 100000, order: { created_at: "DESC" } }
        )) || []
    } catch {
      return { profiles: 0, products: 0 }
    }

    // ---- per-actor accumulation ----
    type Acc = {
      cats: Map<string, number>
      sellers: Map<string, number>
      products: Map<string, number>
      terms: string[]
      priceSum: number
      priceCount: number
      priceMin: number
      priceMax: number
      city: string | null
      count: number
      last: number
    }
    const actors = new Map<string, Acc>()
    // per-product accumulation
    type PAcc = {
      views: number; likes: number; carts: number; purchases: number; impressions: number
      cities: Map<string, number>
    }
    const products = new Map<string, PAcc>()

    const accFor = (actor: string): Acc => {
      let a = actors.get(actor)
      if (!a) {
        a = {
          cats: new Map(), sellers: new Map(), products: new Map(),
          terms: [], priceSum: 0, priceCount: 0, priceMin: Infinity, priceMax: 0,
          city: null, count: 0, last: 0,
        }
        actors.set(actor, a)
      }
      return a
    }

    // identity merge: events carrying BOTH customer and device id prove the
    // device belongs to that customer, so pre-login activity on the device
    // enriches the same profile instead of a throwaway anonymous one
    const deviceToCustomer = new Map<string, string>()
    for (const e of events) {
      if (e.customer_id && e.device_id) {
        deviceToCustomer.set(e.device_id as string, e.customer_id as string)
      }
    }

    for (const e of events) {
      const type = e.type as string
      const base = TYPE_WEIGHTS[type] ?? 0
      const ageMs = now - new Date(e.created_at).getTime()
      const w = base * (e.weight ?? 1) * decay(ageMs)
      const ts = new Date(e.created_at).getTime()

      // product stats (no decay for counts â€” quality is lifetime engagement,
      // rates computed at ranking time)
      const pid = e.product_id as string | null
      if (pid) {
        let p = products.get(pid)
        if (!p) {
          p = { views: 0, likes: 0, carts: 0, purchases: 0, impressions: 0, cities: new Map() }
          products.set(pid, p)
        }
        if (type === "view") p.views++
        else if (type === "like") p.likes++
        else if (type === "cart_add") p.carts++
        else if (type === "purchase") p.purchases++
        else if (type === "impression") p.impressions++
        if (e.city && type !== "impression") bump(p.cities, e.city)
      }

      // actor profile â€” need an identity, skip truly anonymous noise
      const rawActor = (e.customer_id as string) || (e.device_id as string)
      if (!rawActor || base === 0) continue
      const actor =
        (e.customer_id as string) ||
        deviceToCustomer.get(e.device_id as string) ||
        rawActor
      const a = accFor(actor)
      a.count++
      if (ts > a.last) a.last = ts
      if (e.city) a.city = e.city

      if (type === "search") {
        const t = (e.term as string) || ""
        if (t && !a.terms.includes(t)) {
          a.terms.unshift(t)
          a.terms = a.terms.slice(0, 20)
        }
        continue
      }
      if (type === "follow_seller") {
        bump(a.sellers, e.seller_id, w)
        continue
      }
      // product-related events: attribute weight to product, its categories,
      // and its seller
      if (pid) {
        bump(a.products, pid, w)
        const enr = enrichment?.get(pid)
        const catSource =
          String(e.category_ids || "").split(",").filter((c) => c.trim()).length
            ? String(e.category_ids).split(",")
            : (enr?.category_ids ?? [])
        for (const c of catSource) {
          const id = String(c).trim()
          if (id) bump(a.cats, id, w)
        }
        const sellerId = (e.seller_id as string) || enr?.seller_id || null
        if (sellerId) bump(a.sellers, sellerId, w * 0.5)
        // price affinity learns from strong-intent events only — casual
        // views of expensive items shouldn't drag the band upward
        if (
          typeof e.price === "number" &&
          ["like", "list_add", "cart_add", "purchase"].includes(type)
        ) {
          a.priceSum += e.price
          a.priceCount++
          if (e.price < a.priceMin) a.priceMin = e.price
          if (e.price > a.priceMax) a.priceMax = e.price
        }
      }
    }

    // ---- write profiles (replace row per actor) ----
    let profileCount = 0
    const existing =
      (await this.listInterestProfiles({}, { take: 100000 })) || []
    const existingByActor = new Map(existing.map((p: any) => [p.actor_id, p]))

    const toCreate: any[] = []
    const toUpdate: any[] = []
    for (const [actor, a] of actors) {
      const obj = {
        actor_id: actor,
        category_scores: Object.fromEntries(
          [...a.cats.entries()].sort((x, y) => y[1] - x[1]).slice(0, 50)
        ),
        seller_scores: Object.fromEntries(
          [...a.sellers.entries()].sort((x, y) => y[1] - x[1]).slice(0, 50)
        ),
        product_scores: Object.fromEntries(
          [...a.products.entries()].sort((x, y) => y[1] - x[1]).slice(0, 100)
        ),
        price_stats:
          a.priceCount > 0
            ? { sum: a.priceSum, count: a.priceCount, min: a.priceMin, max: a.priceMax }
            : null,
        search_terms: a.terms,
        city: a.city,
        events_count: a.count,
        last_active_at: new Date(a.last),
      }
      const ex = existingByActor.get(actor)
      if (ex) {
        toUpdate.push({ id: (ex as any).id, ...obj })
      } else {
        toCreate.push(obj)
      }
      profileCount++
    }
    // upsertX is not a generated method in this Medusa version — split
    // creates and updates explicitly
    if (toCreate.length) await this.createInterestProfiles(toCreate)
    if (toUpdate.length) await this.updateInterestProfiles(toUpdate)

    // ---- write product stats ----
    const existingStats =
      (await this.listProductStats({}, { take: 100000 })) || []
    const statsByProduct = new Map(existingStats.map((s: any) => [s.product_id, s]))
    const statCreates: any[] = []
    const statUpdates: any[] = []
    let maxEngagement = 1
    for (const [, p] of products) {
      const eng = p.views + p.likes * 3 + p.carts * 4 + p.purchases * 5
      if (eng > maxEngagement) maxEngagement = eng
    }
    for (const [pid, p] of products) {
      const eng = p.views + p.likes * 3 + p.carts * 4 + p.purchases * 5
      // quality: log-scaled lifetime engagement, blended with conversion-ish
      // rates so a rarely-shown good product isn't buried
      const volumeScore = Math.log1p(eng) / Math.log1p(maxEngagement)
      const rateScore =
        p.impressions > 20
          ? Math.min(1, (p.views / Math.max(1, p.impressions)) * 3)
          : 0.5 // insufficient data â†’ neutral
      const quality = Math.round((volumeScore * 0.6 + rateScore * 0.4) * 1000) / 1000
      const obj = {
        product_id: pid,
        views: p.views,
        likes: p.likes,
        cart_adds: p.carts,
        purchases: p.purchases,
        impressions: p.impressions,
        quality,
        city_counts: Object.fromEntries(
          [...p.cities.entries()].sort((x, y) => y[1] - x[1]).slice(0, 20)
        ),
      }
      const ex = statsByProduct.get(pid)
      if (ex) statUpdates.push({ id: (ex as any).id, ...obj })
      else statCreates.push(obj)
    }
    if (statCreates.length) await this.createProductStats(statCreates)
    if (statUpdates.length) await this.updateProductStats(statUpdates)

    // prune stats rows for products with zero remaining events (deleted products)
    const stale = existingStats.filter((s: any) => !products.has(s.product_id))
    if (stale.length) {
      await this.deleteProductStats(stale.map((s: any) => s.id))
    }

    return { profiles: profileCount, products: products.size }
  }

  /** Load a single actor's profile â€” one indexed lookup in the request path. */
  async getProfile(actorId: string | null | undefined) {
    if (!actorId) return null
    try {
      const rows = await this.listInterestProfiles({ actor_id: actorId }, { take: 1 })
      return (rows as any[])?.[0] ?? null
    } catch {
      return null
    }
  }

  /** Load quality stats for a set of product ids â€” single indexed scan. */
  async getStatsForProducts(productIds: string[]) {
    if (!productIds.length) return new Map<string, any>()
    try {
      const rows = await this.listProductStats({ product_id: productIds }, { take: 10000 })
      return new Map((rows as any[]).map((r) => [r.product_id, r]))
    } catch {
      return new Map()
    }
  }

  /**
   * Item-to-item co-views: products looked at by the same actor inside the
   * aggregation window. Cheap "users who viewed X also viewed Y" signal —
   * sparse at low volume, so it only nudges content similarity.
   */
  private async loadCoViews(): Promise<Map<string, number>> {
    const pairs = new Map<string, number>()
    try {
      const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000)
      const events =
        (await this.listTrendingEvents(
          {
            created_at: { $gte: since },
            type: ["view", "cart_add", "purchase"],
          },
          { take: 50000, order: { created_at: "DESC" } }
        )) || []
      // actor -> set of product ids (cap per actor so one bot session
      // can't create a giant clique of meaningless pairs)
      const byActor = new Map<string, Set<string>>()
      for (const e of events as any[]) {
        const actor = e.customer_id || e.device_id
        const pid = e.product_id
        if (!actor || !pid) continue
        let s = byActor.get(actor)
        if (!s) {
          s = new Set()
          byActor.set(actor, s)
        }
        if (s.size < 50) s.add(pid)
      }
      for (const s of byActor.values()) {
        const ids = [...s]
        for (let i = 0; i < ids.length; i++) {
          for (let j = i + 1; j < ids.length; j++) {
            const key = [ids[i], ids[j]].sort().join("|")
            pairs.set(key, (pairs.get(key) ?? 0) + 1)
          }
        }
      }
    } catch {
      // co-views are a bonus signal — similarity still works without them
    }
    return pairs
  }

  /**
   * Recompute and store item-to-item neighbor lists for the whole catalog.
   * Called by the hourly aggregation job; the request path only ever reads
   * the stored id lists.
   */
  async computeSimilarities(input: SimilarityInput) {
    const lists = computeSimilarLists({
      ...input,
      coViews: input.coViews ?? (await this.loadCoViews()),
    })

    const existing =
      (await this.listProductSimilarities({}, { take: 100000 })) || []
    const byProduct = new Map(
      (existing as any[]).map((r) => [r.product_id, r])
    )
    const liveIds = new Set(input.products.map((p) => p.id))

    const creates: any[] = []
    const updates: any[] = []
    for (const [pid, ids] of lists) {
      const obj = { product_id: pid, similar_ids: ids }
      const ex = byProduct.get(pid)
      if (ex) updates.push({ id: ex.id, ...obj })
      else creates.push(obj)
    }
    if (creates.length) await this.createProductSimilarities(creates)
    if (updates.length) await this.updateProductSimilarities(updates)

    // drop rows for products that no longer qualify (unpublished/deleted)
    // or whose neighbor list emptied out
    const stale = (existing as any[]).filter(
      (r) => !liveIds.has(r.product_id) || !lists.has(r.product_id)
    )
    if (stale.length) {
      await this.deleteProductSimilarities(stale.map((r: any) => r.id))
    }

    return { products: lists.size }
  }

  /** Ranked neighbor ids for one product — one indexed lookup. */
  async getSimilarIds(productId: string): Promise<string[]> {
    if (!productId) return []
    try {
      const rows = await this.listProductSimilarities(
        { product_id: productId },
        { take: 1 }
      )
      const ids = (rows as any[])?.[0]?.similar_ids
      return Array.isArray(ids) ? ids.filter(Boolean) : []
    } catch {
      return []
    }
  }

  /**
   * Recompute "nice deal" badge state for the whole catalog.
   * Comparability is internal (same category / attribute twins, same
   * condition class, in stock); hysteresis keeps badges stable across
   * small daily price fluctuations. Called by the hourly job.
   */
  async computeDeals(products: DealProductDoc[]) {
    const existing = (await this.listProductDeals({}, { take: 100000 })) || []
    const byProduct = new Map((existing as any[]).map((r) => [r.product_id, r]))
    const prev = new Map(
      (existing as any[]).map((r) => [
        r.product_id,
        { badge: !!r.badge, badge_since: r.badge_since ?? null },
      ])
    )

    const verdicts = computeDealVerdicts(products, prev as any)
    const liveIds = new Set(products.map((p) => p.id))

    const creates: any[] = []
    const updates: any[] = []
    for (const v of verdicts.values()) {
      const obj = {
        product_id: v.product_id,
        badge: v.badge,
        price_index: v.price_index,
        badge_since: v.badge_since,
      }
      const ex = byProduct.get(v.product_id)
      if (ex) updates.push({ id: ex.id, ...obj })
      else creates.push(obj)
    }
    if (creates.length) await this.createProductDeals(creates)
    if (updates.length) await this.updateProductDeals(updates)

    const stale = (existing as any[]).filter((r) => !liveIds.has(r.product_id))
    if (stale.length) {
      await this.deleteProductDeals(stale.map((r: any) => r.id))
    }

    return {
      products: verdicts.size,
      badged: [...verdicts.values()].filter((v) => v.badge).length,
    }
  }

  /** Product ids currently carrying the "nice deal" badge. */
  async getDealBadgeIds(): Promise<string[]> {
    try {
      const rows = await this.listProductDeals({ badge: true }, { take: 100000 })
      return (rows as any[]).map((r) => r.product_id).filter(Boolean)
    } catch {
      return []
    }
  }

  /**
   * Score + order candidate products for an actor.
   * Pure arithmetic over precomputed data â€” no raw event access.
   *
   * candidates: [{ id, category_ids, seller_id, price, created_at }]
   * Returns ordered ids with per-product scores.
   */
  rank(
    profile: any | null,
    statsMap: Map<string, any>,
    candidates: {
      id: string
      category_ids?: string[]
      seller_id?: string | null
      price?: number | null
      created_at?: string | Date | null
    }[],
    opts: {
      limit?: number
      explorationRatio?: number // fraction of slots for non-profile discovery
      maxPerSeller?: number
      maxPerCategory?: number
      seed?: number // stable randomness per request
    } = {}
  ) {
    const {
      limit = 20,
      explorationRatio = 0.25,
      maxPerSeller = 2,
      maxPerCategory = 5,
      seed = 1,
    } = opts

    const catScores: Record<string, number> = profile?.category_scores ?? {}
    const sellerScores: Record<string, number> = profile?.seller_scores ?? {}
    const engaged: Record<string, number> = profile?.product_scores ?? {}
    const priceStats = profile?.price_stats ?? null

    // normalize profile vectors to 0..1
    const maxCat = Math.max(0.0001, ...Object.values(catScores).map(Number))
    const maxSeller = Math.max(0.0001, ...Object.values(sellerScores).map(Number))
    const priceAvg = priceStats && priceStats.count > 0 ? priceStats.sum / priceStats.count : null

    // deterministic pseudo-random per (seed, id) so exploration slots are
    // stable within a request but vary across requests
    const rand = (id: string) => {
      let h = seed
      for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0
      return (h % 1000) / 1000
    }

    const nowMs = Date.now()
    const scored = candidates.map((c) => {
      const st = statsMap.get(c.id)
      const quality = st?.quality ?? 0.3 // unknown products get a fair default

      // affinity: strongest matching category + seller affinity
      let catAff = 0
      for (const cid of c.category_ids ?? []) {
        const s = (catScores[cid] ?? 0) / maxCat
        if (s > catAff) catAff = s
      }
      const sellerAff = c.seller_id ? (sellerScores[c.seller_id] ?? 0) / maxSeller : 0

      // price fit: gaussian-ish distance from the user's average price
      let priceFit = 0.5
      if (priceAvg != null && c.price != null && priceAvg > 0) {
        const ratio = c.price / priceAvg
        const dist = Math.abs(Math.log(Math.max(0.05, ratio)))
        priceFit = Math.exp(-dist * dist * 1.5)
      }

      // freshness: products younger than ~3 weeks get a small bump
      let freshness = 0
      if (c.created_at) {
        const ageDays = (nowMs - new Date(c.created_at).getTime()) / 86400000
        freshness = Math.max(0, 1 - ageDays / 21) * 0.5
      }

      // slight downweight for things the user already heavily engaged with
      // (they've seen it â€” show them something new), but never negative
      const fatigue = Math.min(0.3, (engaged[c.id] ?? 0) * 0.05)

      const personal = catAff * 0.45 + sellerAff * 0.25 + priceFit * 0.3
      const score =
        personal * 1.0 + quality * 0.5 + freshness + rand(c.id) * 0.15 - fatigue

      return { id: c.id, score, personal, quality, seller: c.seller_id, cats: c.category_ids ?? [] }
    })

    scored.sort((a, b) => b.score - a.score)

    // ---- diversity + exploration assembly ----
    const explorationSlots = Math.max(1, Math.round(limit * explorationRatio))
    const exploitSlots = limit - explorationSlots
    const picked: string[] = []
    const sellerCount = new Map<string, number>()
    const catCount = new Map<string, number>()

    const tryPick = (item: (typeof scored)[0], enforceCaps: boolean) => {
      if (picked.includes(item.id)) return false
      if (enforceCaps) {
        if (item.seller && (sellerCount.get(item.seller) ?? 0) >= maxPerSeller) return false
        const dominantCat = item.cats[0]
        if (dominantCat && (catCount.get(dominantCat) ?? 0) >= maxPerCategory) return false
      }
      picked.push(item.id)
      if (item.seller) sellerCount.set(item.seller, (sellerCount.get(item.seller) ?? 0) + 1)
      const dominantCat = item.cats[0]
      if (dominantCat) catCount.set(dominantCat, (catCount.get(dominantCat) ?? 0) + 1)
      return true
    }

    // exploitation slots: best-scored personalized items
    for (const item of scored) {
      if (picked.length >= exploitSlots) break
      tryPick(item, true)
    }
    // exploration slots: high-quality or fresh items OUTSIDE the profile's
    // comfort zone â€” prevents feedback loops and surfaces new inventory
    const explorers = scored
      .filter((s) => s.personal < 0.3)
      .sort((a, b) => b.quality + rand(b.id) * 0.4 - (a.quality + rand(a.id) * 0.4))
    let expAdded = 0
    for (const item of explorers) {
      if (expAdded >= explorationSlots) break
      if (tryPick(item, true)) expAdded++
    }
    // fill any shortfall without caps rather than returning a thin page
    for (const item of scored) {
      if (picked.length >= limit) break
      tryPick(item, false)
    }

    return picked.slice(0, limit)
  }

  /** Aggregated search/view activity within the last `windowMinutes`. */
  async getTrends(windowMinutes = 30, city?: string | null) {
    const since = new Date(Date.now() - windowMinutes * 60 * 1000)
    let events: any[] = []
    try {
      events =
        (await this.listTrendingEvents(
          { created_at: { $gte: since } },
          { take: WINDOW_FALLBACK_TAKE, order: { created_at: "DESC" } }
        )) || []
    } catch {
      events =
        (await this.listTrendingEvents(
          {},
          { take: WINDOW_FALLBACK_TAKE, order: { created_at: "DESC" } }
        )) || []
      events = events.filter((e) => new Date(e.created_at) >= since)
    }
    if (city) {
      const norm = city.trim().toLowerCase()
      const cityEvents = events.filter(
        (e) => (e.city || "").trim().toLowerCase() === norm
      )
      // only narrow by city when there's meaningful local signal â€”
      // otherwise the city's feed would look dead
      if (cityEvents.length >= 5) events = cityEvents
    }

    const terms = new Map<string, number>()
    const products = new Map<string, number>()
    const categories = new Map<string, number>()

    for (const e of events) {
      if (e.type === "search") {
        bump(terms, e.term)
      } else if (e.type === "view") {
        bump(products, e.product_id)
        for (const c of String(e.category_ids || "").split(",")) {
          bump(categories, c.trim())
        }
      }
    }

    return {
      window_minutes: windowMinutes,
      terms: top(terms, 20),
      product_ids: top(products, 20),
      category_ids: top(categories, 20),
    }
  }
}
