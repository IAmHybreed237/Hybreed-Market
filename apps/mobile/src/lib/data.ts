import AsyncStorage from "@react-native-async-storage/async-storage";
import { apiFetch, setAuthToken, API_URL, ApiError } from "./api";
import { languageTag } from "./i18n";
import { demoCategories, demoMode, demoOffers, demoProducts, demoRegion, demoSecondhand } from "./demo";

// ---- Types (subset of @medusajs/types store shapes) ----

export type Region = {
  id: string;
  name: string;
  currency_code: string;
  countries?: { iso_2?: string }[];
};

export type ProductImage = { url: string };

export type ProductVariant = {
  id: string;
  title?: string;
  offer_id?: string;
  calculated_price?: {
    calculated_amount: number;
    original_amount?: number;
    currency_code: string;
  } | null;
  prices?: {
    amount: number;
    currency_code: string;
    min_quantity?: number | null;
    max_quantity?: number | null;
  }[];
  inventory_quantity?: number;
  metadata?: {
    compare_at_price?: number;
    compare_at_until?: number;
    sale_ends_at?: number;
    auto_compare_at_price?: number;
    auto_compare_at_until?: number;
  } | null;
  options?: {
    option_id?: string;
    option?: { id?: string; title?: string };
    value: string;
  }[];
};

export type Product = {
  id: string;
  title: string;
  handle: string;
  subtitle?: string | null;
  description?: string | null;
  thumbnail?: string | null;
  images?: ProductImage[];
  categories?: { id: string; name: string; handle: string }[];
  variants?: ProductVariant[];
  seller?: {
    id: string;
    name: string;
    handle?: string;
    is_premium?: boolean;
    logo?: string | null;
  };
  best_price?: boolean;
  created_at?: string;
  attribute_values?: {
    value?: string | null;
    attribute?: { handle?: string; name?: string } | null;
  }[];
  metadata?: {
    sale?: boolean;
    badge?: string;
    brand?: string;
    rating?: number;
    reviews?: string | number;
    condition?: string;
    secondhand?: boolean;
    pay_in_parts?: { enabled?: boolean };
    delivery_days?: number;
  } | null;
};

export type Offer = {
  id: string;
  product_id?: string;
  variant_id?: string;
  seller_id?: string;
  calculated_price?: {
    calculated_amount: number;
    original_amount?: number;
    currency_code: string;
  } | null;
  inventory_quantity?: number;
  seller?: {
    id: string;
    name: string;
    handle?: string;
    logo?: string | null;
    is_premium?: boolean;
  };
  created_at?: string;
  product_variant?: {
    id: string;
    metadata?: {
      compare_at_price?: number;
      compare_at_until?: number;
      sale_ends_at?: number;
      auto_compare_at_price?: number;
      auto_compare_at_until?: number;
    } | null;
  };
  product?: {
    id: string;
    title: string;
    handle: string;
    thumbnail?: string;
    categories?: { id: string; name: string; handle?: string }[];
  };
};

/** Auto strikethrough from a real 5%+ price drop — set server-side,
 *  expires ~14 days later. Seller's own compare-at still dominates. */
const autoCompareAt = (
  meta?: {
    auto_compare_at_price?: number;
    auto_compare_at_until?: number;
  } | null,
): number =>
  Number(meta?.auto_compare_at_until ?? 0) > Date.now()
    ? Number(meta?.auto_compare_at_price ?? 0)
    : 0;

/** Seller-typed compare-at — valid until its server-set expiry (30 days
 *  after it was typed, or the sale end date). Old rows without an expiry
 *  stay valid. */
const manualCompareAt = (
  meta?: {
    compare_at_price?: number;
    compare_at_until?: number;
  } | null,
): number => {
  const c = Number(meta?.compare_at_price ?? 0);
  if (!(c > 0)) return 0;
  const until = Number(meta?.compare_at_until ?? 0);
  return until && until <= Date.now() ? 0 : c;
};

/** The "was" price for strikethrough display — seller-set compare-at wins
 *  over the price-list original since it's the deliberate anchor. */
export const offerCompareAt = (o: Offer): number | null => {
  const meta = manualCompareAt(o.product_variant?.metadata);
  const orig = o.calculated_price?.original_amount ?? 0;
  const amount = o.calculated_price?.calculated_amount ?? Infinity;
  const candidate =
    meta > 0
      ? Math.max(meta, orig)
      : Math.max(autoCompareAt(o.product_variant?.metadata), orig);
  return candidate > amount && Number.isFinite(amount) ? candidate : null;
};

// ---- Buybox (port of storefront lib/helpers/buybox.ts) ----

export const isPurchasableOffer = (o: Offer): boolean =>
  (o.inventory_quantity ?? 0) > 0 &&
  o.calculated_price?.calculated_amount != null;

const offerAmount = (o: Offer): number =>
  o.calculated_price?.calculated_amount ?? Infinity;

/** Buybox order: purchasable first, then lowest price, premium seller, oldest. */
export const compareOffers = (a: Offer, b: Offer): number => {
  const ap = isPurchasableOffer(a);
  const bp = isPurchasableOffer(b);
  if (ap !== bp) return ap ? -1 : 1;
  const diff = offerAmount(a) - offerAmount(b);
  if (diff !== 0) return diff;
  const aPrem = a.seller?.is_premium ? 1 : 0;
  const bPrem = b.seller?.is_premium ? 1 : 0;
  if (aPrem !== bPrem) return bPrem - aPrem;
  return (
    new Date(a.created_at ?? 0).getTime() - new Date(b.created_at ?? 0).getTime()
  );
};

export const rankOffers = (offers: Offer[]): Offer[] =>
  [...offers].sort(compareOffers);

/** First purchasable offer in buybox order, else the top-ranked offer. */
export const getBuyboxWinner = (offers: Offer[]): Offer | undefined => {
  const ranked = rankOffers(offers);
  return ranked.find(isPurchasableOffer) ?? ranked[0];
};

export type CartItem = {
  id: string;
  title?: string;
  product_title?: string;
  product_id?: string;
  thumbnail?: string;
  quantity: number;
  unit_price?: number;
  compare_at_unit_price?: number | null;
  subtotal?: number;
  total?: number;
  variant?: { title?: string };
  product?: {
    id?: string;
    handle?: string;
    metadata?: {
      sale?: boolean;
      badge?: string;
      pay_in_parts?: {
        enabled?: boolean;
        parts?: number;
        interval_days?: number;
      };
    } | null;
  };
  offer?: {
    product_id?: string;
    seller_id?: string;
    seller?: { id?: string; name?: string } | null;
    calculated_price?: {
      calculated_amount?: number;
      original_amount?: number;
    } | null;
  };
  metadata?: { offer_id?: string };
};

export type CartAddress = {
  id?: string;
  first_name?: string | null;
  last_name?: string | null;
  address_1?: string | null;
  address_2?: string | null;
  city?: string | null;
  province?: string | null;
  postal_code?: string | null;
  country_code?: string | null;
  phone?: string | null;
};

export type CartShippingMethod = {
  id: string;
  name?: string;
  amount?: number;
  price_type?: string;
  shipping_option_id?: string;
};

export type PaymentSession = {
  id: string;
  provider_id?: string;
  status?: string;
  data?: Record<string, unknown> | null;
};

export type CartPromotion = {
  id: string;
  code?: string;
};

export type Cart = {
  id: string;
  region_id?: string;
  currency_code?: string;
  customer_id?: string | null;
  email?: string | null;
  items?: CartItem[];
  total?: number;
  subtotal?: number;
  item_subtotal?: number;
  shipping_total?: number;
  discount_total?: number;
  tax_total?: number;
  shipping_address?: CartAddress | null;
  billing_address?: CartAddress | null;
  shipping_methods?: CartShippingMethod[];
  payment_collection?: {
    id: string;
    payment_sessions?: PaymentSession[];
  } | null;
  promotions?: CartPromotion[];
  region?: { id?: string; currency_code?: string } | null;
};

export type Category = {
  id: string;
  name: string;
  handle: string;
  description?: string | null;
  rank?: number;
  parent_category_id?: string | null;
};

/** Ids of a category plus all of its descendants (web: collectCategorySubtreeIds). */
export const categorySubtreeIds = (
  categories: Category[],
  rootId: string,
): string[] => {
  const ids = [rootId];
  let grew = true;
  while (grew) {
    grew = false;
    for (const c of categories) {
      if (
        c.parent_category_id &&
        ids.includes(c.parent_category_id) &&
        !ids.includes(c.id)
      ) {
        ids.push(c.id);
        grew = true;
      }
    }
  }
  return ids;
};

/**
 * Field sets by consumer — /store/products returns `sellers` (isList link),
 * never `seller`, so listProducts normalizes sellers[0] into `seller`.
 *
 * CARD: grids, shelves, carts — what MobileProductCard renders.
 * SEARCH: card fields + attribute_values (search filters + refine chips).
 * DETAIL: PDP — options, attributes, everything.
 */
const PRODUCT_CARD_FIELDS =
  "title,handle,thumbnail,status,images.url,*categories," +
  "*variants.calculated_price,+variants.inventory_quantity,*variants.options,+variants.metadata," +
  "+sellers.id,+sellers.name,+sellers.handle,+sellers.is_premium,+sellers.logo";

const PRODUCT_SEARCH_FIELDS =
  `${PRODUCT_CARD_FIELDS},*attribute_values.attribute`;

const PRODUCT_DETAIL_FIELDS =
  "*variants.calculated_price,+variants.inventory_quantity,*variants.prices,*variants.options,+variants.metadata,*attribute_values,*attribute_values.attribute,*categories" +
  ",+sellers.id,+sellers.name,+sellers.handle,+sellers.is_premium,+sellers.logo,+sellers.banner";

const OFFER_FIELDS =
  "+seller.logo,+seller.banner,+seller.is_premium,+seller.name,+seller.handle," +
  "+calculated_price,+inventory_quantity,+prices,+created_at," +
  "+product.id,+product.title,+product.handle,+product.thumbnail," +
  "+product_variant.metadata";

/**
 * Resolve a shared static asset (hero banners, category art, product media).
 * All such assets live on the API's static file layer — never the storefront
 * web server, which doesn't need to run for the app to render images.
 */
const staticAsset = (path: string) => {
  if (path.startsWith("http")) return path;
  if (path.startsWith("/static/")) return `${API_URL}${path}`;
  return `${API_URL}/static${path}`;
};

export type MediaSize = "thumb" | "card" | "full";

/**
 * Pick the server-generated WebP variant of a product/media image.
 * The API stores `<name>.webp` plus `<name>-card.webp` / `<name>-thumb.webp`
 * siblings for every optimized image — pass "thumb" for list/chip usage,
 * "card" for grids and galleries, "full" for the zoom viewer.
 * Non-mappable URLs (remote hosts, mp4s, svg) return untouched.
 */
