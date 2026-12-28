export const DAY = 24 * 60 * 60 * 1000

export const MIN_DISCOUNT = 1.05
export const FREE_RATIO = 2
export const MAX_RATIO = 5
export const MAX_SALE_DAYS = 7
export const MAX_SALES_PER_QUARTER = 3
export const MANUAL_TTL_DAYS = 30
export const AUTO_TTL_DAYS = 14
export const REAL_PRICE_MIN_DAYS = 3

export type PriceMeta = {
  compare_at_price?: number
  compare_at_until?: number
  sale_ends_at?: number
  auto_compare_at_price?: number
  auto_compare_at_until?: number
  price_history?: { p: number; t: number }[]
  sale_windows?: number[]
}

export type GuardError = {
  status: number
  code:
    | "price_invalid"
    | "confirm_required"
    | "old_price_too_high"
    | "old_price_needs_sale"
    | "sale_quota"
  message: string
}

export const manualCompare = (m: PriceMeta | null | undefined, now: number) => {
  const c = Number(m?.compare_at_price ?? 0)
  if (!(c > 0)) return 0
  const until = Number(m?.compare_at_until ?? 0)
  return until && until <= now ? 0 : c
}

export const autoCompare = (m: PriceMeta | null | undefined, now: number) =>
  Number(m?.auto_compare_at_until ?? 0) > now
    ? Number(m?.auto_compare_at_price ?? 0)
    : 0

export const activeSaleEnd = (m: PriceMeta | null | undefined, now: number) => {
  const e = Number(m?.sale_ends_at ?? 0)
  return e > now && manualCompare(m, now) > 0 ? e : 0
}

/** Highest price that was genuinely live (>= minDays) inside the window. */
export const realHigh = (
  history: { p: number; t: number }[] | undefined,
  now: number,
  windowDays: number,
  minDays = REAL_PRICE_MIN_DAYS
) => {
  const h = history ?? []
  const from = now - windowDays * DAY
  let high = 0
  for (let i = 0; i < h.length; i++) {
    const end = h[i + 1]?.t ?? now
    if (end < from) continue
    if (end - h[i].t >= minDays * DAY) high = Math.max(high, h[i].p)
  }
  return high
}

export const withHistory = (
  m: PriceMeta,
  oldPrice: number | undefined,
  newPrice: number,
  seedAt: number,
  now: number
) => {
  const h = [...(m.price_history ?? [])]
  if (!h.length && oldPrice != null) h.push({ p: oldPrice, t: seedAt })
  if (h[h.length - 1]?.p !== newPrice) h.push({ p: newPrice, t: now })
  return h.slice(-30)
}

export const bigChange = (oldPrice: number | undefined, newPrice: number) =>
  oldPrice != null && (newPrice < oldPrice * 0.5 || newPrice > oldPrice * 2)

/**
 * Decide what a typed old price is allowed to become.
 * - tiny gap  -> ignored (cleared)
 * - up to 2x, or backed by real 90-day history -> allowed (30 day expiry)
 * - up to 5x with a limited-time sale window -> allowed (expires with sale)
 * - otherwise rejected with a code the app turns into guidance
 */
/** Optional overrides from the admin platform settings. */
export type GuardCfg = {
  minDiscount?: number
  freeRatio?: number
  maxRatio?: number
  maxSaleDays?: number
  maxSalesPerQuarter?: number
  manualTtlDays?: number
  realPriceMinDays?: number
}

export const checkCompare = (
  price: number,
  compare: number,
  meta: PriceMeta,
  saleDays: number | undefined,
  now: number,
  cfg?: GuardCfg
):
  | { ok: true; compare: number | null; until: number | null; saleEnds: number | null; newSale: boolean }
  | { ok: false; error: GuardError } => {
  const minDiscount = cfg?.minDiscount ?? MIN_DISCOUNT
  const freeRatio = cfg?.freeRatio ?? FREE_RATIO
  const maxRatio = cfg?.maxRatio ?? MAX_RATIO
  const maxSaleDays = cfg?.maxSaleDays ?? MAX_SALE_DAYS
  const maxSalesPerQuarter = cfg?.maxSalesPerQuarter ?? MAX_SALES_PER_QUARTER
  const manualTtlDays = cfg?.manualTtlDays ?? MANUAL_TTL_DAYS

  if (!(compare >= price * minDiscount)) {
    return { ok: true, compare: null, until: null, saleEnds: null, newSale: false }
  }
  const high = realHigh(meta.price_history, now, 90, cfg?.realPriceMinDays)
  if (compare <= price * freeRatio || compare <= high) {
    return {
      ok: true,
      compare,
      until: now + manualTtlDays * DAY,
      saleEnds: null,
      newSale: false,
    }
  }
  if (compare > price * maxRatio) {
    return {
      ok: false,
      error: {
        status: 400,
        code: "old_price_too_high",
        message: "Old price is too high — buyers won't trust it.",
      },
    }
  }
  const live = activeSaleEnd(meta, now)
  if (live && Number(meta.compare_at_price) === compare) {
    return { ok: true, compare, until: live, saleEnds: live, newSale: false }
  }
  const days = Math.round(Number(saleDays ?? 0))
  if (!(days >= 1)) {
    return {
      ok: false,
      error: {
        status: 400,
        code: "old_price_needs_sale",
        message: "A discount this big needs a limited-time sale with an end date.",
      },
    }
  }
  const recent = (meta.sale_windows ?? []).filter((t) => t > now - 90 * DAY)
  if (recent.length >= maxSalesPerQuarter) {
    return {
      ok: false,
      error: {
        status: 400,
        code: "sale_quota",
        message: "This product already had 3 big sales in the last 3 months.",
      },
    }
  }
  const end = now + Math.min(days, maxSaleDays) * DAY
  return { ok: true, compare, until: end, saleEnds: end, newSale: true }
}
