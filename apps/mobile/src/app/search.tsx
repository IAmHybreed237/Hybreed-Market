import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Line, Path, Polyline, Text as SvgText } from "react-native-svg";
import {
  createAnimatedComponent,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useCart } from "../lib/cart";
import { useT } from "../lib/i18n";
import { shortProductName } from "../lib/product-name";
import { invalidateWishlistCache, useWishlist } from "../lib/wishlist";
import { trackSearch as trackSearchEvent } from "../lib/analytics";
import { getDeviceId } from "../lib/analytics";
import {
  getPersonalizedFeed,
  listProductsByIds,
} from "../lib/data";
import VerifiedBadge from "../components/VerifiedBadge";
import { WhatsAppGate } from "../components/WhatsAppGate";
import { SellPromoCard } from "../components/SellPromoCard";
import { StackTabBar } from "../components/WebTabBar";
import {
  getSecondhandDigest,
  markSecondhandTap,
  matchSecondhand,
  trackPromo,
} from "../lib/promo";
import {
  formatXaf,
  getBestPriceProductIds,
  getFirstOffer,
  getProductById,
  getRegion,
  getSearchFacets,
  getSimilarProducts,
  listCategories,
  searchProducts,
  searchSuggest,
  mediaAsset,
  type Category,
  type Product,
  type SearchFacets,
} from "../lib/data";

const PAGE_SIZE = 24;
const HEADER_BG = "#1D4ED8";
const PAGE_BG = "#F5F5F7";
const BRAND = "#2563EB";
const BRAND_TINT = "#DBEAFE";
const SALE = "#E11D48";
const MUTED = "#6B6B76";
const TEXT = "#1F1F23";

const SORTS = [
  { id: "popular", label: "search.sort_popular" },
  { id: "price_asc", label: "search.sort_price_asc" },
  { id: "price_desc", label: "search.sort_price_desc" },
  { id: "rating", label: "search.sort_rating" },
  { id: "newest", label: "search.sort_newest" },
  { id: "discount", label: "search.sort_discount" },
] as const;

type SortId = (typeof SORTS)[number]["id"];

type Filters = {
  sale: boolean;
  min: number;
  max: number;
  cat: string;
  attrs: Record<string, string[]>;
};

const EMPTY_FILTERS: Filters = {
  sale: false,
  min: 0,
  max: 0,
  cat: "",
  attrs: {},
};

const fmtPrice = (n: number) =>
  `${Math.round(n).toLocaleString("fr-FR").replace(/ /g, " ")} XAF`;

const activeFilterCount = (f: Filters, facetKeys: string[]) => {
  let n = 0;
  if (f.sale) n++;
  if (f.min || f.max) n++;
  if (f.cat) n++;
  n += facetKeys.filter(k => (f.attrs[k] || []).length > 0).length;
  return n;
};

// ---- client-side view for similar-items mode ----

const variantPrice = (v?: Product["variants"] extends (infer T)[] | undefined ? T : never) =>
  v?.calculated_price?.calculated_amount ??
  v?.prices?.find(pr => String(pr.currency_code || "").toLowerCase() === "xaf")
    ?.amount ??
  null;

const productMinPrice = (p: Product): number | null => {
  const prices = (p.variants ?? [])
    .map(variantPrice)
    .filter((n): n is number => n != null);
  return prices.length ? Math.min(...prices) : null;
};

const productComparePrice = (p: Product): number | null => {
  for (const v of p.variants ?? []) {
    const calc = v.calculated_price?.calculated_amount;
    const orig = v.calculated_price?.original_amount;
    if (calc != null && orig != null && orig > calc) return orig;
  }
  return null;
};

const isSaleProduct = (p: Product): boolean =>
  p.metadata?.sale === true ||
  String(p.metadata?.badge ?? "").trim().toUpperCase() === "SALE" ||
  productComparePrice(p) != null;

const discountPctOf = (p: Product): number => {
  const price = productMinPrice(p);
  const orig = productComparePrice(p);
  return price != null && orig != null && orig > price
    ? Math.round((1 - price / orig) * 100)
    : 0;
};

const applySimilarView = (
  base: Product[],
  sort: SortId,
  filters: Filters,
): Product[] => {
  let list = base;

  if (filters.sale) list = list.filter(isSaleProduct);
  if (filters.min || filters.max) {
    list = list.filter(p => {
      const pr = productMinPrice(p);
      return (
        pr != null &&
        (!filters.min || pr >= filters.min) &&
        (!filters.max || pr <= filters.max)
      );
    });
  }
  if (filters.cat) {
    list = list.filter(p =>
      (p.categories ?? []).some(c => c.id === filters.cat),
    );
  }
  for (const [key, vals] of Object.entries(filters.attrs)) {
    if (!vals?.length) continue;
    list = list.filter(p =>
      (p.attribute_values ?? []).some(
        av => av.attribute?.handle === key && vals.includes(String(av.value)),
      ),
    );
  }

  const byPriceAsc = (a: Product, b: Product) =>
    (productMinPrice(a) ?? Infinity) - (productMinPrice(b) ?? Infinity);
  const byPriceDesc = (a: Product, b: Product) =>
    (productMinPrice(b) ?? -Infinity) - (productMinPrice(a) ?? -Infinity);
  const byNewest = (a: Product, b: Product) =>
    new Date(b.created_at ?? 0).getTime() - new Date(a.created_at ?? 0).getTime();
  const byDiscount = (a: Product, b: Product) =>
    discountPctOf(b) - discountPctOf(a);
  const byRating = (a: Product, b: Product) =>
    (b.metadata?.rating ?? -1) - (a.metadata?.rating ?? -1);

  switch (sort) {
    case "price_asc":
      return [...list].sort(byPriceAsc);
    case "price_desc":
      return [...list].sort(byPriceDesc);
    case "newest":
      return [...list].sort(byNewest);
    case "discount":
      return [...list].sort(byDiscount);
    case "rating":
      return [...list].sort(byRating);
    default:
      return list;
  }
};

// ---- icons ----

const strokeIcon = {
  fill: "none",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const BackGlyph = () => (
  <Svg width={28} height={28} viewBox="0 0 24 24" {...strokeIcon}>
    <Polyline points="15 18 9 12 15 6" stroke="#fff" strokeWidth={2} />
  </Svg>
);

const SortGlyph = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" {...strokeIcon}>
    <Path d="M7 4v13" stroke="#fff" strokeWidth={1.9} />
    <Path d="M4 14l3 3 3-3" stroke="#fff" strokeWidth={1.9} />
    <Path d="M17 20V7" stroke="#fff" strokeWidth={1.9} />
    <Path d="M14 10l3-3 3 3" stroke="#fff" strokeWidth={1.9} />
  </Svg>
);