export const mediaAsset = (
  path: string | null | undefined,
  size: MediaSize = "card",
): string | undefined => {
  if (!path) return undefined;
  const url = staticAsset(path);
  // Variants only exist for API-hosted assets — leave remote/CDN URLs alone.
  if (!API_URL || !url.startsWith(API_URL)) return url;
  const m = /\.(webp|png|jpe?g)(\?.*)?$/i.exec(url);
  if (!m) return url;
  if (size === "full") {
    return url
      .replace(/-(card|thumb)\.webp(\?.*)?$/i, ".webp$2")
      .replace(/\.(png|jpe?g)$/i, ".webp");
  }
  const base = url.replace(/-(card|thumb)\.webp(\?.*)?$/i, ".webp$2");
  return base.replace(
    /\.(webp|png|jpe?g)(\?.*)?$/i,
    `-${size}.webp${m[2] ?? ""}`,
  );
};

// ---- Region ----

const REGION_KEY = "hb_region_v1";
let regionCache: Region | null = null;

const fetchRegion = async (countryCode: string): Promise<Region | null> => {
  const { regions } = await apiFetch<{ regions: Region[] }>("/store/regions");
  const match =
    regions.find(r =>
      r.countries?.some(
        c => c.iso_2?.toLowerCase() === countryCode.toLowerCase(),
      ),
    ) ?? regions[0];
  return match ?? null;
};

export const getRegion = async (
  countryCode = process.env.EXPO_PUBLIC_DEFAULT_COUNTRY ?? "cm",
): Promise<Region | null> => {
  if (demoMode) return demoRegion;
  if (regionCache) return regionCache;

  // stale-while-revalidate: a persisted region lets cold starts resolve
  // instantly; the fresh fetch updates it in the background.
  try {
    const raw = await AsyncStorage.getItem(REGION_KEY);
    if (raw) {
      const persisted = JSON.parse(raw) as Region;
      if (persisted?.id) {
        regionCache = persisted;
        fetchRegion(countryCode)
          .then(fresh => {
            if (fresh) {
              regionCache = fresh;
              AsyncStorage.setItem(REGION_KEY, JSON.stringify(fresh)).catch(
                () => {},
              );
            }
          })
          .catch(() => {});
        return regionCache;
      }
    }
  } catch {}

  regionCache = await fetchRegion(countryCode);
  if (regionCache) {
    AsyncStorage.setItem(REGION_KEY, JSON.stringify(regionCache)).catch(
      () => {},
    );
  }
  return regionCache;
};

// ---- Products ----

export const listProducts = async ({
  regionId,
  limit = 20,
  offset = 0,
  query,
  categoryId,
  attributes,
  fields,
}: {
  regionId: string;
  limit?: number;
  offset?: number;
  query?: string;
  categoryId?: string | string[];
  attributes?: Record<string, string[]>;
  fields?: string;
}): Promise<{ products: Product[]; count: number }> => {
  if (demoMode) {
    const ids = Array.isArray(categoryId) ? categoryId : categoryId ? [categoryId] : null;
    const hidden = await getHiddenProductIds();
    const matches = demoProducts.filter(
      product =>
        !hidden.has(product.id) &&
        (!ids || product.categories?.some(category => ids.includes(category.id))) &&
        (!query || product.title.toLowerCase().includes(query.toLowerCase())),
    );
    return { products: matches.slice(offset, offset + limit), count: matches.length };
  }
  const res = await apiFetch<{ products: Product[]; count: number }>(
    "/store/products",
    {
      query: {
        region_id: regionId,
        limit,
        offset,
        q: query || undefined,
        category_id: categoryId || undefined,
        order: "-created_at",
        ...(attributes
          ? Object.fromEntries(
              Object.entries(attributes).map(([k, vals]) => [
                `attributes[${k}][]`,
                vals,
              ]),
            )
          : {}),
        fields: fields ?? PRODUCT_CARD_FIELDS,
      },
    },
  );
  // stock route returns the isList link as `sellers` — normalize to `seller`
  // so consumers (badges, premium marker) don't have to know.
  const withSeller = (res.products ?? []).map(p => ({
    ...p,
    seller: p.seller ?? (p as any).sellers?.[0] ?? undefined,
  }));
  const hidden = await getHiddenProductIds();
  if (hidden.size === 0) return { products: withSeller, count: res.count };
  const products = withSeller.filter(p => !hidden.has(p.id));
  return { products, count: Math.max(0, res.count - (withSeller.length - products.length)) };
};

export type DetectedComponent = {
  label: string;
  x: number;
  y: number;
  score: number;
  box: { x: number; y: number; w: number; h: number };
};

// Dot positions + labels for the "Select area" screen — x/y/box are
// percentages of the uploaded image's dimensions.
export const detectImageComponents = async (
  base64Jpeg: string,
): Promise<DetectedComponent[]> => {
  const res = await apiFetch<{ components: DetectedComponent[] }>(
    "/store/image-search/detect",
    {
      method: "POST",
      body: { image: `data:image/jpeg;base64,${base64Jpeg}` },
    },
  );
  return res.components;
};

// Visual search: backend ranks products by CLIP similarity to the uploaded
// photo; we then hydrate the matches into full cards (prices etc.).
export const searchProductsByImage = async (
  base64Jpeg: string,
): Promise<Product[]> => {
  const [region, hidden] = await Promise.all([
    getRegion(),
    getHiddenProductIds(),
  ]);
  if (!region) return [];
  const { products: matches } = await apiFetch<{
    products: { id: string; score: number }[];
  }>("/store/image-search/query", {
    method: "POST",
    body: { image: `data:image/jpeg;base64,${base64Jpeg}` },
  });
  const ids = matches.map(m => m.id).filter(id => !hidden.has(id));
  if (!ids.length) return [];
  const res = await apiFetch<{ products: Product[] }>("/store/products", {
    query: {
      region_id: region.id,
      id: ids,
      limit: ids.length,
      fields: PRODUCT_CARD_FIELDS,
    },
  });
  const byId = new Map<string, Product>(
    res.products.map(p => [
      p.id,
      { ...p, seller: p.seller ?? (p as any).sellers?.[0] ?? undefined },
    ]),
  );
  return ids.map(id => byId.get(id)).filter((p): p is Product => !!p);
};

// ---- Search (port of storefront /api/search-products + /api/search-suggest) ----

const productPriceOf = (p: Product): number | null => {
  const v = p.variants?.[0];
  return (
    v?.calculated_price?.calculated_amount ??
    v?.prices?.find(
      pr => String(pr.currency_code || "").toLowerCase() === "xaf",
    )?.amount ??
    null
  );
};

const isDiscountedProduct = (p: Product): boolean =>
  (p.variants || []).some(
    v =>
      (v.calculated_price?.original_amount ?? 0) >
      (v.calculated_price?.calculated_amount ?? Infinity),
  );

const minVariantPrice = (p: Product): number =>
  p.variants?.length
    ? Math.min(
        ...p.variants.map(v => v.calculated_price?.calculated_amount ?? 0),
      )
    : Infinity;

/**
 * Price sorts are applied client-side within the fetched page because
 * /store/products can only order by product columns (same as web).
 */
export const searchProducts = async ({
  query,
  regionId,
  categoryId,
  attributes,
  offset = 0,
  limit = 24,
  sortBy,
  sale,
  minPrice,
  maxPrice,
}: {
  query?: string;
  regionId: string;
  categoryId?: string;
  attributes?: Record<string, string[]>;
  offset?: number;
  limit?: number;
  sortBy?: "popular" | "price_asc" | "price_desc" | "rating" | "newest" | "discount";
  sale?: boolean;
  minPrice?: number;
  maxPrice?: number;
}): Promise<{ products: Product[]; count: number }> => {
  if (demoMode) {
    const q = query?.toLowerCase();
    const matches = demoProducts.filter(
      p =>
        (!q || p.title.toLowerCase().includes(q)) &&
        (!categoryId || p.categories?.some(c => c.id === categoryId)),
    );
    return { products: matches.slice(offset, offset + limit), count: matches.length };
  }
  const { products, count } = await listProducts({
    regionId,
    query,
    categoryId,
    attributes,
    limit,
    offset,
    fields: PRODUCT_SEARCH_FIELDS,
  });

  let list = products;
  if (sortBy === "price_asc" || sortBy === "price_desc") {
    const dir = sortBy === "price_asc" ? 1 : -1;
    list = [...list].sort((a, b) => (minVariantPrice(a) - minVariantPrice(b)) * dir);
  }
  if (sale) list = list.filter(isDiscountedProduct);
  if (minPrice || maxPrice) {
    list = list.filter(p => {
      const pr = productPriceOf(p);
      if (pr == null) return false;
      if (minPrice && pr < minPrice) return false;
      if (maxPrice && pr > maxPrice) return false;
      return true;
    });
  }
  if (sortBy === "rating") {
    list = [...list].sort(
      (a, b) => (b.metadata?.rating ?? 0) - (a.metadata?.rating ?? 0),
    );
  } else if (sortBy === "discount") {
    list = [...list].sort(
      (a, b) =>
        (b.variants?.[0]?.calculated_price?.original_amount ?? 0) -
        (a.variants?.[0]?.calculated_price?.original_amount ?? 0),
    );
  }
  return { products: list, count };
};

export type SearchSuggestion = {
  title: string;
  handle: string;
  image: string | null;
  price: number | null;
};

export const searchSuggest = async (
  query: string,
): Promise<SearchSuggestion[]> => {
  const q = query.trim();
  if (q.length < 2) return [];
  if (demoMode) {
    return demoProducts
      .filter(p => p.title.toLowerCase().includes(q.toLowerCase()))
      .slice(0, 8)
      .map(p => ({
        title: p.title,
        handle: p.handle,
        image: getProductImage(p) ?? null,
        price: getProductPrice(p)?.amount ?? null,
      }));
  }
  const region = await getRegion();
  if (!region) return [];
  const res = await apiFetch<{ products: Product[] }>("/store/products", {
    query: {
      q,
      region_id: region.id,
      limit: 8,
      fields:
        "title,handle,thumbnail,images.url,*variants.calculated_price,*variants.prices",
    },
  }).catch(() => ({ products: [] as Product[] }));
  return (res.products ?? []).map(p => ({
    title: p.title,
    handle: p.handle,
    image: p.thumbnail || p.images?.[0]?.url || null,
    price: productPriceOf(p),
  }));
};

export const getProductByHandle = async (
  handle: string,
  regionId: string,
): Promise<Product | null> => {
  if (demoMode)
    return (
      demoProducts.find(product => product.handle === handle) ??
      demoSecondhand.find(product => product.handle === handle) ??
      null
    );
  const { products } = await apiFetch<{ products: Product[] }>(
    "/store/products",
    {
      query: {
        handle,
        region_id: regionId,
        fields: PRODUCT_DETAIL_FIELDS,
      },
    },
  );
  const p = products?.[0];
  return p
    ? { ...p, seller: p.seller ?? (p as any).sellers?.[0] ?? undefined }
    : null;
};

