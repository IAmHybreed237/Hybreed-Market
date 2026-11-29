/**
 * "Nice deal" badge computation — the Hybreed adaptation of Wildberries'
 * price index (Хорошая цена).
 *
 * WB compares identical items across external marketplaces; we have no
 * external price data, so comparability is internal:
 *
 *   comparables(p) = in-stock products in the SAME condition class that
 *     either share one of p's assigned categories, or form an attribute
 *     twin (same product_type AND same platform/brand)
 *
 * Badge rule — BOTH must hold:
 *   index = price / cohort_min     ≤ 1.05   (at/near the cheapest)
 *   price ≤ cohort_median × 0.85            (meaningfully below typical)
 *
 * The double gate stops two failure modes: being cheapest in an
 * overpriced market isn't a deal, and one junk cheap listing can't
 * anchor the minimum by itself.
 *
 * Hysteresis: once earned, the badge sticks for 7 days unless the price
 * index blows past 1.15 or the item goes out of stock — daily-recalc
 * flicker would make the badge look broken to buyers.
 *
 * Pure functions, no Medusa imports: the aggregation job feeds catalog
 * docs and stored state; everything is cheap arithmetic.
 */

import {
  normText,
  tokenize,
  canonTokens,
  platformToken,
} from "./product-similarity"

export type DealProductDoc = {
  id: string;
  /** buyer-facing minimum variant price in the store currency */
  price: number | null;
  in_stock: boolean;
  metadata?: Record<string, unknown> | null;
  category_ids?: string[];
};

export type DealPrevState = {
  badge: boolean;
  badge_since: Date | null;
};

export type DealVerdict = {
  product_id: string;
  badge: boolean;
  price_index: number | null;
  badge_since: Date | null;
};

const MIN_COHORT = 3;
const INDEX_QUALIFY = 1.05;
const MEDIAN_FACTOR = 0.85;
const INDEX_GRACE = 1.15;
const GRACE_MS = 7 * 24 * 60 * 60 * 1000;

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

type Features = {
  id: string;
  price: number;
  cats: Set<string>;
  typeToks: Set<string>;
  brandToks: Set<string>;
  platform: string | null;
  condition: string | null;
};

const featuresOf = (p: DealProductDoc): Features | null => {
  if (!p.id || p.price == null || !(p.price > 0) || !p.in_stock) return null;
  const md = (p.metadata ?? {}) as Record<string, unknown>;
  const typeToks = new Set(
    canonTokens(tokenize(String(md.product_type ?? ""))),
  );
  const brandToks = new Set(canonTokens(tokenize(String(md.brand ?? ""))));
  const platform =
    platformToken(md.platform) ?? platformToken(md.compatibility);
  const condRaw = normText(md.condition);
  return {
    id: p.id,
    price: p.price,
    cats: new Set(p.category_ids ?? []),
    typeToks,
    brandToks,
    platform,
    condition: condRaw || null,
  };
};

const intersects = (a: Set<string>, b: Set<string>): boolean => {
  for (const t of a) if (b.has(t)) return true;
  return false;
};

/** attribute twin: same kind of item AND same ecosystem or maker */
const isTwin = (a: Features, b: Features): boolean => {
  if (!a.typeToks.size || !intersects(a.typeToks, b.typeToks)) return false;
  if (a.platform && b.platform && a.platform === b.platform) return true;
  return a.brandToks.size > 0 && intersects(a.brandToks, b.brandToks);
};

/**
 * Compute badge verdicts for the whole catalog.
 * `prev` — stored badge state for hysteresis, keyed by product id.
 * Returns one verdict per INPUT product (even "no verdict" states, so
 * stale rows get overwritten).
 */
export const computeDealVerdicts = (
  products: DealProductDoc[],
  prev: Map<string, DealPrevState>,
  now: Date = new Date(),
): Map<string, DealVerdict> => {
  const feats = new Map<string, Features>();
  for (const p of products) {
    const f = featuresOf(p);
    if (f) feats.set(p.id, f);
  }

  const out = new Map<string, DealVerdict>();

  for (const p of products) {
    const fp = feats.get(p.id);
    const before = prev.get(p.id);

    // no price or out of stock — badge impossible, verdict cleared
    if (!fp) {
      out.set(p.id, {
        product_id: p.id,
        badge: false,
        price_index: null,
        badge_since: null,
      });
      continue;
    }

    // gather comparables
    const cohortPrices: number[] = [];
    for (const q of feats.values()) {
      if (q.id === fp.id) continue;
      // condition class must match — a used item is never "cheap" next
      // to new retail, it lives in its own comparison class
      if (q.condition !== fp.condition) continue;
      if (intersects(fp.cats, q.cats) || isTwin(fp, q)) {
        cohortPrices.push(q.price);
      }
    }

    let index: number | null = null;
    let qualifies = false;
    if (cohortPrices.length >= MIN_COHORT) {
      const min = Math.min(...cohortPrices);
      const med = median(cohortPrices);
      index = fp.price / min;
      qualifies = index <= INDEX_QUALIFY && fp.price <= med * MEDIAN_FACTOR;
    }

    let badge = false;
    let since: Date | null = null;
    if (qualifies) {
      badge = true;
      since = now; // continuous qualification keeps refreshing the clock
    } else if (
      before?.badge &&
      before.badge_since &&
      now.getTime() - new Date(before.badge_since).getTime() < GRACE_MS &&
      index != null &&
      index <= INDEX_GRACE
    ) {
      // grace: hold the badge through small fluctuations, but not
      // through a real price hike or a vanished comparison
      badge = true;
      since = new Date(before.badge_since);
    }

    out.set(p.id, {
      product_id: p.id,
      badge,
      price_index: index,
      badge_since: since,
    });
  }

  return out;
};