const FilterGlyph = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" {...strokeIcon}>
    <Line x1={4} y1={7} x2={20} y2={7} stroke="#fff" strokeWidth={1.9} />
    <Circle cx={9} cy={7} r={2} fill={HEADER_BG} stroke="none" />
    <Line x1={4} y1={12} x2={20} y2={12} stroke="#fff" strokeWidth={1.9} />
    <Circle cx={15} cy={12} r={2} fill={HEADER_BG} stroke="none" />
    <Line x1={4} y1={17} x2={20} y2={17} stroke="#fff" strokeWidth={1.9} />
    <Circle cx={7} cy={17} r={2} fill={HEADER_BG} stroke="none" />
  </Svg>
);

const SearchGlyph = ({ color = "rgba(255,255,255,0.65)", size = 22 }: { color?: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...strokeIcon}>
    <Circle cx={11} cy={11} r={7} stroke={color} strokeWidth={1.8} />
    <Line x1={21} y1={21} x2={16.5} y2={16.5} stroke={color} strokeWidth={1.8} />
  </Svg>
);

const ClearGlyph = () => (
  <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
    <Line x1={6} y1={6} x2={18} y2={18} stroke={TEXT} strokeWidth={3} strokeLinecap="round" />
    <Line x1={18} y1={6} x2={6} y2={18} stroke={TEXT} strokeWidth={3} strokeLinecap="round" />
  </Svg>
);

const ChevronDown = () => (
  <Svg width={14} height={14} viewBox="0 0 24 24" {...strokeIcon}>
    <Polyline points="6 9 12 15 18 9" stroke={MUTED} strokeWidth={2} />
  </Svg>
);

const PercentBadge = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24">
    <Path
      d="M12 2l1.8 3.6L18 4l-.7 3.4L21 9l-3.2 1.9.4 3.6-3-1.7L12 17l-3.2-3.2-3 1.7.4-3.6L3 9l3.7-1.6L6 4l4.2.6z"
      fill={SALE}
      transform="scale(0.92) translate(1,1)"
    />
    <SvgText
      x={12}
      y={15.5}
      textAnchor="middle"
      fontSize={9}
      fontWeight="700"
      fill="#fff"
    >
      %
    </SvgText>
  </Svg>
);

const HeartIcon = ({ filled }: { filled: boolean }) => (
  <Svg width={26} height={26} viewBox="0 0 24 24" fill={filled ? "#EF4444" : "none"}>
    <Path
      d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"
      stroke={filled ? "#EF4444" : "#fff"}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const FindSimilarIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
    <Circle cx={10} cy={10} r={6} stroke="#fff" strokeWidth={1.8} />
    <Circle cx={15} cy={15} r={6} stroke="#fff" strokeWidth={1.8} opacity={0.85} />
    <Path
      d="M18.5 4.5l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1-2.1-.9 2.1-.9z"
      fill="#fff"
    />
  </Svg>
);

const StarIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24">
    <Path
      d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
      fill="#F59E0B"
    />
  </Svg>
);

const walletIcon = require("../../assets/img/wallet-icon.png");
const cartIcon = require("../../assets/img/cart-icon.png");

// ---- Search result card (port of SearchResultCard) ----