export const getProductById = async (
  id: string,
  regionId: string,
): Promise<Product | null> => {
  if (demoMode)
    return (
      demoProducts.find(product => product.id === id) ??
      demoSecondhand.find(product => product.id === id) ??
      null
    );
  const { products } = await apiFetch<{ products: Product[] }>(
    "/store/products",
    {
      query: {
        id,
        region_id: regionId,
        fields: PRODUCT_DETAIL_FIELDS,
      },
    },
  ).catch(() => ({ products: [] as Product[] }));
  const p = products?.[0];
  return p
    ? { ...p, seller: p.seller ?? (p as any).sellers?.[0] ?? undefined }
    : null;
};

/**
 * Precomputed item-to-item neighbors from /store/similar-items — the
 * hourly job scores the whole catalog on category proximity, normalized
 * attributes, title tokens, image embeddings and co-views, then stores
 * ranked id lists. One tiny request + one hydration = the rail costs
 * almost nothing on slow connections. Returns [] when no list exists
 * yet (new product, job hasn't run) so callers can fall back.
 */
// session-level memo: reopening the same PDP shouldn't refetch neighbors.
// neighbor lists refresh hourly server-side anyway — 10min staleness is
// invisible, and repeat views become zero-network.
const SIMILAR_CACHE = new Map<string, { at: number; products: Product[] }>();
const SIMILAR_TTL_MS = 10 * 60_000;

export const getSimilarItemsById = async (
  productId: string,
  regionId: string,
  limit = 8,
): Promise<Product[]> => {
  const cacheKey = `${productId}:${regionId}:${limit}`;
  const hit = SIMILAR_CACHE.get(cacheKey);
  if (hit && Date.now() - hit.at < SIMILAR_TTL_MS) return hit.products;

  const { ids } = await apiFetch<{ ids: string[] }>(
    "/store/similar-items",
    { query: { product_id: productId, limit } },
  ).catch(() => ({ ids: [] as string[] }));
  if (!ids?.length) return [];
  const products = await listProductsByIds({ ids, regionId });
  if (SIMILAR_CACHE.size > 200) SIMILAR_CACHE.clear();
  SIMILAR_CACHE.set(cacheKey, { at: Date.now(), products });
  return products;
};

/**
 * "Nice deal" badge membership — the hourly job scores price
 * competitiveness against comparable products (same category or
 * attribute twins, same condition class, in stock) with hysteresis so
 * badges don't flicker. The whole list is a few ids, so it's fetched
 * once and cached for the session; empty just means no deals right now.
 */
const DEAL_CACHE: { at: number; ids: Set<string> } = {
  at: 0,
  ids: new Set(),
};
const DEAL_TTL_MS = 30 * 60_000;

export const getDealIds = async (): Promise<Set<string>> => {
  if (Date.now() - DEAL_CACHE.at < DEAL_TTL_MS) return DEAL_CACHE.ids;
  const { ids } = await apiFetch<{ ids: string[] }>("/store/deals").catch(
    () => ({ ids: [] as string[] }),
  );
  DEAL_CACHE.at = Date.now();
  DEAL_CACHE.ids = new Set(ids ?? []);
  return DEAL_CACHE.ids;
};

/**
 * Recommendation scoring shared by the PDP "Others are buying" rail and the
 * /search?similar=<id> results page: trending products + shared categories.
 */
