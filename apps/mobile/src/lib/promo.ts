import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  getProductPrice,
  listSecondhandProducts,
  type Product,
} from "./data";
import { demoSecondhand } from "./demo";
import { getSearches } from "./behavior";
import { track } from "./analytics";

/**
 * Shared helpers behind the SellPromoCard placements. Each surface fetches
 * the digest once, then decides between a buyer card ("cheaper used —
 * N from XAF X") and a seller card ("sell yours").
 */

export type SecondhandDigest = {
  items: Product[];
  count: number;
  minPrice: number | null;
  /** representative price — honest "typical" figure, unlike the floor */
  medianPrice: number | null;
  top: Product | null;
};

// dev builds fall back to fixture listings, same as the secondhand page —
// keeps the buyer-mode card exercisable until real stock exists
export const getSecondhandDigest = async (
  regionId: string,
): Promise<SecondhandDigest> => {
  const items = await listSecondhandProducts(regionId).catch(() => []);
  const pool = items.length > 0 ? items : __DEV__ ? demoSecondhand : [];
  const prices = pool
    .map(p => getProductPrice(p)?.amount ?? null)
    .filter((n): n is number => n != null)
    .sort((a, b) => a - b);
  return {
    items: pool,
    count: pool.length,
    minPrice: prices.length ? prices[0] : null,
    medianPrice: prices.length
      ? prices[Math.floor(prices.length / 2)]
      : null,
    top: pool[0] ?? null,
  };
};

// ---- promo policy -------------------------------------------------------
// The card is a billboard, not a listing: it must earn its slot. Rules:
//  - buyer mode requires real stock (SECONDHAND_MIN_STOCK) and is capped
//    to once per BUYER_GAP_MS unless the user shows secondhand intent
//  - when stock is thin/empty, seller recruitment is how inventory grows,
//    so it shows on a looser SELLER_GAP_MS cadence — the card is never
//    fully gone while supply is needed
//  - off-days return null so product tiles fill the slot instead

export const SECONDHAND_MIN_STOCK = 1;
const BUYER_GAP_MS = 72 * 3600_000; // 3 days between buyer-mode shows
const SELLER_GAP_MS = 24 * 3600_000; // daily seller recruitment
const FREQ_KEY = "hb_sh_promo_freq";
const TAPS_KEY = "hb_sh_taps";

export type PromoMode = "buyer" | "seller";
export type HomePromo = { mode: PromoMode; digest: SecondhandDigest } | null;

type Freq = { buyer: number; seller: number };

const readFreq = async (): Promise<Freq> => {
  try {
    const raw = await AsyncStorage.getItem(FREQ_KEY);
    return raw ? { buyer: 0, seller: 0, ...JSON.parse(raw) } : { buyer: 0, seller: 0 };
  } catch {
    return { buyer: 0, seller: 0 };
  }
};

const bumpFreq = async (mode: PromoMode) => {
  try {
    const f = await readFreq();
    f[mode] = Date.now();
    await AsyncStorage.setItem(FREQ_KEY, JSON.stringify(f));
  } catch {}
};

const SH_INTEREST = /second|used|pre.?loved|thrift|deals?/i;

/** True when the user's own behavior says they're into secondhand. */
export const hasSecondhandInterest = async (): Promise<boolean> => {
  try {
    const [searches, tapsRaw] = await Promise.all([
      getSearches(20).catch(() => [] as string[]),
      AsyncStorage.getItem(TAPS_KEY),
    ]);
    const taps = parseInt(tapsRaw ?? "0", 10) || 0;
    return taps > 0 || searches.some(s => SH_INTEREST.test(s));
  } catch {
    return false;
  }
};

/** Record a promo tap — feeds hasSecondhandInterest for future sessions. */
export const markSecondhandTap = async () => {
  try {
    const n =
      (parseInt((await AsyncStorage.getItem(TAPS_KEY)) ?? "0", 10) || 0) + 1;
    await AsyncStorage.setItem(TAPS_KEY, String(n));
  } catch {}
};

/** Fire-and-forget promo analytics — term encodes surface/mode/action. */
export const trackPromo = (
  surface: "home" | "pdp" | "search",
  mode: PromoMode,
  action: "impression" | "tap",
) => {
  try {
    track({ type: "promo", term: `sh_${surface}_${mode}_${action}` });
  } catch {}
};

// decisions are memoized briefly so pull-to-refresh / feed reloads don't
// re-roll the card (or make it flicker off) mid-session
let lastDecision: { at: number; promo: HomePromo } | null = null;
const DECISION_TTL_MS = 10 * 60_000;

/**
 * Home-feed decision: which mode (if any) the promo slot shows this load.
 * Call once per feed load; it records the impression timestamp itself so
 * frequency caps reflect actual display, not render attempts.
 */
export const resolveHomePromo = async (
  digest: SecondhandDigest,
): Promise<HomePromo> => {
  if (lastDecision && Date.now() - lastDecision.at < DECISION_TTL_MS) {
    return lastDecision.promo;
  }
  try {
    const stock = digest.count;
    const now = Date.now();
    const freq = await readFreq();

    if (stock >= SECONDHAND_MIN_STOCK) {
      const due = !freq.buyer || now - freq.buyer > BUYER_GAP_MS;
      // interested users bypass the cap — the card is relevant to them
      if ((await hasSecondhandInterest()) || due) {
        await bumpFreq("buyer");
        trackPromo("home", "buyer", "impression");
        lastDecision = { at: now, promo: { mode: "buyer", digest } };
        return lastDecision.promo;
      }
      lastDecision = { at: now, promo: null };
      return null;
    }

    // thin inventory: keep recruiting supply, but not every session
    if (!freq.seller || now - freq.seller > SELLER_GAP_MS) {
      await bumpFreq("seller");
      trackPromo("home", "seller", "impression");
      lastDecision = { at: now, promo: { mode: "seller", digest } };
      return lastDecision.promo;
    }
    lastDecision = { at: now, promo: null };
    return null;
  } catch {
    // policy failure must never hide products — fail open to no promo
    return null;
  }
};

// client-side match — the same haystack the secondhand page searches over,
// plus category ids for context-driven placements
export const matchSecondhand = (
  items: Product[],
  {
    query,
    categoryIds,
    brand,
  }: { query?: string; categoryIds?: string[]; brand?: string },
): Product[] => {
  const q = (query ?? "").trim().toLowerCase();
  const cats = new Set((categoryIds ?? []).filter(Boolean));
  const b = (brand ?? "").trim().toLowerCase();
  return items.filter(p => {
    if (cats.size > 0) {
      if ((p.categories ?? []).some(c => cats.has(c.id))) return true;
    }
    if (q) {
      const hay = `${p.title} ${p.subtitle ?? ""} ${p.seller?.name ?? ""} ${
        p.metadata?.brand ?? ""
      }`.toLowerCase();
      // every whitespace-separated term must appear somewhere —
      // keeps "iphone 12" from matching unrelated phones
      const terms = q.split(/\s+/).filter(Boolean);
      if (terms.length > 0 && terms.every(t => hay.includes(t))) return true;
    }
    if (b && String(p.metadata?.brand ?? "").trim().toLowerCase() === b) {
      return true;
    }
    return false;
  });
};