const SearchResultCard = ({
  p,
  best,
  cardWidth,
  regionId,
}: {
  p: Product;
  best: boolean;
  cardWidth: number;
  regionId: string | null;
}) => {
  const { cart, addItem, updateQuantity, refresh } = useCart();
  const { liked, toggle: toggleLike } = useWishlist(p.id);
  const t = useT();
  const [likeGate, setLikeGate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [slide, setSlide] = useState(0);
  const [loaded, setLoaded] = useState(false);

  const images = (
    (p.images?.map(i => i.url).filter(Boolean).length
      ? p.images.map(i => i.url)
      : [p.thumbnail]
    ).filter((u): u is string => Boolean(u)) || []
  ).map((u) => mediaAsset(u, "card") as string);

  const v = p.variants?.[0];
  const price =
    v?.calculated_price?.calculated_amount ??
    v?.prices?.find(pr => String(pr.currency_code || "").toLowerCase() === "xaf")
      ?.amount;
  const orig = v?.calculated_price?.original_amount;
  const compare = orig != null && price != null && orig > price ? orig : null;
  const discounted = Boolean(compare);
  const onSale =
    p.metadata?.sale === true ||
    String(p.metadata?.badge ?? "").trim().toUpperCase() === "SALE";
  const discountPct =
    discounted && price != null && compare != null && compare > 0
      ? Math.round((1 - price / compare) * 100)
      : null;
  const priceColor = onSale ? SALE : discounted ? BRAND : TEXT;
  const walletColor = onSale ? SALE : BRAND;
  const seller = p.seller?.name || t("mpc.seller_fallback");
  const verified = p.seller?.is_premium === true;
  const rating = p.metadata?.rating ?? null;
  const ratingCount = p.metadata?.reviews ?? null;

  const line = (cart?.items || []).find(
    i =>
      i.product_id === p.id ||
      i.product?.id === p.id ||
      i.offer?.product_id === p.id,
  );
  const qty = line?.quantity ?? 0;

  const badges: { label: string; bg: string; fg: string }[] = [];
  if (onSale) badges.push({ label: t("mpc.sale_badge"), bg: SALE, fg: "#fff" });
  else if (discounted && discountPct)
    badges.push({ label: `-${discountPct}%`, bg: BRAND_TINT, fg: BRAND });
  else if (best) badges.push({ label: t("mpc.best_price_badge"), bg: "#ECFDF5", fg: "#059669" });

  const imgH = cardWidth * (4 / 3);

  const add = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (qty > 0 && line?.id) {
        await updateQuantity(line.id, qty + 1);
      } else {
        const offer = await getFirstOffer({ productId: p.id, regionId: regionId ?? undefined });
        if (!offer?.id) return;
        await addItem(offer.id, 1);
      }
      await refresh();
    } catch {
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, { width: cardWidth }]}>
      {/* image */}
      <View style={[styles.cardImage, { height: imgH }]}>
        <ScrollView
          horizontal
          pagingEnabled
          snapToInterval={cardWidth}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          decelerationRate="fast"
          onScroll={e => {
            const idx = Math.round(
              e.nativeEvent.contentOffset.x / cardWidth,
            );
            setSlide(prev => (prev === idx ? prev : idx));
          }}
          onMomentumScrollEnd={e =>
            setSlide(Math.round(e.nativeEvent.contentOffset.x / cardWidth))
          }
          style={StyleSheet.absoluteFill}
        >
          {images.length ? (
            images.map((src, i) => (
              <Pressable
                key={i}
                style={{ width: cardWidth, height: imgH }}
                onPress={() => router.push(`/product/${p.handle}`)}
              >
                {!loaded && i === 0 && <View style={styles.imgSkeleton} />}
                <Image
                  source={{ uri: src }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  onLoad={i === 0 ? () => setLoaded(true) : undefined}
                />
              </Pressable>
            ))
          ) : (
            <Pressable
              style={[styles.noImage, { width: cardWidth, height: imgH }]}
              onPress={() => router.push(`/product/${p.handle}`)}
            />
          )}
        </ScrollView>

        <Pressable
          style={[styles.cardOverlayBtn, { top: 12, left: 12 }]}
          onPress={() =>
            router.push({ pathname: "/search", params: { q: p.title || "" } })
          }
          hitSlop={6}
        >
          <FindSimilarIcon />
        </Pressable>
        <Pressable
          style={[styles.cardOverlayBtn, { top: 12, right: 12 }]}
          onPress={() => {
            void toggleLike().then(ok => {
              if (!ok) setLikeGate(true);
            });
          }}
          hitSlop={6}
        >
          <HeartIcon filled={liked} />
        </Pressable>

        <View style={styles.badgeCol} pointerEvents="none">
          {badges.slice(0, 2).map(b => (
            <View key={b.label} style={[styles.cardBadge, { backgroundColor: b.bg }]}>
              <Text style={[styles.cardBadgeText, { color: b.fg }]} numberOfLines={1}>
                {b.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* pager dots */}
      {images.length > 1 && (
        <View style={styles.dotsRow}>
          {images.slice(0, 5).map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                i === slide ? styles.dotActive : styles.dotInactive,
              ]}
            />
          ))}
        </View>
      )}

      {/* text block */}
      <Pressable
        style={styles.cardText}
        onPress={() => router.push(`/product/${p.handle}`)}
      >
        <View style={styles.priceRow}>
          <Image
            source={walletIcon}
            style={styles.walletIcon}
            tintColor={walletColor}
            contentFit="contain"
          />
          <View>
            <Text style={[styles.priceText, { color: priceColor }]}>
              {price != null ? formatXaf(price) : "-"}
            </Text>
            {discounted && compare != null && (
              <Text style={styles.compareText} numberOfLines={1}>
                {formatXaf(compare)}
              </Text>
            )}
          </View>
        </View>
        <View style={styles.sellerRow}>
          {verified && <VerifiedBadge size={14} />}
          <Text style={styles.sellerText} numberOfLines={1}>
            {seller}
          </Text>
        </View>
        <Text style={styles.titleText} numberOfLines={1}>
          {shortProductName(p.title)}
        </Text>
        {rating != null && (
          <View style={styles.ratingRow}>
            <StarIcon />
            <Text style={styles.ratingNum}>{rating}</Text>
            {ratingCount != null && (
              <>
                <Text style={styles.ratingSep}> · </Text>
                <Text style={styles.ratingCount} numberOfLines={1}>
                  {t("pdp.review_count", { count: ratingCount })}
                </Text>
              </>
            )}
          </View>
        )}
      </Pressable>

      {/* cart pill + qty badge */}
      <View style={styles.cartWrap}>
        <View>
          <Pressable
            style={[styles.cartPill, busy && { opacity: 0.6 }]}
            onPress={add}
            disabled={busy}
          >
            <Image
              source={cartIcon}
              style={styles.cartIconImg}
              contentFit="contain"
            />
            <Text style={styles.cartPillText}>{t("mpc.tomorrow")}</Text>
          </Pressable>
          {qty > 0 && (
            <View style={styles.cartBadge} pointerEvents="none">
              <Text style={styles.cartBadgeText}>
                {qty > 99 ? "99+" : qty}
              </Text>
            </View>
          )}
        </View>
      </View>

      {likeGate && (
        <WhatsAppGate
          visible
          reason={t("mpc.gate_reason")}
          onClose={() => setLikeGate(false)}
          onDone={() => {
            setLikeGate(false);
            invalidateWishlistCache();
            void toggleLike();
          }}
        />
      )}
    </View>
  );
};

// ---- bottom sheet (port of web Sheet) ----

const SheetPanel = createAnimatedComponent(View as any);

const Sheet = ({
  visible,
  onClose,
  tall,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  tall?: boolean;
  children: React.ReactNode;
}) => {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const ty = useSharedValue(height);

  useEffect(() => {
    if (visible) {
      ty.value = withTiming(0, {
        duration: 280,
        easing: Easing.bezier(0.32, 0.72, 0, 1),
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: ty.value }],
  }));

  return (
    <Modal
      transparent
      animationType="none"
      visible={visible}
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <View style={sheetStyles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <SheetPanel
          style={[
            sheetStyles.panel,
            tall && { maxHeight: height * 0.75 },
            { paddingBottom: Math.max(insets.bottom, 16) },
            anim,
          ]}
        >
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={sheetStyles.handle} />
            {children}
          </ScrollView>
        </SheetPanel>
      </View>
    </Modal>
  );
};

const FilterChip = ({
  active,
  label,
  icon,
  onClick,
  onClear,
}: {
  active: boolean;
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  onClear?: () => void;
}) => (
  <View
    style={[
      styles.chip,
      active && styles.chipActive,
    ]}
  >
    <Pressable style={styles.chipMain} onPress={onClick}>
      {icon}
      <Text style={[styles.chipText, active && styles.chipTextActive]} numberOfLines={1}>
        {label}
      </Text>
      {!active && <ChevronDown />}
    </Pressable>
    {active && onClear && (
      <Pressable onPress={onClear} hitSlop={6} style={styles.chipClear}>
        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
          <Line x1={6} y1={6} x2={18} y2={18} stroke={BRAND} strokeWidth={2.5} strokeLinecap="round" />
          <Line x1={18} y1={6} x2={6} y2={18} stroke={BRAND} strokeWidth={2.5} strokeLinecap="round" />
        </Svg>
      </Pressable>
    )}
  </View>
);

const FilterGroup = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <View style={styles.filterGroup}>
    <Text style={styles.filterGroupTitle}>{title}</Text>
    {children}
  </View>
);