export const getSimilarProducts = async (
  prod: Product,
  regionId: string,
  limit = 8,
): Promise<Product[]> => {
  // precomputed neighbor lists first — real similarity, one lookup.
  // when the catalog is thin the list can be shorter than the rail;
  // top it up with the legacy scorer so the section still fills.
  const precomputed = await getSimilarItemsById(prod.id, regionId, limit);
  if (precomputed.length >= limit) return precomputed;

  const prodCatIds = (prod.categories || []).map(c => c.id).filter(Boolean);
  const trends = await getTrends(30).catch(() => ({
    window_minutes: 30,
    terms: [] as { key: string; count: number }[],
    product_ids: [] as { key: string; count: number }[],
    category_ids: [] as { key: string; count: number }[],
  }));
  const trendCatIds = trends.category_ids.map(c => c.key).slice(0, 5);
  const trendProductIds = new Set(trends.product_ids.map(p => p.key));
  const trendTerms = trends.terms
    .map(t => t.key)
    .filter(t => t.length >= 2);

  const poolCatIds = [...new Set([...prodCatIds, ...trendCatIds])];
  const seen = new Set<string>();
  const pool: Product[] = [];
  // category pages in parallel — sequential fetches multiplied latency
  // on slow connections for no benefit (order is normalized by score)
  const pages = await Promise.all(
    poolCatIds
      .slice(0, 6)
      .map(cid =>
        listProducts({ regionId, categoryId: cid, limit: 60 }).catch(
          () => ({ products: [] as Product[], count: 0 }),
        ),
      ),
  );
  for (const { products } of pages) {
    for (const p of products) {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        pool.push(p);
      }
    }
  }
  if (!pool.length) {
    const { products } = await listProducts({ regionId, limit: 60 }).catch(
      () => ({ products: [] as Product[], count: 0 }),
    );
    pool.push(...products);
  }

  const scored = pool
    .filter(p => p.handle !== prod.handle)
    .map(p => {
      let score = 0;
      if (trendProductIds.has(p.id)) score += 4;
      const hay = `${p.title || ""} ${p.handle || ""}`.toLowerCase();
      if (trendTerms.some(t => hay.includes(t.toLowerCase()))) score += 3;
      const pCats = (p.categories || []).map(c => c.id);
      if (pCats.some(c => prodCatIds.includes(c))) score += 2;
      return { p, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(s => s.p);

  if (!precomputed.length) return scored;
  const have = new Set(precomputed.map(p => p.id));
  return [
    ...precomputed,
    ...scored.filter(p => !have.has(p.id)),
  ].slice(0, limit);
};

export const listOffers = async ({
  productId,
  regionId,
  limit = 50,
}: {
  productId?: string;
  regionId?: string;
  limit?: number;
}): Promise<{ offers: Offer[]; count: number }> => {
  if (demoMode) {
    const offers = demoOffers.filter(offer => !productId || offer.product_id === productId);
    return { offers, count: offers.length };
  }
  const res = await apiFetch<{ offers: Offer[]; count: number }>(
    "/store/offers",
    {
      query: {
        product_id: productId,
        region_id: regionId,
        limit,
        fields: OFFER_FIELDS,
      },
    },
  ).catch(() => ({ offers: [], count: 0 }));
  return res;
};

// ---- Seller storefront (public seller page data) ----

export type SellerProfile = {
  id: string;
  name?: string;
  handle?: string;
  description?: string | null;
  logo?: string | null;
  banner?: string | null;
  is_premium?: boolean;
  metadata?: Record<string, unknown> | null;
};

export type SellerStats = {
  reviews: number;
  avg_rating: number | null;
  orders: number;
  followers: number;
};

const EMPTY_STATS: SellerStats = {
  reviews: 0,
  avg_rating: null,
  orders: 0,
  followers: 0,
};

export const getSellerProfile = async (
  id: string,
): Promise<SellerProfile | null> => {
  if (demoMode) return null;
  const res = await apiFetch<{ seller: SellerProfile }>(
    `/store/sellers/${encodeURIComponent(id)}`,
  ).catch(() => ({ seller: null }));
  return res.seller ?? null;
};

export const getSellerStats = async (id: string): Promise<SellerStats> => {
  if (demoMode) return EMPTY_STATS;
  const res = await apiFetch<{ stats: SellerStats }>(
    `/store/seller-stats/${encodeURIComponent(id)}`,
  ).catch(() => ({ stats: EMPTY_STATS }));
  return res.stats ?? EMPTY_STATS;
};

/** One row per product the seller offers — the cheapest offer wins. */
export const listSellerProducts = async (
  sellerId: string,
  regionId: string,
): Promise<Offer[]> => {
  if (demoMode) return [];
  // category names feed the seller page's filter pills; fall back to the
  // plain offer fields if the API build can't expand product.categories
  const fieldsWithCats =
    OFFER_FIELDS + ",+product.categories.id,+product.categories.name";
  const fetch = (fields: string) =>
    apiFetch<{ offers: Offer[]; count: number }>("/store/offers", {
      query: {
        seller_id: sellerId,
        region_id: regionId,
        limit: 200,
        fields,
      },
    });
  const res = await fetch(fieldsWithCats).catch(
    () => fetch(OFFER_FIELDS).catch(() => ({ offers: [], count: 0 })),
  );
  const best = new Map<string, Offer>();
  for (const o of res.offers ?? []) {
    if (!o.product_id) continue;
    const prev = best.get(o.product_id);
    if (!prev || offerAmount(o) < offerAmount(prev)) best.set(o.product_id, o);
  }
  return [...best.values()];
};

export const listFollowedSellerIds = async (): Promise<Set<string>> => {
  const res = await apiFetch<{ ids: string[] }>("/store/seller-follows", {
    auth: true,
  }).catch(() => ({ ids: [] }));
  return new Set(res.ids ?? []);
};

// ---- Categories ----

export const listCategories = async (): Promise<Category[]> => {
  if (demoMode) return demoCategories;
  const res = await apiFetch<{ product_categories: Category[] }>(
    "/store/product-categories",
    { query: { limit: 100, fields: "id,name,handle,description,rank,parent_category_id" } },
  ).catch(() => ({ product_categories: [] }));
  return res.product_categories ?? [];
};

export const getCategoryByHandle = (
  categories: Category[],
  handle: string,
) => categories.find(c => c.handle === handle) ?? null;

// ---- Search facets (storefront filter sidebar) ----

export type SearchFacetBucket = { value: string; count: number };
export type SearchFacets = {
  attributes: Record<string, SearchFacetBucket[]>;
};

export const getSearchFacets = async (): Promise<SearchFacets> => {
  if (demoMode) return { attributes: {} };
  const res = await apiFetch<{
    product_attributes?: {
      handle: string;
      name: string;
      is_variant_axis: boolean;
      values?: { name: string; rank?: number }[];
    }[];
  }>(
    "/store/product-attributes",
    {
      query: {
        is_filterable: true,
        limit: 100,
        fields: "handle,name,is_variant_axis,values.name,values.rank",
      },
    },
  ).catch(() => ({ product_attributes: [] }));
  const attributes: Record<string, SearchFacetBucket[]> = {};
  for (const a of res.product_attributes ?? []) {
    attributes[a.handle] = (a.values ?? [])
      .slice()
      .sort((x, y) => (x.rank ?? 0) - (y.rank ?? 0))
      .map(v => ({ value: v.name, count: 1 }));
  }
  return { attributes };
};

/**
 * Flags products whose displayed (buybox) price is the lowest purchasable
 * offer for that product across sellers - port of the storefront's
 * getBestPriceProductIds. Requires at least 2 competing sellers.
 */
export const getBestPriceProductIds = async ({
  products,
  regionId,
}: {
  products: Product[];
  regionId?: string;
}): Promise<Set<string>> => {
  const wanted = new Set(products.map(p => p.id).filter(Boolean));
  if (!wanted.size) return new Set();
  const { offers } = await apiFetch<{ offers: Offer[]; count: number }>(
    "/store/offers",
    {
      query: {
        region_id: regionId,
        limit: 500,
        fields:
          "+calculated_price,+product.id,+variant_id,+inventory_quantity,+seller.id",
      },
    },
  ).catch(() => ({ offers: [] as Offer[], count: 0 }));

  const byProduct = new Map<string, Offer[]>();
  for (const o of offers ?? []) {
    const pid = o.product_id ?? o.product?.id;
    if (!pid || !wanted.has(pid)) continue;
    const list = byProduct.get(pid) ?? [];
    list.push(o);
    byProduct.set(pid, list);
  }

  const best = new Set<string>();
  for (const p of products) {
    const pOffers = byProduct.get(p.id) ?? [];
    if (pOffers.length < 2) continue;

    const variantId = p.variants?.[0]?.id;
    const v = p.variants?.[0];
    const cardPrice =
      v?.calculated_price?.calculated_amount ??
      v?.prices?.find(pr => String(pr.currency_code || "").toLowerCase() === "xaf")
        ?.amount ??
      null;
    if (cardPrice == null) continue;

    const sellers = new Set<string>();
    let min = Infinity;
    for (const o of pOffers) {
      if (variantId && o.variant_id && o.variant_id !== variantId) continue;
      const amt = o.calculated_price?.calculated_amount;
      const stock = o.inventory_quantity ?? 0;
      if (amt == null || stock <= 0) continue;
      sellers.add(String(o.seller_id ?? o.seller?.id ?? ""));
      if (amt < min) min = amt;
    }
    if (sellers.size >= 2 && cardPrice <= min + 0.5) best.add(p.id);
  }
  return best;
};

/** First purchasable offer for a product — used by card quick-add. */
export const getFirstOffer = async ({
  productId,
  regionId,
}: {
  productId: string;
  regionId?: string;
}): Promise<Offer | null> => {
  const { offers } = await listOffers({ productId, regionId, limit: 20 });
  return (
    offers.find(
      o =>
        (o.calculated_price?.calculated_amount ?? null) !== null &&
        (o.inventory_quantity ?? 0) > 0,
    ) ?? offers[0] ?? null
  );
};

// ---- Price helpers ----

export const formatPrice = (amount?: number | null, currency = "XAF") => {
  if (amount == null) return "—";
  const n = Math.round(amount);
  // locale-aware grouping: commas for English, spaces for French
  const formatted = new Intl.NumberFormat(languageTag()).format(n).replace(/[\u202f\u00a0]/g, " ");
  return currency.toUpperCase() === "XAF"
    ? `${formatted} FCFA`
    : `${formatted} ${currency.toUpperCase()}`;
};

export const getVariantPrice = (variant?: ProductVariant | null) => {
  const amount =
    variant?.calculated_price?.calculated_amount ??
    variant?.prices?.find(
      p => p.currency_code?.toLowerCase() === "xaf",
    )?.amount ??
    variant?.prices?.[0]?.amount ??
    null;
  const currency =
    variant?.calculated_price?.currency_code ??
    variant?.prices?.find(
      p => p.currency_code?.toLowerCase() === "xaf",
    )?.currency_code ??
    variant?.prices?.[0]?.currency_code ??
    "xaf";
  const meta = manualCompareAt(variant?.metadata);
  const orig = variant?.calculated_price?.original_amount ?? 0;
  const anchor =
    meta > 0
      ? Math.max(meta, orig)
      : Math.max(autoCompareAt(variant?.metadata), orig);
  const compare = amount != null && anchor > amount ? anchor : null;
  return { amount, currency, compare };
};

// Best quantity-discount tier on a variant (e.g. "buy 3+, pay 1,800 each").
export const getBulkPriceTier = (variant?: ProductVariant | null) => {
  const base = getVariantPrice(variant).amount;
  if (base == null) return null;
  const tiers = (variant?.prices ?? []).filter(
    p => (p.min_quantity ?? 0) > 1 && p.amount < base,
  );
  if (!tiers.length) return null;
  const best = tiers.reduce((a, b) => (a.amount <= b.amount ? a : b));
  return {
    minQuantity: best.min_quantity ?? 1,
    amount: best.amount,
    currency: best.currency_code ?? "xaf",
  };
};

const COLOR_SWATCHES: Record<string, string> = {
  black: "#1C1C1E",
  "natural black": "#141414",
  white: "#FFFFFF",
  grey: "#9CA3AF",
  gray: "#9CA3AF",
  "silver-grey": "#C0C4CC",
  "silver-gray": "#C0C4CC",
  brown: "#8B5A2B",
  "brown blend": "#8D6E63",
  beige: "#E3C9A0",
  green: "#16A34A",
  blue: "#2563EB",
  red: "#DC2626",
  "university red": "#C8102E",
  yellow: "#FACC15",
  orange: "#EA580C",
  purple: "#7C3AED",
  pink: "#EC4899",
  "hot pink": "#FF2D87",
  burgundy: "#6E1423",
  teal: "#0D9488",
  "fair ivory": "#F0DFC8",
  "light beige": "#E5C7A4",
  "natural sand": "#D4AC82",
  "warm honey": "#C08B5C",
  "rich caramel": "#96633A",
  "deep espresso": "#5B3A26",
  "deep espresso / bronze": "#5B3A26",
};

export const isMulticolorName = (name?: string | null): boolean =>
  !!name && /multi\s*-?\s*colou?r|rainbow/i.test(name);

export const colorSwatchHex = (name?: string | null): string | null => {
  if (!name || isMulticolorName(name)) return null;
  const raw = name.trim().toLowerCase();
  if (COLOR_SWATCHES[raw]) return COLOR_SWATCHES[raw];
  const tail = raw.split(/[–—]/).pop()!.trim();
  return COLOR_SWATCHES[tail] ?? null;
};

// A product counts as second hand when its condition isn't "New"
// (or a seller flags it via metadata.secondhand).
export const isSecondhandProduct = (p: Product) => {
  if (p.metadata?.secondhand === true) return true;
  const c = String(p.metadata?.condition ?? "").trim().toLowerCase();
  return c !== "" && c !== "new";
};

export const listSecondhandProducts = async (
  regionId: string,
): Promise<Product[]> => {
  const { products } = await listProducts({ regionId, limit: 100 });
  return products.filter(isSecondhandProduct);
};

export const getProductPrice = (product?: Product | null) => {
  const variant = product?.variants?.find(v => v.calculated_price != null) ??
    product?.variants?.[0];
  return getVariantPrice(variant);
};

export const getProductImage = (product?: Product | null) => {
  const url = product?.thumbnail ?? product?.images?.[0]?.url ?? null;
  return url ? staticAsset(url) : null;
};

// ---- Customer ----

export type CustomerAddress = CartAddress & { id: string };

export type Customer = {
  id: string;
  email?: string;
  first_name?: string | null;
  last_name?: string | null;
  phone?: string | null;
  addresses?: CustomerAddress[] | null;
  metadata?: Record<string, unknown> | null;
};

export const getCustomer = async (): Promise<Customer | null> => {
  if (demoMode) return null;
  try {
    const { customer } = await apiFetch<{ customer: Customer }>(
      "/store/customers/me",
      { auth: true },
    );
    return customer ?? null;
  } catch {
    return null;
  }
};

export const getCustomerName = (customer?: Customer | null) => {
  if (!customer) return "Guest";
  const name = [customer.first_name, customer.last_name]
    .filter(Boolean)
    .join(" ");
  return name || customer.email || "Guest";
};

// ---- Wallet ----

export type FundingSource = {
  phone: string;
  verified: boolean;
  uses: number;
  last_used_at: string;
};

export type WalletEntry = {
  id: string;
  amount: number;
  currency_code?: string;
  type:
    | "topup"
    | "purchase"
    | "refund"
    | "points_earn"
    | "points_redeem"
    | "transfer"
    | "adjustment";
  status: "pending" | "completed" | "failed" | "cancelled";
  description?: string | null;
  order_id?: string | null;
  created_at: string;
};

export type WalletStatement = {
  balance: number;
  points: number;
  funding_sources: FundingSource[];
  entries: WalletEntry[];
  first_topup_bonus_claimed: boolean;
};

const walletNum = (v: unknown): number => {
  if (v == null) return 0;
  if (typeof v === "number") return v;
  const n = (v as { numeric?: unknown }).numeric;
  return n == null ? Number(v) : Number(n);
};

export const getWalletStatement = async (): Promise<WalletStatement | null> => {
  if (demoMode) return null;
  try {
    const s = await apiFetch<{
      balance?: unknown;
      points?: unknown;
      entries?: (Omit<WalletEntry, "amount"> & { amount?: unknown })[];
      account?: {
        metadata?: {
          funding_sources?: FundingSource[];
          first_topup_bonus_awarded?: boolean;
        };
      };
    }>("/store/wallet", { auth: true });
    const sources = s?.account?.metadata?.funding_sources;
    return {
      balance: walletNum(s?.balance),
      points: walletNum(s?.points),
      first_topup_bonus_claimed: !!s?.account?.metadata?.first_topup_bonus_awarded,
      funding_sources: Array.isArray(sources) ? sources : [],
      entries: (s?.entries ?? []).map(e => ({
        ...e,
        amount: walletNum(e.amount),
      })) as WalletEntry[],
    };
  } catch {
    return null;
  }
};

export const requestWalletTopUp = async (input: {
  amount: number;
  sender_phone: string;
  momo_reference?: string;
  receipt_note?: string;
  receipt_url?: string;
}): Promise<{ ok: boolean; message?: string }> => {
  try {
    await apiFetch("/store/wallet/topups", {
      method: "POST",
      auth: true,
      body: { ...input, currency_code: "xaf" },
    });
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      message: (e as { message?: string })?.message ?? "Top-up request failed",
    };
  }
};

export const uploadTopUpReceipt = async (input: {
  base64: string;
  contentType?: string;
  filename?: string;
}): Promise<{ ok: boolean; url?: string; message?: string }> => {
  try {
    const data = `data:${input.contentType ?? "image/jpeg"};base64,${input.base64}`;
    const res = await apiFetch<{ url?: string }>("/store/wallet/topups/receipt", {
      method: "POST",
      auth: true,
      body: {
        filename: input.filename || "receipt.jpg",
        content_type: input.contentType || "image/jpeg",
        data,
      },
    });
    return { ok: true, url: res?.url };
  } catch (e) {
    return {
      ok: false,
      message:
        (e as { message?: string })?.message ?? "Receipt upload failed",
    };
  }
};

export type WalletLookupResult =
  | { found: true; customer_id?: string; seller_id?: string; name: string }
  | { found: false };

export const lookupWalletRecipient = async (input: {
  customer_id?: string;
  seller_id?: string;
  phone?: string;
}): Promise<WalletLookupResult | null> => {
  if (demoMode) return null;
  try {
    const qs = [
      input.customer_id && `customer_id=${encodeURIComponent(input.customer_id)}`,
      input.seller_id && `seller_id=${encodeURIComponent(input.seller_id)}`,
      input.phone && `phone=${encodeURIComponent(input.phone)}`,
    ]
      .filter(Boolean)
      .join("&");
    return await apiFetch<WalletLookupResult>(
      `/store/wallet/lookup?${qs}`,
      { auth: true },
    );
  } catch {
    return null;
  }
};

export const walletTransfer = async (input: {
  to_customer_id?: string;
  to_seller_id?: string;
  to_phone?: string;
  amount: number;
  note?: string;
}): Promise<{ ok: boolean; message?: string }> => {
  try {
    await apiFetch("/store/wallet/transfer", {
      method: "POST",
      auth: true,
      body: input,
    });
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      message: (e as { message?: string })?.message ?? "Transfer failed",
    };
  }
};

