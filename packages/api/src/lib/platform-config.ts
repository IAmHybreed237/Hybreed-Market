// @ts-nocheck
import { SITE_FLAGS_MODULE } from "../modules/site-flags/service"

/**
 * Tunable platform knobs, editable from the admin "Platform settings"
 * page. Values are stored in site-flag payloads so no migration is
 * needed; anything absent falls back to the defaults below.
 *
 * Flag keys: "points", "loyalty", "price_guard".
 */

export const DEFAULT_CONFIG = {
  points: {
    earn_per_100: 1, // HB points awarded per 100 XAF spent
    wallet_multiplier: 2, // multiplier when the order is paid with Hybreed Wallet
    redeem_rate: 1, // XAF credited per point on redemption
    redeem_min: 100, // minimum points per redemption
    first_topup_bonus: 1000, // one-time bonus on first approved top-up
  },
  loyalty: {
    streak_days: [5, 8, 10, 15, 20, 25, 50],
    task_xp: {
      "1": 50,
      "2": 40,
      "3": 25,
      "4": 25,
      "5": 15,
      "6": 15,
      "7": 10,
      "8": 30,
      "9": 20,
      "10": 10,
    } as Record<string, number>,
  },
  price_guard: {
    min_discount: 1.05, // old price must be at least 5% above the price
    free_ratio: 2, // up to this ratio saves freely
    max_ratio: 5, // beyond this the old price is rejected outright
    max_sale_days: 7, // longest limited-time sale window
    max_sales_per_quarter: 3, // big sales allowed per product per 90 days
    manual_ttl_days: 30, // typed old price expires after this
    auto_ttl_days: 14, // auto strike-through after a real drop
    drop_alert_ratio: 1.05, // drop size that triggers alerts + auto anchor
    real_price_min_days: 3, // days a price must hold to count as "real"
  },
} as const

export type PlatformConfig = {
  points: {
    earn_per_100: number
    wallet_multiplier: number
    redeem_rate: number
    redeem_min: number
    first_topup_bonus: number
  }
  loyalty: {
    streak_days: number[]
    task_xp: Record<string, number>
  }
  price_guard: {
    min_discount: number
    free_ratio: number
    max_ratio: number
    max_sale_days: number
    max_sales_per_quarter: number
    manual_ttl_days: number
    auto_ttl_days: number
    drop_alert_ratio: number
    real_price_min_days: number
  }
}

const num = (v: unknown, fallback: number): number => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? n : fallback
}

const numList = (v: unknown, fallback: number[]): number[] => {
  if (!Array.isArray(v)) return fallback
  const out = v.map(Number).filter((n) => Number.isFinite(n) && n > 0)
  return out.length ? out : fallback
}

/**
 * Reads the config flags and merges their payloads over the defaults.
 * Fails soft: a broken or absent flag means "use defaults", never an
 * error on a buyer/seller path.
 */
export async function loadPlatformConfig(scope: {
  resolve: (key: string) => unknown
}): Promise<PlatformConfig> {
  const cfg = JSON.parse(JSON.stringify(DEFAULT_CONFIG)) as PlatformConfig
  try {
    const flags: any = scope.resolve(SITE_FLAGS_MODULE)
    const rows = await flags.listSiteFlags({}, { take: 100 })
    const byKey = new Map<string, Record<string, unknown>>()
    for (const r of rows ?? []) {
      if (
        ["points", "loyalty", "price_guard"].includes(r?.key) &&
        r?.payload &&
        typeof r.payload === "object"
      ) {
        byKey.set(r.key, r.payload as Record<string, unknown>)
      }
    }

    const p = byKey.get("points")
    if (p) {
      cfg.points.earn_per_100 = num(p.earn_per_100, cfg.points.earn_per_100)
      cfg.points.wallet_multiplier = num(
        p.wallet_multiplier,
        cfg.points.wallet_multiplier
      )
      cfg.points.redeem_rate = num(p.redeem_rate, cfg.points.redeem_rate)
      cfg.points.redeem_min = num(p.redeem_min, cfg.points.redeem_min)
      cfg.points.first_topup_bonus = num(
        p.first_topup_bonus,
        cfg.points.first_topup_bonus
      )
    }

    const l = byKey.get("loyalty")
    if (l) {
      cfg.loyalty.streak_days = numList(
        l.streak_days,
        cfg.loyalty.streak_days
      )
      if (l.task_xp && typeof l.task_xp === "object") {
        const merged: Record<string, number> = { ...cfg.loyalty.task_xp }
        for (const [k, v] of Object.entries(
          l.task_xp as Record<string, unknown>
        )) {
          const n = Number(v)
          if (Number.isFinite(n) && n >= 0) merged[k] = n
        }
        cfg.loyalty.task_xp = merged
      }
    }

    const g = byKey.get("price_guard")
    if (g) {
      cfg.price_guard.min_discount = num(
        g.min_discount,
        cfg.price_guard.min_discount
      )
      cfg.price_guard.free_ratio = num(g.free_ratio, cfg.price_guard.free_ratio)
      cfg.price_guard.max_ratio = num(g.max_ratio, cfg.price_guard.max_ratio)
      cfg.price_guard.max_sale_days = num(
        g.max_sale_days,
        cfg.price_guard.max_sale_days
      )
      cfg.price_guard.max_sales_per_quarter = num(
        g.max_sales_per_quarter,
        cfg.price_guard.max_sales_per_quarter
      )
      cfg.price_guard.manual_ttl_days = num(
        g.manual_ttl_days,
        cfg.price_guard.manual_ttl_days
      )
      cfg.price_guard.auto_ttl_days = num(
        g.auto_ttl_days,
        cfg.price_guard.auto_ttl_days
      )
      cfg.price_guard.drop_alert_ratio = num(
        g.drop_alert_ratio,
        cfg.price_guard.drop_alert_ratio
      )
      cfg.price_guard.real_price_min_days = num(
        g.real_price_min_days,
        cfg.price_guard.real_price_min_days
      )
    }
  } catch {
    // site-flags unavailable — defaults stand
  }
  return cfg
}