const Toggle = ({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) => (
  <Pressable
    onPress={() => onChange(!on)}
    style={[styles.toggle, on ? styles.toggleOn : styles.toggleOff]}
  >
    <View style={[styles.toggleKnob, on && styles.toggleKnobOn]} />
  </Pressable>
);

// ---- Screen ----

export default function SearchScreen() {
  const params = useLocalSearchParams<{ q?: string; similar?: string; max?: string }>();
  const qParam = typeof params.q === "string" ? params.q : "";
  const similarParam = typeof params.similar === "string" ? params.similar : "";
  const maxParam = Number(params.max) || 0;
  // remount on q/similar change so all filter/search state resets like the web page
  return (
    <SearchScreenInner
      key={`${qParam}|${similarParam}|${maxParam}`}
      initialQ={qParam}
      similarId={similarParam || null}
      initialMax={maxParam}
    />
  );
}

function SearchScreenInner({
  initialQ,
  similarId,
  initialMax,
}: {
  initialQ: string;
  similarId: string | null;
  initialMax?: number;
}) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [q, setQ] = useState(initialQ);
  const [sort, setSort] = useState<SortId>("popular");
  const [filters, setFilters] = useState<Filters>(() =>
    initialMax ? { ...EMPTY_FILTERS, max: initialMax } : EMPTY_FILTERS,
  );
  const [products, setProducts] = useState<Product[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [related, setRelated] = useState<string[]>([]);
  const [facets, setFacets] = useState<SearchFacets>({ attributes: {} });
  const [categories, setCategories] = useState<Category[]>([]);
  const [bestIds, setBestIds] = useState<Set<string>>(new Set());
  const [regionId, setRegionId] = useState<string | null>(null);
  const [sortSheet, setSortSheet] = useState(false);
  const [filterSheet, setFilterSheet] = useState(false);
  const [similarTitle, setSimilarTitle] = useState<string | null>(null);
  const [similarBase, setSimilarBase] = useState<{
    id: string;
    list: Product[];
  } | null>(null);
  const [shPool, setShPool] = useState<Product[]>([]);

  const goBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)");
  }, []);

  const stateRef = useRef({ q, sort, filters, regionId, similarId });
  useEffect(() => {
    stateRef.current = { q, sort, filters, regionId, similarId };
  });

  const facetEntries = useMemo(
    () => Object.entries(facets.attributes || {}),
    [facets],
  );
  const facetKeys = useMemo(() => facetEntries.map(([k]) => k), [facetEntries]);
  const filterCount = activeFilterCount(filters, facetKeys);

  const categoryOptions = useMemo(
    () => categories.filter(c => c?.id && c?.name).map(c => ({ id: c.id, name: c.name })),
    [categories],
  );

  // one-time: region, facets, categories
  useEffect(() => {
    let alive = true;
    (async () => {
      const [region, f, cats] = await Promise.all([
        getRegion(),
        getSearchFacets(),
        listCategories(),
      ]);
      if (!alive) return;
      setFacets(f);
      setCategories(cats);
      if (region) {
        setRegionId(region.id);
        // secondhand pool feeds the promo card — failure just hides the
        // buyer-mode variant
        getSecondhandDigest(region.id)
          .then(d => alive && setShPool(d.items))
          .catch(() => {});
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  const fetchPage = useCallback(
    async (p: number, append: boolean) => {
      const {
        q: qq,
        sort: ss,
        filters: ff,
        regionId: rid,
        similarId: sid,
      } = stateRef.current;
      if (!rid || sid) return;
      setLoading(true);
      setError(false);
      try {
        // browse mode: no query text → the catalog is pure discovery, so
        // order by the user's personalized ranking. Typed queries keep
        // relevance-first ordering — that's what search is for.
        const isBrowse = !qq?.trim();
        if (isBrowse && !append && !ss && !ff.cat) {
          const deviceId = await getDeviceId();
          const feed = await getPersonalizedFeed({
            limit: PAGE_SIZE * 2,
            regionId: rid,
            seed: 1,
            deviceId,
          });
          if (feed && feed.ids.length) {
            const products = await listProductsByIds({
              ids: feed.ids,
              regionId: rid,
            });
            const page = products.slice(0, PAGE_SIZE);
            setProducts(prev => (append ? [...prev, ...page] : page));
            setCount(feed.ids.length);
            setPage(p);
            getBestPriceProductIds({ products: page, regionId: rid })
              .then(ids2 => setBestIds(prev => new Set([...prev, ...ids2])))
              .catch(() => {});
            return;
          }
        }
        if (qq?.trim() && !append) trackSearchEvent(qq);
        const res = await searchProducts({
          query: qq || undefined,
          regionId: rid,
          categoryId: ff.cat || undefined,
          attributes: Object.keys(ff.attrs).length ? ff.attrs : undefined,
          offset: (p - 1) * PAGE_SIZE,
          limit: PAGE_SIZE,
          sortBy: ss,
          sale: ff.sale || undefined,
          minPrice: ff.min || undefined,
          maxPrice: ff.max || undefined,
        });
        setProducts(prev =>
          append ? [...prev, ...res.products] : res.products,
        );
        setCount(res.count);
        setPage(p);
        getBestPriceProductIds({ products: res.products, regionId: rid })
          .then(ids =>
            setBestIds(prev => new Set([...prev, ...ids])),
          )
          .catch(() => {});
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // refetch page 1 when query/sort/filters change
  const filtersKey = JSON.stringify({ sort, filters });
  useEffect(() => {
    if (!regionId || similarId) return;
    fetchPage(1, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, filtersKey, regionId, similarId]);

  // similar-items mode: score products against the source product instead of
  // running a text search (same logic as the PDP "Others are buying" rail)
  useEffect(() => {
    if (!regionId || !similarId) return;
    let alive = true;
    (async () => {
      setLoading(true);
      setError(false);
      try {
        const prod = await getProductById(similarId, regionId);
        if (!alive) return;
        if (!prod) {
          setError(true);
          setLoading(false);
          return;
        }
        setSimilarTitle(prod.title);
        const list = await getSimilarProducts(prod, regionId, 48);
        if (!alive) return;
        setSimilarBase({ id: similarId, list });
        getBestPriceProductIds({ products: list, regionId })
          .then(ids =>
            setBestIds(prev => new Set([...prev, ...ids])),
          )
          .catch(() => {});
      } catch {
        if (alive) setError(true);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [regionId, similarId]);

  // similar mode: sort/filters apply client-side on the scored list
  const shownProducts = useMemo(
    () =>
      similarId && similarBase?.id === similarId
        ? applySimilarView(similarBase.list, sort, filters)
        : products,
    [similarId, similarBase, sort, filters, products],
  );
  const shownCount =
    similarId && similarBase?.id === similarId ? shownProducts.length : count;

  const cardWidth = (width - 8 - 2) / 2;

  // ---- sell-promo card ----
  // context = the query (or the similar product's title) + active category
  // filter. Secondhand matches for that context flip the card into buyer
  // mode ("cheaper used → see them"); no matches keeps seller mode.
  const promoTerm = (similarId ? similarTitle ?? "" : q).trim();
  const shMatches = useMemo(() => {
    const hasCtx = promoTerm.length > 0 || Boolean(filters.cat);
    if (!hasCtx || shPool.length === 0) return [];
    return matchSecondhand(shPool, {
      query: promoTerm || undefined,
      categoryIds: filters.cat ? [filters.cat] : undefined,
    });
  }, [shPool, promoTerm, filters.cat]);

  const promoHref = useMemo(() => {
    const params: Record<string, string> = {};
    if (promoTerm) params.q = promoTerm;
    if (filters.cat) params.cat = filters.cat;
    return {
      pathname: "/catalog/secondhand" as never,
      params: params as never,
    };
  }, [promoTerm, filters.cat]);

  const promoCard = useMemo(() => {
    const go = (to: "results" | "sell", mode: "buyer" | "seller") => () => {
      void markSecondhandTap();
      trackPromo("search", mode, "tap");
      router.push(
        (to === "results" ? promoHref : "/catalog/secondhand/sell") as never,
      );
    };

    if (shMatches.length > 0) {
      const prices = shMatches
        .map(productMinPrice)
        .filter((n): n is number => n != null);
      const min = prices.length ? Math.min(...prices) : null;
      return (
        <SellPromoCard
          width={cardWidth}
          title={t("search.cheaper_sh")}
          subtitle={
            min != null
              ? t("search.sh_from", { count: shMatches.length, price: fmtPrice(min) })
              : t("search.sh_waiting", { count: shMatches.length })
          }
          cta={t("pdp.view")}
          onPress={go("results", "buyer")}
        />
      );
    }
    // seller mode — copy follows the context the match failed against
    const catName = filters.cat
      ? categoryOptions.find(c => c.id === filters.cat)?.name
      : null;
    const copy = similarId
      ? { t: t("pdp.have_one"), s: t("search.sell_yours_free") }
      : promoTerm
        ? { t: t("search.sell_yours_instead"), s: t("search.someone_searching") }
        : catName
          ? { t: t("search.got_cat", { cat: catName }), s: t("search.list_free") }
          : { t: t("search.sell_sh"), s: t("search.second_life") };
    return (
      <SellPromoCard
        width={cardWidth}
        title={copy.t}
        subtitle={copy.s}
        onPress={go("sell", "seller")}
      />
    );
  }, [shMatches, cardWidth, promoTerm, filters.cat, categoryOptions, similarId, promoHref, t]);

  // promo impression — fires when the card's mode/context actually changes,
  // not on every render
  const promoMode = shMatches.length > 0 ? "buyer" : "seller";
  useEffect(() => {
    if (shownProducts.length > 0) {
      trackPromo("search", promoMode, "impression");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [promoMode, promoTerm, filters.cat, similarId, shownProducts.length]);

  // promo sentinel sits at grid index 3 (row 2 right), same slot as the
  // secondhand page's own card
  const PROMO_ID = "__sellpromo__";
  const gridData = useMemo(() => {
    if (shownProducts.length === 0) return shownProducts;
    const arr = [...shownProducts];
    arr.splice(Math.min(3, arr.length), 0, { id: PROMO_ID } as Product);
    return arr;
  }, [shownProducts]);

  // refinement chips: categories + attribute values present in the result
  // pool — tapping one narrows the current results rather than launching a
  // new full-title query. Active selections are excluded.
  type RefineChip =
    | { kind: "cat"; id: string; label: string }
    | { kind: "attr"; handle: string; value: string; label: string };

  const refineChips = useMemo<RefineChip[]>(() => {
    const pool = similarId ? (similarBase?.list ?? []) : products;
    const catCounts = new Map<string, { name: string; n: number }>();
    const attrCounts = new Map<string, Map<string, number>>();
    for (const p of pool) {
      for (const c of p.categories ?? []) {
        if (!c?.id || !c?.name || c.id === filters.cat) continue;
        const e = catCounts.get(c.id) ?? { name: c.name, n: 0 };
        e.n += 1;
        catCounts.set(c.id, e);
      }
      for (const av of p.attribute_values ?? []) {
        const handle = av.attribute?.handle;
        const value = String(av.value ?? "").trim();
        if (!handle || !value) continue;
        if ((filters.attrs[handle] ?? []).includes(value)) continue;
        const m = attrCounts.get(handle) ?? new Map<string, number>();
        m.set(value, (m.get(value) ?? 0) + 1);
        attrCounts.set(handle, m);
      }
    }
    const cats: RefineChip[] = [...catCounts.entries()]
      .sort((a, b) => b[1].n - a[1].n)
      .slice(0, 4)
      .map(([id, v]) => ({ kind: "cat", id, label: v.name }));
    const attrs: RefineChip[] = [...attrCounts.entries()]
      .flatMap(([handle, m]) =>
        [...m.entries()].map(([value, n]) => ({ handle, value, n })),
      )
      .sort((a, b) => b.n - a.n)
      .slice(0, 6)
      .map(a => ({ kind: "attr", handle: a.handle, value: a.value, label: a.value }));
    return [...cats, ...attrs];
  }, [products, similarId, similarBase, filters]);

  // related searches (web: suggest titles, 300ms debounce)
  useEffect(() => {
    const term = q.trim();
    const t = setTimeout(() => {
      if (!term) {
        setRelated([]);
        return;
      }
      searchSuggest(term)
        .then(list =>
          setRelated(list.map(s => s.title).filter(Boolean).slice(0, 10)),
        )
        .catch(() => setRelated([]));
    }, term ? 300 : 0);
    return () => clearTimeout(t);
  }, [q]);

  const applySort = (id: SortId) => {
    setSort(id);
    setSortSheet(false);
  };

  const applyFilters = (next: Filters) => {
    setFilters(next);
    setFilterSheet(false);
  };

  const resetFilters = () => applyFilters(EMPTY_FILTERS);

  const relatedChip = (term: string) => {
    setQ(term);
    setFilters(EMPTY_FILTERS);
    router.setParams({ q: term });
  };

  const applyRefine = (chip: RefineChip) => {
    if (chip.kind === "cat") {
      applyFilters({ ...filters, cat: chip.id });
      return;
    }
    const cur = filters.attrs[chip.handle] ?? [];
    if (cur.includes(chip.value)) return;
    applyFilters({
      ...filters,
      attrs: { ...filters.attrs, [chip.handle]: [...cur, chip.value] },
    });
  };

  const openSearchInput = () => router.push("/search-input");

  const totalPages = Math.ceil(count / PAGE_SIZE) || 1;

  const onEndReached = () => {
    if (similarId) return;
    if (!loading && page < totalPages) fetchPage(page + 1, true);
  };

  const skeletons = (
    <View style={styles.skelGrid}>
      {Array.from({ length: 6 }).map((_, i) => (
        <View key={i} style={[styles.skelCard, { width: cardWidth }]}>
          <View style={[styles.skelImg, { height: cardWidth * (4 / 3) }]} />
          <View style={styles.skelLines}>
            <View style={[styles.skelLine, { width: "66%" }]} />
            <View style={[styles.skelLine, { width: "50%" }]} />
            <View style={[styles.skelLine, { width: "75%" }]} />
            <View style={[styles.skelLine, { width: "33%" }]} />
            <View style={styles.skelPill} />
          </View>
        </View>
      ))}
    </View>
  );

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      {/* A. blue header block */}
      <View style={[styles.headerBlock, { paddingTop: insets.top }]}>
        <View style={styles.headerRow}>
          <Pressable
            onPress={goBack}
            hitSlop={8}
            style={styles.headerBtn}
            accessibilityLabel={t("shared.back")}
          >
            <BackGlyph />
          </Pressable>
          <Text style={styles.headerTitle}>
            {similarId ? t("search.similar_items") : t("search.title")}
          </Text>
          <View style={styles.headerRight}>
            <Pressable
              onPress={() => setSortSheet(true)}
              style={styles.headerBtn}
              accessibilityLabel={t("srch.sort")}
            >
              <SortGlyph />
              {sort !== "popular" && <View style={styles.sortDot} />}
            </Pressable>
            <Pressable
              onPress={() => setFilterSheet(true)}
              style={styles.headerBtn}
              accessibilityLabel={t("srch.filters")}
            >
              <FilterGlyph />
              {filterCount > 0 && (
                <View style={styles.filterBadge}>
                  <Text style={styles.filterBadgeText}>{filterCount}</Text>
                </View>
              )}
            </Pressable>
          </View>
        </View>

        {/* search field — hidden in similar-items mode */}
        {!similarId && (
          <Pressable style={styles.searchField} onPress={openSearchInput}>
            <SearchGlyph />
            <Text style={styles.searchFieldText} numberOfLines={1}>
              {q || t("search.title")}
            </Text>
            {q ? (
              <Pressable
                onPress={openSearchInput}
                hitSlop={8}
                style={styles.clearWrap}
              >
                <View style={styles.clearCircle}>
                  <ClearGlyph />
                </View>
              </Pressable>
            ) : null}
          </Pressable>
        )}
      </View>

      {/* D. product grid (pill rows live in the list header so they scroll away) */}
      <FlatList
        key={cardWidth.toFixed(1)}
        data={gridData}
        keyExtractor={p => p.id}
        numColumns={2}
        columnWrapperStyle={{ gap: 2 }}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        contentContainerStyle={styles.listContent}
        onEndReached={onEndReached}
        onEndReachedThreshold={0.6}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <>
            {/* refine chips — scrolls away with the grid (not in similar mode) */}
            {!similarId && refineChips.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.relatedRow}
                style={styles.relatedScroll}
              >
                {refineChips.map(c => (
                  <Pressable
                    key={
                      c.kind === "cat"
                        ? `cat-${c.id}`
                        : `${c.handle}-${c.value}`
                    }
                    style={styles.relatedChip}
                    onPress={() => applyRefine(c)}
                  >
                    <Text style={styles.relatedChipText} numberOfLines={1}>
                      {c.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}

            {/* filter chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chipsRow}
              style={styles.chipsScroll}
            >
              <FilterChip
                active={filters.sale}
                label={t("search.chip_sale")}
                icon={<PercentBadge />}
                onClick={() =>
                  applyFilters({ ...filters, sale: !filters.sale })
                }
                onClear={() => applyFilters({ ...filters, sale: false })}
              />
              <FilterChip
                active={Boolean(filters.min || filters.max)}
                label={
                  filters.min || filters.max
                    ? t("search.chip_price_range", {
                        min: filters.min ? fmtPrice(filters.min) : "0",
                        max: filters.max ? fmtPrice(filters.max) : "∞",
                      })
                    : t("search.chip_price")
                }
                onClick={() => setFilterSheet(true)}
                onClear={() =>
                  applyFilters({ ...filters, min: 0, max: 0 })
                }
              />
              <FilterChip
                active={Boolean(filters.cat)}
                label={
                  filters.cat
                    ? t("search.chip_category_selected", {
                        name:
                          categoryOptions.find(c => c.id === filters.cat)?.name ||
                          t("search.chip_selected"),
                      })
                    : t("search.chip_category")
                }
                onClick={() => setFilterSheet(true)}
                onClear={() => applyFilters({ ...filters, cat: "" })}
              />
              {facetEntries.map(([key]) => {
                const vals = filters.attrs[key] || [];
                const active = vals.length > 0;
                return (
                  <FilterChip
                    key={key}
                    active={active}
                    label={
                      active
                        ? `${key}: ${vals.join(", ")}`
                        : key.charAt(0).toUpperCase() + key.slice(1)
                    }
                    onClick={() => setFilterSheet(true)}
                    onClear={() =>
                      applyFilters({
                        ...filters,
                        attrs: { ...filters.attrs, [key]: [] },
                      })
                    }
                  />
                );
              })}
            </ScrollView>

            <View style={{ marginTop: 8 }}>
              {error && shownProducts.length === 0 ? (
                <View style={styles.stateWrap}>
                  <Text style={styles.stateText}>{t("search.error")}</Text>
                  <Pressable
                    style={styles.retryBtn}
                    onPress={() => fetchPage(1, false)}
                  >
                    <Text style={styles.retryText}>{t("search.try_again")}</Text>
                  </Pressable>
                </View>
              ) : loading && shownProducts.length === 0 ? (
                skeletons
              ) : null}
            </View>
          </>
        }
        ListEmptyComponent={
          !loading && !error && shownProducts.length === 0 && (q || similarId) ? (
            <View style={styles.emptyWrap}>
              <SearchGlyph color="#C7C7D1" size={72} />
              <Text style={styles.emptyTitle}>
                {similarId
                  ? t("pdp.no_similar")
                  : t("search.nothing_found", { q })}
              </Text>
              {!similarId && (
                <Text style={styles.emptySub}>
                  {t("search.empty_hint")}
                </Text>
              )}
              {filterCount > 0 && (
                <Pressable style={styles.retryBtn} onPress={resetFilters}>
                  <Text style={styles.retryText}>{t("search.reset_filters")}</Text>
                </Pressable>
              )}
              {related.length > 0 && (
                <View style={styles.popularWrap}>
                  <Text style={styles.popularLabel}>{t("search.popular_searches")}</Text>
                  <View style={styles.popularChips}>
                    {related.slice(0, 8).map(r => (
                      <Pressable
                        key={r}
                        style={styles.popularChip}
                        onPress={() => relatedChip(r)}
                      >
                        <Text style={styles.popularChipText}>{r}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
              {/* empty-state promo: secondhand has it → route them over;
                  nothing anywhere → recruit the listing */}
              <View style={{ marginTop: 24 }}>
                {shMatches.length > 0 ? (
                  <SellPromoCard
                    width={cardWidth}
                    title={t("search.sh_found_title")}
                    subtitle={
                      shMatches.length === 1
                        ? t("search.sh_match_one", { count: shMatches.length })
                        : t("search.sh_matches_other", { count: shMatches.length })
                    }
                    cta={t("pdp.view")}
                    onPress={() => router.push(promoHref as never)}
                  />
                ) : (
                  <SellPromoCard
                    width={cardWidth}
                    title={t("search.cant_find")}
                    subtitle={t("search.first_list")}
                    onPress={() =>
                      router.push("/catalog/secondhand/sell" as never)
                    }
                  />
                )}
              </View>
            </View>
          ) : undefined
        }
        renderItem={({ item }) =>
          item.id === PROMO_ID ? (
            promoCard
          ) : (
            <SearchResultCard
              p={item}
              best={bestIds.has(item.id)}
              cardWidth={cardWidth}
              regionId={regionId}
            />
          )
        }
        ListFooterComponent={
          loading && shownProducts.length > 0 ? skeletons : <View style={{ height: 24 }} />
        }
      />

      {/* footer nav — same as every other stack page */}
      <StackTabBar />

      {/* sort bottom sheet */}
      <Sheet visible={sortSheet} onClose={() => setSortSheet(false)}>
        <Text style={styles.sheetTitle}>{t("search.sort_by")}</Text>
        {SORTS.map(s => (
          <Pressable
            key={s.id}
            style={styles.sortRow}
            onPress={() => applySort(s.id as SortId)}
          >
            <View
              style={[
                styles.radio,
                sort === s.id ? styles.radioActive : styles.radioInactive,
              ]}
            >
              {sort === s.id && <View style={styles.radioDot} />}
            </View>
            <Text
              style={[
                styles.sortLabel,
                sort === s.id && styles.sortLabelActive,
              ]}
            >
              {t(s.label)}
            </Text>
          </Pressable>
        ))}
      </Sheet>

      {/* filter bottom sheet */}
      <Sheet visible={filterSheet} onClose={() => setFilterSheet(false)} tall>
        <View style={styles.filterHead}>
          <Text style={styles.sheetTitle}>{t("search.filters")}</Text>
          <Pressable onPress={resetFilters} hitSlop={8}>
            <Text style={styles.resetText}>{t("search.reset")}</Text>
          </Pressable>
        </View>

        <FilterGroup title={t("search.on_sale")}>
          <Toggle
            on={filters.sale}
            onChange={v => setFilters({ ...filters, sale: v })}
          />
        </FilterGroup>

        <FilterGroup title={t("search.price_xaf")}>
          <View style={styles.priceInputs}>
            <TextInput
              style={styles.priceInput}
              placeholder={t("search.min")}
              placeholderTextColor="#8A8A96"
              keyboardType="number-pad"
              value={filters.min ? String(filters.min) : ""}
              onChangeText={t =>
                setFilters({ ...filters, min: parseInt(t, 10) || 0 })
              }
            />
            <TextInput
              style={styles.priceInput}
              placeholder={t("search.max")}
              placeholderTextColor="#8A8A96"
              keyboardType="number-pad"
              value={filters.max ? String(filters.max) : ""}
              onChangeText={t =>
                setFilters({ ...filters, max: parseInt(t, 10) || 0 })
              }
            />
          </View>
        </FilterGroup>

        {categoryOptions.length > 0 && (
          <FilterGroup title={t("search.category")}>
            <View style={styles.chipWrap}>
              {categoryOptions.slice(0, 24).map(c => {
                const sel = filters.cat === c.id;
                return (
                  <Pressable
                    key={c.id}
                    style={[styles.facetChip, sel && styles.facetChipActive]}
                    onPress={() =>
                      setFilters({
                        ...filters,
                        cat: sel ? "" : c.id,
                      })
                    }
                  >
                    <Text
                      style={[styles.facetChipText, sel && styles.facetChipTextActive]}
                    >
                      {c.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </FilterGroup>
        )}

        {facetEntries.map(([key, buckets]) => (
          <FilterGroup key={key} title={key}>
            <View style={styles.chipWrap}>
              {(buckets || []).map(b => {
                const sel = (filters.attrs[key] || []).includes(b.value);
                return (
                  <Pressable
                    key={b.value}
                    style={[styles.facetChip, sel && styles.facetChipActive]}
                    onPress={() => {
                      const cur = filters.attrs[key] || [];
                      const next = sel
                        ? cur.filter(v => v !== b.value)
                        : [...cur, b.value];
                      setFilters({
                        ...filters,
                        attrs: { ...filters.attrs, [key]: next },
                      });
                    }}
                  >
                    <Text
                      style={[styles.facetChipText, sel && styles.facetChipTextActive]}
                    >
                      {b.value}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </FilterGroup>
        ))}

        <Pressable style={styles.showBtn} onPress={() => applyFilters(filters)}>
          <Text style={styles.showBtnText}>{t("search.show_items", { count: shownCount })}</Text>
        </Pressable>
      </Sheet>

    </View>
  );
}

const sheetStyles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)", justifyContent: "flex-end" },
  panel: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E4E4EA",
    alignSelf: "center",
    marginBottom: 12,
  },
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAGE_BG },
  headerBlock: { backgroundColor: HEADER_BG, paddingBottom: 15 },
  headerRow: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
  },
  headerBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    position: "absolute",
    left: 0,
    right: 0,
    textAlign: "center",
    fontSize: 20,
    fontWeight: "600",
    color: "#fff",
  },
  headerRight: { marginLeft: "auto", flexDirection: "row", gap: 8 },
  sortDot: {
    position: "absolute",
    top: 8,
    right: 8,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#EF4444",
  },
  filterBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  filterBadgeText: { fontSize: 11, fontWeight: "600", color: BRAND },
  searchField: {
    marginHorizontal: 16,
    marginTop: 1,
    height: 51,
    borderRadius: 12,
    backgroundColor: "rgba(0,0,0,0.28)",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
  },
  searchFieldText: { flex: 1, fontSize: 20, color: "#fff" },
  clearWrap: { width: 44, height: 44, alignItems: "center", justifyContent: "center", marginRight: -8 },
  clearCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.6)",
    alignItems: "center",
    justifyContent: "center",
  },
  relatedScroll: { marginTop: 12, flexGrow: 0, flexShrink: 0 },
  relatedRow: { gap: 7, paddingHorizontal: 0 },
  relatedChip: {
    height: 34,
    maxWidth: 240,
    paddingHorizontal: 12,
    borderRadius: 14,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E4E4EA",
    alignItems: "center",
    justifyContent: "center",
  },
  relatedChipText: { fontSize: 17, color: TEXT },
  chipsScroll: { marginTop: 4, flexGrow: 0, flexShrink: 0 },
  chipsRow: { gap: 7, paddingHorizontal: 0, paddingBottom: 8 },
  chip: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "#E4E4EA",
    backgroundColor: "#fff",
  },
  chipActive: {
    backgroundColor: BRAND_TINT,
    borderColor: BRAND,
    borderWidth: 1.5,
  },
  chipMain: { flexDirection: "row", alignItems: "center", gap: 8, maxWidth: 200 },
  chipText: { fontSize: 17, color: TEXT, flexShrink: 1 },
  chipTextActive: { color: BRAND, fontWeight: "500" },
  chipClear: { width: 16, height: 16, alignItems: "center", justifyContent: "center" },
  listContent: { paddingBottom: 40, paddingHorizontal: 4, paddingTop: 10 },
  skelGrid: { flexDirection: "row", flexWrap: "wrap", gap: 2, marginTop: 16 },
  skelCard: {},
  skelImg: { borderRadius: 24, backgroundColor: "#E4E4EA" },
  skelLines: { paddingHorizontal: 12, paddingTop: 8, gap: 8 },
  skelLine: { height: 16, borderRadius: 4, backgroundColor: "#E4E4EA" },
  skelPill: { height: 44, borderRadius: 22, backgroundColor: "#E4E4EA", marginTop: 8 },
  stateWrap: {
    alignItems: "center",
    paddingVertical: 40,
    gap: 12,
    marginTop: 16,
  },
  stateText: { fontSize: 15, color: MUTED },
  retryBtn: {
    height: 44,
    paddingHorizontal: 24,
    borderRadius: 22,
    backgroundColor: BRAND,
    alignItems: "center",
    justifyContent: "center",
  },
  retryText: { color: "#fff", fontSize: 15, fontWeight: "600" },
  emptyWrap: { alignItems: "center", paddingTop: 56, paddingBottom: 32, paddingHorizontal: 24 },
  emptyTitle: { marginTop: 16, fontSize: 20, fontWeight: "600", color: TEXT, textAlign: "center" },
  emptySub: { marginTop: 6, fontSize: 16, color: MUTED, textAlign: "center" },
  popularWrap: { marginTop: 24, width: "100%" },
  popularLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: MUTED,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  popularChips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  popularChip: {
    height: 34,
    paddingHorizontal: 12,
    borderRadius: 17,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E4E4EA",
    alignItems: "center",
    justifyContent: "center",
  },
  popularChipText: { fontSize: 14, color: TEXT },
  sheetTitle: { fontSize: 17, fontWeight: "600", color: TEXT, marginBottom: 12, paddingHorizontal: 4 },
  sortRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12, paddingHorizontal: 4 },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  radioActive: { borderColor: BRAND },
  radioInactive: { borderColor: "#C7C7D1" },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: BRAND },
  sortLabel: { fontSize: 16, color: TEXT },
  sortLabelActive: { fontWeight: "600", color: BRAND },
  filterHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  resetText: { fontSize: 15, fontWeight: "500", color: BRAND },
  filterGroup: { marginBottom: 16 },
  filterGroupTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: MUTED,
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  priceInputs: { flexDirection: "row", gap: 8 },
  priceInput: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#F0F0F3",
    paddingHorizontal: 12,
    fontSize: 15,
    color: TEXT,
  },
  chipWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  facetChip: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E4E4EA",
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  facetChipActive: { backgroundColor: BRAND_TINT, borderColor: BRAND },
  facetChipText: { fontSize: 14, color: TEXT },
  facetChipTextActive: { color: BRAND, fontWeight: "500" },
  showBtn: {
    height: 48,
    borderRadius: 24,
    backgroundColor: BRAND,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
  },
  showBtnText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  toggle: { width: 48, height: 28, borderRadius: 14, padding: 2 },
  toggleOn: { backgroundColor: BRAND },
  toggleOff: { backgroundColor: "#D9D9E0" },
  toggleKnob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#fff",
  },
  toggleKnobOn: { alignSelf: "flex-end" },
  // card
  card: { marginBottom: 2 },
  cardImage: {
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#fff",
    position: "relative",
  },
  imgSkeleton: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#E8E8EE",
  },
  noImage: { backgroundColor: "#F0F0F3", alignItems: "center", justifyContent: "center" },
  cardOverlayBtn: {
    position: "absolute",
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  badgeCol: {
    position: "absolute",
    bottom: 0,
    left: 0,
    maxWidth: "75%",
    alignItems: "flex-start",
  },
  cardBadge: {
    height: 17,
    paddingHorizontal: 10,
    justifyContent: "center",
    borderTopRightRadius: 8,
    borderBottomRightRadius: 8,
  },
  cardBadgeText: { fontSize: 12, fontWeight: "600", textTransform: "uppercase" },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    marginTop: 2,
    gap: 5,
  },
  dot: { height: 4, borderRadius: 999 },
  dotActive: { width: 10, backgroundColor: BRAND },
  dotInactive: { width: 4, backgroundColor: "#d1d5db" },
  cardText: { paddingHorizontal: 12, paddingTop: 6 },
  priceRow: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  walletIcon: { width: 19, height: 19, marginTop: 2 },
  priceText: { fontSize: 16, fontWeight: "600" },
  compareText: { fontSize: 12, color: MUTED, textDecorationLine: "line-through" },
  sellerRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4 },
  sellerText: { fontSize: 15, color: TEXT, flexShrink: 1 },
  titleText: { fontSize: 15, color: "rgba(31,31,35,0.85)", marginTop: 2 },
  ratingRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 5 },
  ratingNum: { fontSize: 15, fontWeight: "500", color: TEXT },
  ratingSep: { fontSize: 15, color: MUTED },
  ratingCount: { fontSize: 15, color: MUTED, flexShrink: 1 },
  cartWrap: { marginTop: 12, marginHorizontal: 8 },
  cartPill: {
    height: 38,
    borderRadius: 14,
    backgroundColor: BRAND,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  cartPillText: { color: "#fff", fontSize: 15, fontWeight: "600" },
  cartIconImg: { width: 20, height: 20 },
  cartBadge: {
    position: "absolute",
    top: -8,
    right: -8,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  cartBadgeText: {
    color: "#fff",
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 14,
  },
});