// ---- Direct purchases (meetup / street deals) ----

export const createDirectPurchase = async (input: {
  seller_id: string;
  items: { offer_id: string; quantity: number }[];
  note?: string;
}): Promise<{ ok: boolean; order_ids?: string[]; error?: string }> => {
  try {
    const res = await apiFetch<{
      order_ids?: string[];
      order_group_id?: string;
    }>("/store/direct-purchases", { method: "POST", auth: true, body: input });
    return { ok: true, order_ids: res?.order_ids };
  } catch (e) {
    return {
      ok: false,
      error: (e as { message?: string })?.message ?? "Purchase failed",
    };
  }
};

export const confirmOrderDelivery = async (
  orderId: string,
): Promise<{ ok: boolean; error?: string }> => {
  try {
    await apiFetch(`/store/orders/${orderId}/confirm-delivery`, {
      method: "POST",
      auth: true,
    });
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      error: (e as { message?: string })?.message ?? "Could not confirm",
    };
  }
};

// ---- Loyalty (My Hybreed) ----

export type LoyaltyState = {
  xp: number;
  points: number;
  streakDone: number;
  claimedToday: boolean;
  claimedTasks: number[];
};

export const getLoyaltyState = async (): Promise<LoyaltyState | null> => {
  if (demoMode) return null;
  try {
    return await apiFetch<LoyaltyState>("/store/loyalty", { auth: true });
  } catch {
    return null;
  }
};

export const claimDailyXp = async (): Promise<LoyaltyState | null> => {
  if (demoMode) return null;
  try {
    return await apiFetch<LoyaltyState>("/store/loyalty", {
      method: "POST",
      auth: true,
    });
  } catch {
    return null;
  }
};

export const claimLoyaltyTask = async (
  id: number,
): Promise<LoyaltyState | null> => {
  if (demoMode) return null;
  try {
    return await apiFetch<LoyaltyState>("/store/loyalty/task", {
      method: "POST",
      auth: true,
      body: { id },
    });
  } catch {
    return null;
  }
};

export const getCustomerOrderStats = async (): Promise<{
  spend: number;
  count: number;
}> => {
  if (demoMode) return { spend: 0, count: 0 };
  try {
    const { orders } = await apiFetch<{
      orders?: { total?: unknown; status?: string; canceled_at?: string | null }[];
    }>("/store/orders", {
      auth: true,
      query: { limit: 100, fields: "+total,+status,+canceled_at" },
    });
    const valid = (orders ?? []).filter(
      (o) => o.status !== "canceled" && !o.canceled_at,
    );
    return {
      spend: valid.reduce((s, o) => s + (Number(o.total) || 0), 0),
      count: valid.length,
    };
  } catch {
    return { spend: 0, count: 0 };
  }
};

// ---- Orders hub ----

export type OrderLite = {
  id: string;
  status?: string;
};

export type OrderGroupLite = {
  id: string;
  display_id?: string | number | null;
  status?: string;
  created_at?: string;
  orders?: OrderLite[];
};

export const listOrderGroups = async (): Promise<OrderGroupLite[] | null> => {
  if (demoMode) return null;
  try {
    const { order_groups } = await apiFetch<{
      order_groups?: OrderGroupLite[];
    }>("/store/order-groups", {
      auth: true,
      query: { limit: 100, order: "-created_at" },
    });
    return order_groups ?? [];
  } catch {
    return null;
  }
};

// ---- Escrow ----
// Display-level escrow: an order's money is "held" while it's paid for but
// the goods haven't been handed over or returned. Not a ledger — derived
// from order payment + fulfillment status until real escrow entries exist.

const ESCROW_PAID = new Set(["captured", "authorized", "partially_captured"]);
const ESCROW_RELEASED = new Set([
  "delivered",
  "canceled",
  "returned",
  "partially_returned",
]);

export const escrowEligible = (o: {
  status?: string | null;
  canceled_at?: string | null;
  payment_status?: string | null;
  fulfillment_status?: string | null;
}) =>
  o.status !== "canceled" &&
  !o.canceled_at &&
  ESCROW_PAID.has(o.payment_status ?? "") &&
  !ESCROW_RELEASED.has(o.fulfillment_status ?? "");

export type EscrowGroup = {
  id: string;
  display_id: string | number | null;
  created_at?: string | null;
  order_count: number;
  amount: number;
  /** an order id inside the group — deep-link target for /order/[id] */
  first_order_id?: string;
};

export const getEscrow = async (): Promise<{
  total: number;
  groups: EscrowGroup[];
} | null> => {
  if (demoMode) return null;
  try {
    const [{ orders }, groups] = await Promise.all([
      apiFetch<{ orders?: any[] }>("/store/orders", {
        auth: true,
        query: {
          limit: 50,
          order: "-created_at",
          fields:
            "+display_id,+total,+created_at,+status,+canceled_at,+payment_status,+fulfillment_status",
        },
      }),
      listOrderGroups(),
    ]);
    const groupOf = (orderId: string) =>
      (groups ?? []).find(g => (g.orders ?? []).some(o => o.id === orderId));
    const buckets = new Map<string, EscrowGroup>();
    for (const o of orders ?? []) {
      if (!escrowEligible(o)) continue;
      const g = groupOf(o.id);
      const key = g?.id ?? `solo:${o.id}`;
      if (!buckets.has(key)) {
        buckets.set(key, {
          id: key,
          display_id: g?.display_id ?? o.display_id ?? null,
          created_at: g?.created_at ?? o.created_at ?? null,
          order_count: 0,
          amount: 0,
        });
      }
      const b = buckets.get(key)!;
      b.order_count += 1;
      b.amount += Number(o.total ?? 0);
      b.first_order_id ??= o.id;
    }
    const list = [...buckets.values()];
    return {
      total: list.reduce((s, g) => s + g.amount, 0),
      groups: list,
    };
  } catch {
    return null;
  }
};

// ---- Order history ----

export type HistoryStatus =
  | "delivered"
  | "cancelled"
  | "cancelled_by_seller"
  | "returned"
  | "processing_return"
  | "under_review";

export type HistoryItem = {
  id: string;
  orderId?: string;
  orderDisplayId?: number | null;
  itemId?: string;
  productId?: string;
  handle?: string;
  title: string;
  image?: string;
  price?: number | null;
  currency?: string;
  status: HistoryStatus;
  dateLabel?: string;
  timestamp?: number;
  express?: boolean;
};

const fmtHistoryDate = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}.${mm}.${yy}`;
};

const orderHistoryStatus = (o: {
  status?: string;
  canceled_at?: string | null;
  fulfillment_status?: string;
}): HistoryStatus => {
  if (o.status === "canceled" || o.canceled_at) return "cancelled";
  if (o.fulfillment_status === "delivered") return "delivered";
  return "under_review";
};

export const listHistoryItems = async (): Promise<HistoryItem[]> => {
  if (!demoMode) {
    try {
      const { orders } = await apiFetch<{ orders?: any[] }>("/store/orders", {
        auth: true,
        query: {
          limit: 100,
          order: "-created_at",
          fields:
            "+status,+canceled_at,+fulfillment_status,+created_at,+currency_code,+display_id,*items",
        },
      });
      const items = (orders ?? []).flatMap((o: any) =>
        (o.items ?? []).map((it: any) => ({
          id: `${o.id}:${it.id}`,
          orderId: o.id,
          orderDisplayId: o.display_id ?? null,
          itemId: it.id,
          productId: it.product_id ?? it.variant?.product_id,
          handle: it.product_handle,
          title: it.product_title ?? it.title ?? "Item",
          image: it.thumbnail,
          price: it.unit_price,
          currency: o.currency_code,
          status: orderHistoryStatus(o),
          dateLabel: fmtHistoryDate(o.canceled_at ?? o.created_at),
          timestamp: new Date(o.canceled_at ?? o.created_at ?? 0).getTime(),
        })),
      );
      if (items.length) return items;
    } catch {}
  }
  // Seeded test history — used in demo mode and when the customer has no orders
  try {
    const region = await getRegion();
    if (!region) return [];
    const { products } = await listProducts({ regionId: region.id, limit: 12 });
    const plan: [HistoryStatus, number][] = [
      ["delivered", 4],
      ["cancelled", 40],
      ["cancelled_by_seller", 70],
      ["returned", 100],
      ["processing_return", 135],
      ["under_review", 165],
    ];
    return products.map((p, i) => {
      const [status, daysAgo] = plan[i % plan.length];
      const ts = Date.now() - daysAgo * 86400000;
      return {
        id: `demo-${p.id}`,
        productId: p.id,
        handle: p.handle,
        title: p.title,
        image: p.thumbnail ?? undefined,
        price: productPriceOf(p),
        status,
        dateLabel: fmtHistoryDate(new Date(ts).toISOString()),
        timestamp: ts,
        express: i % 2 === 0,
      };
    });
  } catch {
    return [];
  }
};

export const getPickupToken = async (
  orderGroupId: string,
): Promise<string | null> => {
  try {
    const { token } = await apiFetch<{ token?: string }>(
      "/store/pickup/token",
      { auth: true, query: { order_group_id: orderGroupId } },
    );
    return token ?? null;
  } catch {
    return null;
  }
};

/**
 * The customer's daily pickup code (v2): one QR + a 6-digit spoken code that
 * cover every package waiting for them. Rotates at midnight Douala time.
 */
export const getPickupCode = async (): Promise<{
  token: string;
  code: string | null;
} | null> => {
  try {
    const { token, code } = await apiFetch<{
      token?: string;
      code?: string;
    }>("/store/pickup/token", { auth: true });
    return token ? { token, code: code ?? null } : null;
  } catch {
    return null;
  }
};

export const resetPickupCode = async (): Promise<{
  token: string;
  code: string | null;
} | null> => {
  try {
    const { token, code } = await apiFetch<{
      token?: string;
      code?: string;
    }>("/store/pickup/reset", { method: "POST", auth: true });
    return token ? { token, code: code ?? null } : null;
  } catch {
    return null;
  }
};

export const getWishlistIds = async (): Promise<string[] | null> => {
  try {
    const { products } = await apiFetch<{
      products?: { id: string }[];
    }>("/store/wishlist", { auth: true, query: { limit: 100 } });
    return (products ?? []).map(p => p.id);
  } catch {
    return null;
  }
};

export type SiteFlag = {
  key: string;
  enabled: boolean;
  label?: string;
  image?: string;
  color1?: string;
  color2?: string;
};

export const getSiteFlags = async (): Promise<SiteFlag[]> => {
  try {
    const { flags } = await apiFetch<{ flags?: SiteFlag[] }>(
      "/store/site-flags",
    );
    return flags ?? [];
  } catch {
    return [];
  }
};

export const addToWishlist = async (productId: string): Promise<void> => {
  await apiFetch("/store/wishlist", {
    auth: true,
    method: "POST",
    body: { reference: "product", reference_id: productId },
  });
};

export const removeFromWishlist = async (productId: string): Promise<void> => {
  await apiFetch(`/store/wishlist/product/${productId}`, {
    auth: true,
    method: "DELETE",
  });
};

/** Full card data for the user's wishlist (same hydration as image search). */
export const listWishlistProducts = async (): Promise<Product[]> => {
  const ids = await getWishlistIds();
  if (!ids?.length) return [];
  const region = await getRegion();
  if (!region) return [];
  const res = await apiFetch<{ products: Product[] }>("/store/products", {
    query: {
      region_id: region.id,
      id: ids,
      limit: ids.length,
      fields: PRODUCT_CARD_FIELDS,
    },
  }).catch(() => ({ products: [] as Product[] }));
  const hidden = await getHiddenProductIds();
  const byId = new Map<string, Product>(
    res.products.map((p) => [
      p.id,
      { ...p, seller: p.seller ?? (p as any).sellers?.[0] ?? undefined },
    ]),
  );
  return ids
    .map((id) => byId.get(id))
    .filter((p): p is Product => !!p && !hidden.has(p.id));
};

/** Web format: "12 500 XAF" (space-separated thousands). */
export const formatXaf = (amount?: number | null) => {
  const n = Math.round(amount ?? 0);
  const grouped = new Intl.NumberFormat(languageTag()).format(n).replace(/[\u202f\u00a0]/g, " ");
  return `${grouped} XAF`;
};

/** compact form for tight stat cells — "1.5k XAF", "2.3M XAF" */
export const formatXafCompact = (amount?: number | null) => {
  const n = Math.round(amount ?? 0);
  const abs = Math.abs(n);
  if (abs >= 1_000_000)
    return `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M XAF`;
  if (abs >= 10_000) return `${Math.round(n / 1000)}k XAF`;
  if (abs >= 1_000)
    return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k XAF`;
  return formatXaf(n);
};

// ---- Product reviews ----

export type ReviewMediaItem = {
  id: string;
  type: "image" | "video";
  url: string;
  thumbnail_url: string | null;
  review_id?: string;
};

export type ProductReview = {
  id: string;
  rating: number;
  text: string;
  seller_note: string | null;
  created_at: string;
  edited_at: string | null;
  language: string | null;
  variant_id: string | null;
  variant_label: string | null;
  media: ReviewMediaItem[];
  author: {
    id: string | null;
    name: string;
    initial: string;
    label: string;
    top: boolean;
  };
  reactions: { like: number; heart: number; clap: number };
  mine: ("like" | "heart" | "clap")[];
  following: boolean;
  is_own: boolean;
};

export type ProductReviewsResponse = {
  summary: {
    average: number | null;
    count: number;
    distribution: Record<string, number>;
  };
  media: ReviewMediaItem[];
  media_count: number;
  count: number;
  offset: number;
  limit: number;
  reviews: ProductReview[];
};

const EMPTY_REVIEWS: ProductReviewsResponse = {
  summary: { average: null, count: 0, distribution: {} },
  media: [],
  media_count: 0,
  count: 0,
  offset: 0,
  limit: 10,
  reviews: [],
};

export const getProductReviews = async (
  productId: string,
  variantId?: string | null,
  opts?: { sort?: string; limit?: number; offset?: number },
): Promise<ProductReviewsResponse> => {
  try {
    return await apiFetch<ProductReviewsResponse>(
      `/store/product-reviews/${productId}`,
      {
        auth: true,
        query: {
          variant_id: variantId,
          sort: opts?.sort,
          limit: opts?.limit ?? 10,
          offset: opts?.offset,
        },
      },
    );
  } catch {
    return EMPTY_REVIEWS;
  }
};

// ---- Review queue (delivered items awaiting review) ----

export type ReviewQueueItem = {
  id: string;
  order_id: string;
  order_group_id: string | null;
  product_id: string;
  title: string;
  seller: string;
  thumbnail: string | null;
  delivered_at: string;
};

export const getReviewQueue = async (): Promise<ReviewQueueItem[]> => {
  try {
    const data = await apiFetch<{ items?: ReviewQueueItem[] }>(
      "/store/review-queue",
      { auth: true },
    );
    return data.items ?? [];
  } catch {
    return [];
  }
};

export const submitProductReview = async (input: {
  order_id: string;
  product_id: string;
  rating: number;
  customer_note?: string | null;
}): Promise<{ ok: boolean; message?: string }> => {
  try {
    await apiFetch("/store/reviews", {
      method: "POST",
      auth: true,
      body: {
        order_id: input.order_id,
        product_id: input.product_id,
        rating: input.rating,
        customer_note: input.customer_note ?? null,
      },
    });
    return { ok: true };
  } catch (e: any) {
    return { ok: false, message: e?.message ?? "Could not send review" };
  }
};

// ---- Review actions (reactions / follow / translate / report) ----

let cachedDeviceId: string | undefined;

const getDeviceId = async (): Promise<string> => {
  if (cachedDeviceId !== undefined) return cachedDeviceId;
  let id = await AsyncStorage.getItem("hb_device");
  if (!id || !/^[a-zA-Z0-9_-]{8,64}$/.test(id)) {
    id = `d${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    await AsyncStorage.setItem("hb_device", id);
  }
  cachedDeviceId = id;
  return id;
};

export type ReviewReactionType = "like" | "heart" | "clap";

export const reactToReview = async (
  reviewId: string,
  type: ReviewReactionType,
): Promise<{ active: boolean; reactions: Record<string, number>; mine: string[] }> => {
  const device = await getDeviceId();
  return apiFetch(`/store/review-actions/${reviewId}/reactions`, {
    method: "POST",
    auth: true,
    headers: { "x-hb-device": device },
    body: { type },
  });
};

export const followReviewAuthor = async (
  authorId: string,
): Promise<{ following: boolean }> => {
  return apiFetch(`/store/review-authors/${authorId}/follow`, {
    method: "POST",
    auth: true,
  });
};

export const translateReview = async (
  reviewId: string,
  target: "en" | "fr",
): Promise<{ text: string; target: string; source?: string | null; cached?: boolean }> => {
  return apiFetch(`/store/review-actions/${reviewId}/translate`, {
    method: "POST",
    auth: true,
    body: { target },
  });
};

export const reportReview = async (
  reviewId: string,
  reason?: string,
): Promise<{ ok: boolean }> => {
  const device = await getDeviceId();
  return apiFetch(`/store/review-actions/${reviewId}/report`, {
    method: "POST",
    auth: true,
    headers: { "x-hb-device": device },
    body: { reason: reason ?? null },
  });
};

// ---- Notifications ----

export type AppNotification = {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  read: boolean;
  created_at: string;
};

export const getNotifications = async (): Promise<{
  notifications: AppNotification[];
  unread_count: number;
}> => {
  try {
    return await apiFetch("/store/notifications", { auth: true });
  } catch {
    return { notifications: [], unread_count: 0 };
  }
};

export const markNotificationsRead = async (ids?: string[]): Promise<void> => {
  try {
    await apiFetch("/store/notifications/read", {
      method: "POST",
      auth: true,
      body: ids ? { ids } : {},
    });
  } catch {
    // non-fatal
  }
};

// ---- Personalized feed ----

export type PersonalizedFeed = {
  ids: string[];
  personalized: boolean;
  fallback?: boolean;
};

/**
 * Ranked product ids from the personalization service. Tiny payload by
 * design — callers hydrate with listProductsByIds. Any failure resolves
 * to null so callers fall back to their default ordering.
 */
export const getPersonalizedFeed = async ({
  limit = 20,
  offset = 0,
  regionId,
  seed = 1,
  deviceId,
}: {
  limit?: number;
  offset?: number;
  regionId?: string;
  seed?: number;
  deviceId?: string;
}): Promise<PersonalizedFeed | null> => {
  try {
    return await apiFetch<PersonalizedFeed>("/store/personalized/feed", {
      query: {
        limit,
        offset,
        region_id: regionId,
        seed,
        device_id: deviceId,
      },
      auth: true, // optional auth — attaches customer when signed in
    });
  } catch {
    return null;
  }
};

/** Hydrate product ids into full card products, preserving the input order. */
export const listProductsByIds = async ({
  ids,
  regionId,
}: {
  ids: string[];
  regionId?: string;
}): Promise<Product[]> => {
  if (!ids.length) return [];
  const res = await apiFetch<{ products: Product[] }>("/store/products", {
    query: {
      id: ids,
      region_id: regionId,
      limit: ids.length,
      fields: PRODUCT_CARD_FIELDS,
    },
  });
  const byId = new Map<string, Product>(
    (res.products ?? []).map(p => [
      p.id,
      {
        ...p,
        seller: p.seller ?? (p as any).sellers?.[0] ?? undefined,
      } as Product,
    ]),
  );
  const hidden = await getHiddenProductIds();
  return ids
    .map(id => byId.get(id))
    .filter((p): p is Product => !!p && !hidden.has(p.id));
};

// ---- Trending (recommendations) ----

export type Trends = {
  window_minutes: number;
  terms: { key: string; count: number }[];
  product_ids: { key: string; count: number }[];
  category_ids: { key: string; count: number }[];
};

export const getTrends = async (windowMinutes = 30): Promise<Trends> => {
  try {
    return await apiFetch<Trends>("/store/trending", {
      query: { minutes: windowMinutes },
    });
  } catch {
    return { window_minutes: windowMinutes, terms: [], product_ids: [], category_ids: [] };
  }
};

// ---- Installments (Pay Small Small) ----

export interface InstallmentPayment {
  id: string;
  part_number: number;
  amount: unknown;
  due_at: string;
  status: "pending" | "paid" | "failed" | "void";
  method: "wallet" | "notchpay" | "manual" | null;
  provider_reference: string | null;
  paid_at: string | null;
  attempts: number;
}

export interface InstallmentItem {
  product_id: string | null;
  title: string;
  quantity: number;
  unit_price: number;
  total: number;
  image_url?: string | null;
}

export interface InstallmentPlan {
  id: string;
  status: "active" | "completed" | "cancelled" | "expired";
  cart_id: string | null;
  order_id: string | null;
  order_group_id: string | null;
  currency_code: string;
  total_amount: unknown;
  amount_paid: unknown;
  parts_count: number;
  interval_days: number;
  items: InstallmentItem[] | Record<string, unknown>;
  next_due_at: string | null;
  started_at: string;
  paused_until?: string | null;
  payments?: InstallmentPayment[];
}

export const num = (v: unknown): number => {
  if (v == null) return 0;
  if (typeof v === "number") return v;
  const n = (v as { numeric?: unknown }).numeric;
  return n == null ? Number(v) : Number(n);
};

export const installmentNum = num;

export const listInstallmentPlans = async (): Promise<InstallmentPlan[]> => {
  try {
    const data = await apiFetch<{ plans?: InstallmentPlan[] }>(
      "/store/installments",
      { auth: true },
    );
    return data.plans ?? [];
  } catch {
    return [];
  }
};

export const getInstallmentPlan = async (id: string) => {
  try {
    return await apiFetch<{ plan: InstallmentPlan; payments: InstallmentPayment[] }>(
      `/store/installments/${id}`,
      { auth: true },
    );
  } catch {
    return null;
  }
};

export const createInstallmentPlan = async (input: {
  cart_id: string;
  parts?: number;
  interval_days?: number;
}): Promise<{ ok: boolean; plan?: InstallmentPlan; message?: string }> => {
  try {
    const data = await apiFetch<{ plan?: InstallmentPlan }>(
      "/store/installments",
      { method: "POST", auth: true, body: input },
    );
    return { ok: true, plan: data.plan };
  } catch (e: any) {
    return { ok: false, message: e?.message ?? "Could not start Pay Small Small" };
  }
};

export const payInstallmentWithWallet = async (
  planId: string,
  partNumber?: number,
): Promise<{ ok: boolean; message?: string }> => {
  try {
    await apiFetch(`/store/installments/${planId}/pay`, {
      method: "POST",
      auth: true,
      body: partNumber ? { part_number: partNumber } : {},
    });
    return { ok: true };
  } catch (e: any) {
    return { ok: false, message: e?.message ?? "Wallet payment failed" };
  }
};

export const createInstallmentMomoCharge = async (
  planId: string,
  partNumber?: number,
): Promise<{ ok: boolean; authorization_url?: string; message?: string }> => {
  try {
    const data = await apiFetch<{ authorization_url?: string }>(
      `/store/installments/${planId}/pay/notchpay`,
      {
        method: "POST",
        auth: true,
        body: partNumber ? { part_number: partNumber } : {},
      },
    );
    if (!data.authorization_url) {
      return { ok: false, message: "Could not start MoMo payment" };
    }
    return { ok: true, authorization_url: data.authorization_url };
  } catch (e: any) {
    return { ok: false, message: e?.message ?? "Could not start MoMo payment" };
  }
};

export const confirmInstallmentMomo = async (
  planId: string,
  reference: string,
): Promise<{ ok: boolean; status?: string }> => {
  try {
    const data = await apiFetch<{ status?: string }>(
      `/store/installments/${planId}/pay/notchpay/confirm`,
      { method: "POST", auth: true, body: { reference } },
    );
    return { ok: data?.status === "paid", status: data?.status };
  } catch {
    return { ok: false };
  }
};

export const cancelInstallmentPlan = async (
  planId: string,
  reason?: string,
): Promise<{ ok: boolean; refund?: number; message?: string }> => {
  try {
    const data = await apiFetch<{ split?: { refund_amount?: unknown } }>(
      `/store/installments/${planId}/cancel`,
      { method: "POST", auth: true, body: { reason: reason ?? "customer_cancelled" } },
    );
    return { ok: true, refund: num(data?.split?.refund_amount) };
  } catch (e: any) {
    return { ok: false, message: e?.message ?? "Cancel failed" };
  }
};

export const pauseInstallmentPlan = async (
  planId: string,
): Promise<{ ok: boolean; message?: string }> => {
  try {
    await apiFetch(`/store/installments/${planId}/pause`, {
      method: "POST",
      auth: true,
      body: {},
    });
    return { ok: true };
  } catch (e: any) {
    return { ok: false, message: e?.message ?? "Pause failed" };
  }
};

export const getOutstandingInstallments = async (): Promise<number> => {
  const plans = await listInstallmentPlans();
  return plans
    .filter((p) => p.status === "active")
    .reduce((sum, p) => sum + Math.max(0, num(p.total_amount) - num(p.amount_paid)), 0);
};

// ---- Auctions ----

export type Auction = {
  id: string;
  title: string;
  description?: string | null;
  status: "draft" | "scheduled" | "live" | "ended" | "canceled";
  offer_id?: string;
  product_id?: string | null;
  seller_id?: string;
  currency_code?: string;
  starting_price?: number | string | null;
  bid_increment?: number | string | null;
  current_price?: number | string | null;
  reserve_price?: number | string | null;
  buy_now_price?: number | string | null;
  start_at?: string;
  end_at?: string;
  created_at?: string;
  bid_count?: number;
  comment_count?: number;
  product?: {
    id: string;
    title: string;
    handle?: string;
    thumbnail?: string | null;
    images?: { url: string }[];
  } | null;
  seller?: { id: string; name?: string; handle?: string } | null;
  metadata?: {
    location?: string;
    video_url?: string;
    demo?: boolean;
    [key: string]: unknown;
  } | null;
};

export const listAuctions = async ({
  status,
  limit = 20,
  offset = 0,
}: {
  status?: string;
  limit?: number;
  offset?: number;
} = {}): Promise<Auction[]> => {
  try {
    const res = await apiFetch<{ auctions: Auction[] }>("/store/auctions", {
      query: {
        ...(status ? { status } : {}),
        limit,
        offset,
      },
    });
    return res.auctions ?? [];
  } catch {
    return [];
  }
};

export type AuctionComment = {
  id: string;
  parent_id: string | null;
  body: string;
  removed: boolean;
  created_at: string;
  author: { name: string; initial: string };
  is_own: boolean;
  replies?: AuctionComment[];
};

export const listAuctionComments = async (
  auctionId: string,
): Promise<{ comments: AuctionComment[]; count: number }> => {
  try {
    const res = await apiFetch<{
      comments?: AuctionComment[];
      count?: number;
    }>(`/store/auctions/${auctionId}/comments`, {
      auth: true,
      query: { limit: 50 },
    });
    return { comments: res.comments ?? [], count: res.count ?? 0 };
  } catch {
    return { comments: [], count: 0 };
  }
};

export const postAuctionComment = async (
  auctionId: string,
  body: string,
  parentId?: string,
): Promise<{ ok: boolean; comment?: AuctionComment; message?: string }> => {
  try {
    const res = await apiFetch<{ comment?: AuctionComment }>(
      `/store/auctions/${auctionId}/comments`,
      { method: "POST", auth: true, body: { body, parent_id: parentId } },
    );
    return { ok: true, comment: res.comment };
  } catch (e: any) {
    return { ok: false, message: e?.message ?? "Could not post comment" };
  }
};

export const deleteAuctionComment = async (
  auctionId: string,
  commentId: string,
): Promise<boolean> => {
  try {
    await apiFetch(`/store/auctions/${auctionId}/comments/${commentId}`, {
      method: "DELETE",
      auth: true,
    });
    return true;
  } catch {
    return false;
  }
};

export type MyBidState = "winning" | "outbid" | "won" | "lost" | "cancelled";

export type MyBid = {
  auction: {
    id: string;
    title: string;
    status: Auction["status"];
    end_at?: string;
    current_price?: number | string | null;
    starting_price?: number | string | null;
    product?: Auction["product"];
  };
  my_bid: { amount: number; created_at: string };
  state: MyBidState;
};

export const listMyBids = async (): Promise<MyBid[] | null> => {
  try {
    const res = await apiFetch<{ bids?: MyBid[] }>("/store/my-bids", {
      auth: true,
    });
    return res.bids ?? [];
  } catch {
    return null;
  }
};

// ---- Hidden products / product reports ----
// Guests keep a local AsyncStorage set; signed-in users persist on the
// server and the two sets are merged on read.

export type HideReason = "purchased" | "not_interested" | "bad_content";

const HIDDEN_KEY = "hybreed_hidden_products";

let hiddenCache: Set<string> | null = null;

const readLocalHidden = async (): Promise<Set<string>> => {
  try {
    const raw = await AsyncStorage.getItem(HIDDEN_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
};

const writeLocalHidden = async (ids: Set<string>) => {
  try {
    await AsyncStorage.setItem(HIDDEN_KEY, JSON.stringify([...ids]));
  } catch {}
};

export const getHiddenProductIds = async (): Promise<Set<string>> => {
  if (hiddenCache) return hiddenCache;
  const local = await readLocalHidden();
  try {
    const res = await apiFetch<{ product_ids?: string[] }>(
      "/store/hidden-products",
      { auth: true },
    );
    for (const id of res.product_ids ?? []) local.add(id);
  } catch {}
  hiddenCache = local;
  return hiddenCache;
};

/**
 * Push locally-tracked hides to the server — called after login so a guest's
 * hidden products follow their account. Fire-and-forget.
 */
export const syncHiddenToServer = async () => {
  const local = await readLocalHidden();
  if (!local.size) return;
  await Promise.allSettled(
    [...local].map(product_id =>
      apiFetch("/store/hidden-products", {
        method: "POST",
        auth: true,
        body: { product_id, reason: "not_interested" },
      }),
    ),
  );
};

export const hideProduct = async (productId: string, reason: HideReason) => {
  const local = await getHiddenProductIds();
  local.add(productId);
  writeLocalHidden(local);
  try {
    await apiFetch("/store/hidden-products", {
      method: "POST",
      auth: true,
      body: { product_id: productId, reason },
    });
  } catch {}
};

export const unhideProduct = async (productId: string) => {
  const local = await getHiddenProductIds();
  local.delete(productId);
  writeLocalHidden(local);
  try {
    await apiFetch(`/store/hidden-products/${productId}`, {
      method: "DELETE",
      auth: true,
    });
  } catch {}
};

export const reportProduct = async (productId: string, reason: string) => {
  try {
    await apiFetch("/store/product-reports", {
      method: "POST",
      auth: true,
      body: { product_id: productId, reason },
    });
    return true;
  } catch {
    return false;
  }
};

export const getAuctionPrice = (a: Auction): number | null => {
  const cur = num(a.current_price);
  return cur > 0 ? cur : num(a.starting_price) || null;
};

export const getAuction = async (id: string): Promise<Auction | null> => {
  try {
    const res = await apiFetch<{ auction: Auction }>(`/store/auctions/${id}`);
    return res.auction ?? null;
  } catch {
    return null;
  }
};

export type ProductQuestion = {
  id: string;
  product_id: string;
  author_name: string;
  body: string;
  answer: string | null;
  status: "pending" | "answered";
  answered_at: string | null;
  created_at: string;
  helpful_up?: number;
  helpful_down?: number;
  my_vote?: "up" | "down" | null;
};

export const listProductQuestions = async (
  productId: string,
  status?: "pending" | "answered",
): Promise<ProductQuestion[]> => {
  try {
    const res = await apiFetch<{ questions: ProductQuestion[] }>(
      "/store/product-questions",
      { auth: true, query: { product_id: productId, status } },
    );
    return res.questions ?? [];
  } catch {
    return [];
  }
};

export const askProductQuestion = async (
  productId: string,
  body: string,
  authorName?: string,
): Promise<{ ok: boolean; message?: string }> => {
  try {
    await apiFetch("/store/product-questions", {
      method: "POST",
      auth: true,
      body: { product_id: productId, body, author_name: authorName },
    });
    return { ok: true };
  } catch (e) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : "Could not send question",
    };
  }
};

// ---- Seller question inbox (seller answers buyer questions in-app) ----

export type SellerQuestion = {
  id: string;
  product_id: string;
  product_title?: string | null;
  product_thumbnail?: string | null;
  author_name: string;
  body: string;
  answer?: string | null;
  answered_by?: "seller" | "admin" | null;
  status: "pending" | "answered";
  created_at?: string;
  answered_at?: string | null;
};

export const listSellerQuestions = async (
  status?: "pending" | "answered",
): Promise<SellerQuestion[]> => {
  try {
    const res = await apiFetch<{ questions: SellerQuestion[] }>(
      "/store/me/product-questions",
      { auth: true, query: status ? { status } : undefined },
    );
    return res.questions ?? [];
  } catch {
    return [];
  }
};

export const answerSellerQuestion = async (
  questionId: string,
  answer: string,
): Promise<{ ok: boolean; question?: SellerQuestion; message?: string }> => {
  try {
    const res = await apiFetch<{ question: SellerQuestion }>(
      `/store/me/product-questions/${questionId}/answer`,
      { method: "POST", auth: true, body: { answer } },
    );
    return { ok: true, question: res.question };
  } catch (e) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : "Could not send answer",
    };
  }
};

export const voteProductQuestion = async (
  questionId: string,
  vote: "up" | "down",
): Promise<{
  helpful_up: number;
  helpful_down: number;
  my_vote: "up" | "down" | null;
} | null> => {
  try {
    return await apiFetch(`/store/product-questions/${questionId}/vote`, {
      method: "POST",
      auth: true,
      body: { vote },
    });
  } catch {
    return null;
  }
};

export const translateText = async (
  text: string,
  target = "en",
): Promise<string | null> => {
  try {
    const res = await apiFetch<{ translated?: string }>("/store/translate", {
      query: { q: text, tl: target },
    });
    return res?.translated ?? null;
  } catch {
    return null;
  }
};

export type WhatsAppOtpStart = {
  ok: boolean;
  challenge_id?: string;
  resend_in?: number;
  dev_otp?: string;
  retry_after?: number;
  message?: string;
};

export const requestWhatsAppOtp = async (
  whatsapp: string,
): Promise<WhatsAppOtpStart> => {
  try {
    const res = await apiFetch<{
      challenge_id: string;
      resend_in: number;
      dev_otp?: string;
      retry_after?: number;
    }>("/store/auth/whatsapp", {
      method: "POST",
      body: { whatsapp: whatsapp.trim() },
    });
    if (!res?.challenge_id) return { ok: false, message: "Could not send code" };
    return {
      ok: true,
      challenge_id: res.challenge_id,
      resend_in: res.resend_in,
      dev_otp: res.dev_otp,
    };
  } catch (e: any) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : "Could not send code",
      retry_after: e?.data?.retry_after,
    };
  }
};

export type WhatsAppOtpVerify = {
  ok: boolean;
  customer?: Customer;
  needs_name?: boolean;
  attempts_left?: number;
  message?: string;
};

export const verifyWhatsAppOtp = async (args: {
  challenge_id: string;
  code?: string;
  name?: string;
}): Promise<WhatsAppOtpVerify> => {
  try {
    const res = await apiFetch<{
      token?: string;
      customer?: Customer;
      needs_name?: boolean;
      attempts_left?: number;
    }>("/store/auth/whatsapp/verify", {
      method: "POST",
      body: args,
    });
    if (res?.needs_name) return { ok: true, needs_name: true };
    if (!res?.token) {
      return { ok: false, message: "Verification failed" };
    }
    await setAuthToken(res.token);
    syncHiddenToServer().catch(() => {});
    return { ok: true, customer: res.customer };
  } catch (e: any) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : "Verification failed",
      attempts_left: e?.data?.attempts_left,
    };
  }
};

export const syncNotchPayPayment = async (
  transactionId: string,
): Promise<{ status?: string; captured?: boolean } | null> => {
  try {
    return await apiFetch("/store/payments/notchpay/sync", {
      method: "POST",
      auth: true,
      body: { transaction_id: transactionId },
    });
  } catch {
    return null;
  }
};

// ---- Seller onboarding (concierge) ----

export type SellerApplication = {
  id: string;
  business_name: string;
  what_they_sell: string;
  city: string;
  channel: "visit" | "call";
  visit_location: string | null;
  preferred_day: string | null;
  preferred_slot: "morning" | "afternoon" | "evening" | null;
  has_physical_shop: boolean;
  contact_phone: string | null;
  status: "new" | "confirmed" | "completed" | "cancelled";
  scheduled_at: string | null;
  seller_id: string | null;
  created_at: string;
};

export type LinkedSeller = {
  id: string;
  name: string;
  handle: string;
  logo: string | null;
  status: string;
};

export type SellerState = {
  application: SellerApplication | null;
  seller: LinkedSeller | null;
  pending_questions: number;
  orders_to_ship?: number;
  orders_total?: number | null;
  earnings_week?: number | null;
};

export const getSellerState = async (): Promise<SellerState | null> => {
  try {
    return await apiFetch<SellerState>("/store/me/seller-application", {
      auth: true,
    });
  } catch {
    return null;
  }
};

export type SellerProduct = {
  id: string;
  title: string;
  handle: string | null;
  thumbnail: string | null;
  status: string;
  variants_count: number;
  stats?: { views: number; likes: number; purchases: number } | null;
};

export const getSellerProducts = async (): Promise<SellerProduct[]> => {
  try {
    const res = await apiFetch<{ products: SellerProduct[] }>(
      "/store/me/products",
      { auth: true },
    );
    return res?.products ?? [];
  } catch {
    return [];
  }
};

export type SellerVariant = {
  id: string;
  title: string;
  sku: string | null;
  options: string[];
  price: number | null;
  in_stock: boolean;
  manage_inventory: boolean;
  quantity: number | null;
  compare_at: number | null;
  compare_at_auto?: boolean;
  compare_at_until?: number | null;
  sale_ends_at?: number | null;
};

export type SellerProductDetail = SellerProduct & {
  description: string | null;
  hidden: boolean;
  variants: SellerVariant[];
};

export const getSellerProduct = async (
  id: string,
): Promise<SellerProductDetail | null> => {
  try {
    const res = await apiFetch<{ product: SellerProductDetail }>(
      `/store/me/products/${id}`,
      { auth: true },
    );
    return res?.product ?? null;
  } catch {
    return null;
  }
};

export type SellerMoneyHeld = {
  order_id: string;
  display_id: string | number | null;
  created_at: string | null;
  amount: number;
  state: "waiting_on_you" | "waiting_for_buyer" | "on_the_way";
};

export type SellerMoney = {
  available: number;
  escrow_total: number;
  currency_code: string;
  held: SellerMoneyHeld[];
  payouts: { id: string; amount: number; created_at: string | null }[];
};

export const getSellerMoney = async (): Promise<SellerMoney | null> => {
  try {
    const res = await apiFetch<SellerMoney>("/store/me/money", { auth: true });
    return res ?? null;
  } catch {
    return null;
  }
};

export const updateSellerProduct = async (
  id: string,
  patch: {
    hidden?: boolean;
    variants?: {
      id: string;
      in_stock?: boolean;
      price?: number;
      quantity?: number;
      compare_at?: number | null;
      sale_days?: number;
      confirm?: boolean;
    }[];
  },
): Promise<SellerProductDetail | null> => {
  try {
    const res = await apiFetch<{ product: SellerProductDetail }>(
      `/store/me/products/${id}`,
      { auth: true, method: "PATCH", body: patch },
    );
    return res?.product ?? null;
  } catch (e) {
    // guard rejections carry { code, message } — let the caller show them
    if (e instanceof ApiError && e.data?.code) throw e;
    return null;
  }
};

// ---- Seller orders ----

export type SellerOrderBucket = "action" | "progress" | "done";

export type SellerOrderItem = {
  id: string;
  title: string;
  variant: string | null;
  quantity: number;
  thumbnail: string | null;
  unit_price: number | null;
};

export type SellerOrder = {
  id: string;
  display_id?: string | number | null;
  bucket: SellerOrderBucket;
  status: string;
  fulfillment_status?: string | null;
  payment_status?: string | null;
  total: number;
  currency_code: string;
  created_at?: string;
  items: SellerOrderItem[];
  buyer: { name: string; phone: string | null; email: string | null };
};

export type SellerOrdersResponse = {
  orders: SellerOrder[];
  counts: Record<SellerOrderBucket, number>;
};

export const getSellerOrders = async (): Promise<SellerOrdersResponse> => {
  try {
    const res = await apiFetch<SellerOrdersResponse>("/store/me/orders", {
      auth: true,
    });
    return {
      orders: res?.orders ?? [],
      counts: res?.counts ?? { action: 0, progress: 0, done: 0 },
    };
  } catch {
    return { orders: [], counts: { action: 0, progress: 0, done: 0 } };
  }
};

export const applyToBeSeller = async (input: {
  business_name: string;
  what_they_sell: string;
  city: string;
  visit_location?: string;
  preferred_day?: string;
  preferred_slot?: string;
  has_physical_shop?: boolean;
  contact_phone?: string;
}): Promise<{ ok: boolean; message?: string; application?: SellerApplication }> => {
  try {
    const res = await apiFetch<{ application: SellerApplication }>(
      "/store/seller-applications",
      { method: "POST", auth: true, body: input },
    );
    return { ok: true, application: res.application };
  } catch (e) {
    return {
      ok: false,
      message: e instanceof Error ? e.message : "Could not send application",
    };
  }
};

export const cancelSellerApplication = async (): Promise<boolean> => {
  try {
    await apiFetch("/store/seller-applications/cancel", {
      method: "POST",
      auth: true,
    });
    return true;
  } catch {
    return false;
  }
};

export const redeemPoints = async (input?: {
  points?: number;
}): Promise<{
  ok: boolean;
  redeemed?: number;
  balance?: number;
  points?: number;
  message?: string;
}> => {
  try {
    const res = await apiFetch<{
      redeemed?: number;
      balance?: number;
      points?: number;
    }>("/store/wallet/redeem-points", {
      method: "POST",
      auth: true,
      body: input?.points ? { points: input.points } : {},
    });
    return {
      ok: true,
      redeemed: res?.redeemed,
      balance: res?.balance,
      points: res?.points,
    };
  } catch (e) {
    return {
      ok: false,
      message: (e as { message?: string })?.message ?? "Redemption failed",
    };
  }
};
