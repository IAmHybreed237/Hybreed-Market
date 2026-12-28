import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useVideoPlayer, VideoView } from "expo-video";
import { useLocalSearchParams, router } from "expo-router";
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  Dimensions,
  Image as CoreImage,
  NativeScrollEvent,
  NativeSyntheticEvent,
  PanResponder,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Polyline } from "react-native-svg";
import {
  createAnimatedComponent,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useCart } from "../../lib/cart";
import { ProductImageViewer } from "../../components/ProductImageViewer";
import { CssGradient } from "../../components/CssGradient";
import { SellPromoCard } from "../../components/SellPromoCard";
import { SkeletonBox } from "../../components/Skeleton";
import { StackTabBar } from "../../components/WebTabBar";
import {
  colorSwatchHex,
  getBuyboxWinner,
  getProductByHandle,
  getDealIds,
  getProductImage,
  getProductPrice,
  getProductReviews,
  getBulkPriceTier,
  getRegion,
  getSimilarProducts,
  isMulticolorName,
  listOffers,
  mediaAsset,
  type Offer,
  type Product,
  type ProductReviewsResponse,
  type ProductVariant,
  type Region,
  offerCompareAt,
} from "../../lib/data";
import { apiFetch } from "../../lib/api";
import {
  getSecondhandDigest,
  markSecondhandTap,
  matchSecondhand,
  trackPromo,
} from "../../lib/promo";
import { trackView } from "../../lib/behavior";
import { trackProductView, trackSellerFollow } from "../../lib/analytics";
import { shortProductName } from "../../lib/product-name";
import { setTabBarHidden } from "../../lib/tab-bar";
import { colors, theme } from "../../theme";
import { useT } from "../../lib/i18n";
import type { TranslationKey } from "../../lib/i18n/en";
import VerifiedBadge from "../../components/VerifiedBadge";

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get("window");

const stroke = {
  fill: "none",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const BackIcon = ({ size = 20, color = "#fff" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke}>
    <Polyline points="15 18 9 12 15 6" stroke={color} strokeWidth={2.2} />
  </Svg>
);

const HeartIcon = ({
  size = 20,
  filled = false,
  color = "#fff",
}: {
  size?: number;
  filled?: boolean;
  color?: string;
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"
      fill={filled ? "#EF4444" : "none"}
      stroke={filled ? "#EF4444" : color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const walletIcon = require("../../../assets/img/wallet-icon.png");
const hbWalletIcon = require("../../../assets/img/wallet/wallet.png");


const FloatBtns = createAnimatedComponent(View as any);
const MiniHdr = createAnimatedComponent(View as any);

const ShareIcon = ({ size = 20, color = "#fff" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke}>
    <Path d="M13.5 4.5l7 6-7 6" stroke={color} strokeWidth={2} />
    <Path d="M20.5 10.5C13.5 10.5 7 12.5 4 20.5" stroke={color} strokeWidth={2} />
  </Svg>
);

const ChevronRight = ({ size = 16, color = "#8A8A96", sw = 2 }: { size?: number; color?: string; sw?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke}>
    <Polyline points="9 18 15 12 9 6" stroke={color} strokeWidth={sw} />
  </Svg>
);

const StarIcon = ({ size = 18 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M12 2l3 6.3L22 9.3l-5 4.9L18.2 21 12 17.8 5.8 21 7 14.2 2 9.3l7-1z"
      fill="#F59E0B"
    />
  </Svg>
);

const ChatIcon = ({ size = 18 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke}>
    <Path
      d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"
      stroke="#2563EB"
      strokeWidth={1.8}
    />
  </Svg>
);

const TagIcon = () => (
  <Svg width={14} height={14} viewBox="0 0 24 24">
    <Path
      d="M20.6 13.4L11 3.8A2 2 0 0 0 9.6 3H4a1 1 0 0 0-1 1v5.6c0 .5.2 1 .6 1.4l9.6 9.6a2 2 0 0 0 2.8 0l4.6-4.6a2 2 0 0 0 0-2.6zM6.5 8A1.5 1.5 0 1 1 8 6.5 1.5 1.5 0 0 1 6.5 8z"
      fill="#1F1F23"
    />
  </Svg>
);

const num = (n: number) =>
  Math.round(n).toLocaleString("fr-FR").replace(/[  ]/g, " ");

// brief name above the price: strips spec tails like "Extrait de Parfum (50ml)"
const briefProductName = shortProductName;

// labels are i18n keys, translated when the rows are built
const ABOUT_FIELDS: [string, string][] = [
  ["color", "pdp.attr_colour"],
  ["gender", "pdp.attr_gender"],
  ["product_type", "pdp.attr_category"],
  ["texture", "pdp.attr_texture"],
  ["length", "pdp.attr_length"],
  ["lace_type", "pdp.attr_lace_type"],
  ["cap", "pdp.attr_cap"],
  ["size", "pdp.attr_size"],
  ["attachment", "pdp.attr_attachment"],
  ["brand", "pdp.attr_brand"],
  ["item_no", "pdp.attr_item_no"],
  ["sku", "SKU"],
  ["hairline", "pdp.attr_hairline"],
  ["composition", "pdp.attr_composition"],
  ["hair_type", "pdp.attr_hair_type"],
  ["material", "pdp.attr_material"],
  ["style", "pdp.attr_style"],
  ["density", "pdp.attr_density"],
  ["fit", "pdp.attr_fit"],
  ["insulation", "pdp.attr_insulation"],
  ["season", "pdp.attr_season"],
  ["condition", "pdp.attr_condition"],
  ["country_of_origin", "pdp.attr_origin"],
];

const ABOUT_SKIP = new Set(["color_images", "pay_in_parts", "breadcrumb"]);

// port of the storefront's recommendation scoring (trends + shared categories)
const fetchRecs = (prod: Product, region: Region): Promise<Product[]> =>
  getSimilarProducts(prod, region.id);

const RecCard = ({ p, width }: { p: Product; width: number }) => {
  const [slide, setSlide] = useState(0);
  const t = useT();
  const { addItem } = useCart();
  const [adding, setAdding] = useState(false);
  const img = getProductImage(p);
  const imgs = (p.images ?? [])
    .map(i => i.url)
    .filter((u): u is string => Boolean(u))
    .map(u => mediaAsset(u, "card") as string);
  const slides = imgs.length
    ? imgs
    : img
      ? [mediaAsset(img, "card") as string]
      : [];
  const price = getProductPrice(p);
  const imgH = width / 0.75;
  const rating = p.metadata?.rating ?? null;
  const reviewCount = p.metadata?.reviews ?? null;
  const offerId = p.variants?.[0]?.offer_id;
  // same price/wallet rules as homepage MobileProductCard
  const discounted = price.compare != null;
  const onSale =
    p.metadata?.sale === true ||
    String(p.metadata?.badge ?? "").trim().toUpperCase() === "SALE";
  const priceColor = onSale || discounted ? "#E11D48" : "#2563EB";

  return (
    <View style={{ width }}>
      <View style={styles.recImgWrap}>
        {slides.length > 0 && (
          <ScrollView
            horizontal
            pagingEnabled
            snapToInterval={width}
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            decelerationRate="fast"
            onScroll={e => {
              const idx = Math.round(e.nativeEvent.contentOffset.x / width);
              setSlide(prev => (prev === idx ? prev : idx));
            }}
            onMomentumScrollEnd={e =>
              setSlide(Math.round(e.nativeEvent.contentOffset.x / width))
            }
            style={StyleSheet.absoluteFill}
          >
            {slides.map((src, i) => (
              <Pressable
                key={i}
                style={{ width, height: imgH }}
                onPress={() => router.push(`/product/${p.handle}`)}
              >
                <Image
                  source={{ uri: src }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  recyclingKey={src}
                />
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>
      {slides.length > 1 && (
        <View style={styles.recDots}>
          {slides.slice(0, 5).map((_, i) => (
            <View
              key={i}
              style={[
                styles.recDot,
                i === slide ? styles.recDotActive : styles.recDotInactive,
              ]}
            />
          ))}
        </View>
      )}
      {/* text block — same inset/structure as homepage MobileProductCard */}
      <View style={styles.recInfo}>
        <Pressable onPress={() => router.push(`/product/${p.handle}`)}>
          <View style={styles.recPriceRow}>
            <Image
              source={walletIcon}
              style={styles.recWallet}
              tintColor={priceColor}
              contentFit="contain"
            />
            <View>
              <Text style={[styles.recPrice, { color: priceColor }]}>
                {price.amount != null ? `${num(price.amount)} XAF` : "-"}
              </Text>
              {discounted && price.compare != null && (
                <Text style={styles.recCompare}>
                  {num(price.compare)} XAF
                </Text>
              )}
            </View>
          </View>
          <Text style={styles.recTitle} numberOfLines={2}>
            {shortProductName(p.title)}
          </Text>
          {rating != null && (
            <View style={styles.recRatingRow}>
              <Ionicons name="star" size={14} color="#F5A623" />
              <Text style={styles.recRatingValue}>{rating}</Text>
              <Text style={styles.recRatingSep}>·</Text>
              <Text style={styles.recRating} numberOfLines={1}>
                {t("pdp.review_count", { count: reviewCount ?? 0 })}
              </Text>
            </View>
          )}
        </Pressable>
        <Pressable
          style={[styles.recCta, adding && { opacity: 0.6 }]}
          disabled={adding}
          onPress={async () => {
            if (!offerId) {
              router.push(`/product/${p.handle}`);
              return;
            }
            setAdding(true);
            try {
              await addItem(offerId);
            } finally {
              setAdding(false);
            }
          }}
        >
          <Text style={styles.recCtaText}>{t("mpc.tomorrow")}</Text>
        </Pressable>
      </View>
    </View>
  );
};

export default function ProductScreen() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const {
    addItem,
    cart,
    updateQuantity,
    removeItem,
    loading: cartLoading,
  } = useCart();
  const insets = useSafeAreaInsets();
  const t = useT();

  const [product, setProduct] = useState<Product | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [color, setColor] = useState<string | null>(null);
  const [size, setSize] = useState<string | null>(null);
  const [extraSel, setExtraSel] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [fav, setFav] = useState(false);
  const [header, setHeader] = useState(false);
  const [galleryH, setGalleryH] = useState(SCREEN_W / 0.95);
  const [imgRatios, setImgRatios] = useState<Record<string, number>>({});
  const [reviews, setReviews] = useState<ProductReviewsResponse | null>(null);
  const [followed, setFollowed] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [likeList, setLikeList] = useState<Product[]>([]);
  const [shMatches, setShMatches] = useState<Product[] | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [descFit, setDescFit] = useState<number | null>(null);
  const [viewerIdx, setViewerIdx] = useState<number | null>(null);
  const [isDeal, setIsDeal] = useState(false);
  const [galleryPage, setGalleryPage] = useState(0);
  const [sheet, setSheet] = useState<
    null | "sizes" | "delivery" | "parts" | "about" | "price"
  >(null);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const galleryRef = useRef<ScrollViewInstance>(null);

  useEffect(() => {
    if (!product?.id) return;
    let alive = true;
    getDealIds().then(ids => {
      if (alive) setIsDeal(ids.has(product.id));
    });
    return () => {
      alive = false;
    };
  }, [product?.id]);

  useEffect(() => {
    (async () => {
      try {
        const region = await getRegion();
        if (!region || !handle) return;
        const p = await getProductByHandle(handle, region.id);
        if (!p) return;
        setProduct(p);
        void trackView(
          p.id,
          (p.categories ?? []).map(c => c.id),
          {
            title: p.title,
            handle: p.handle,
            image: p.thumbnail ?? p.images?.[0]?.url ?? undefined,
            price: getProductPrice(p)?.amount ?? null,
          },
        );
        trackProductView({
          id: p.id,
          categoryIds: (p.categories ?? []).map(c => c.id),
          sellerId: (p as any).seller?.id ?? undefined,
          price: getProductPrice(p)?.amount ?? null,
        });
        // prefetch image dimensions so slide heights are correct before paint
        const urls = new Set<string>([
          ...(p.images?.map((i) => i.url) ?? []),
          ...(p.thumbnail ? [p.thumbnail] : []),
          ...Object.values(
            (((p.metadata ?? {}) as Record<string, any>).color_images ??
              {}) as Record<string, string>,
          ),
        ]);
        urls.forEach((u) => {
          CoreImage.getSize(
            u,
            (w, h) => {
              if (w > 0 && h > 0) {
                setImgRatios((prev) =>
                  prev[u] === w / h ? prev : { ...prev, [u]: w / h },
                );
              }
            },
            () => {},
          );
        });
        const { offers } = await listOffers({ productId: p.id, regionId: region.id });
        setOffers(offers);
        fetchRecs(p, region).then(setLikeList);
        // secondhand matches feed the "this item used" promo — category +
        // brand overlap, excluding the product itself
        getSecondhandDigest(region.id)
          .then(d => {
            const matches = matchSecondhand(d.items, {
              categoryIds: (p.categories ?? []).map(c => c.id),
              brand: (p.metadata as any)?.brand,
            }).filter(x => x.id !== p.id);
            setShMatches(matches);
            trackPromo("pdp", matches.length ? "buyer" : "seller", "impression");
          })
          .catch(() => setShMatches([]));
      } finally {
        setLoading(false);
      }
    })();
  }, [handle]);

  const md = useMemo(
    () => (product?.metadata || {}) as Record<string, any>,
    [product],
  );
  const videoUrl =
    typeof md.video_url === "string" && md.video_url ? md.video_url : null;

  const optionValue = (v: ProductVariant, key: string) =>
    v?.options?.find((o) => o.option?.title === key)?.value;

  const sizes = useMemo(() => {
    const set = new Map<string, ProductVariant>();
    for (const v of product?.variants || []) {
      const s = optionValue(v, "Size");
      if (s && !set.has(s)) set.set(s, v);
    }
    return [...set.entries()].sort((a, b) => Number(a[0]) - Number(b[0]));
  }, [product]);

  const colors = useMemo(() => {
    const set = new Set<string>();
    for (const v of product?.variants || []) {
      const c = optionValue(v, "Color");
      if (c) set.add(c);
    }
    return [...set];
  }, [product]);

  const extraAxes = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const v of product?.variants || []) {
      const seen = new Set<string>();
      for (const o of v.options || []) {
        const k = o.option?.title;
        if (!k || k === "Color" || k === "Size" || seen.has(k)) continue;
        seen.add(k);
        const set = map.get(k) ?? new Set<string>();
        set.add(String(o.value));
        map.set(k, set);
      }
    }
    return [...map.entries()]
      .filter(([, vals]) => vals.size > 1)
      .map(([k, vals]) => [k, [...vals]] as [string, string[]]);
  }, [product]);

  const colorImages = (md.color_images || {}) as Record<string, string>;
  const colorImg = (c: string) => colorImages[c] || null;
  // option images work for ANY axis (Color, Variant, ...) — keyed by option
  // value in metadata.color_images
  const optionImg = (val: string | null | undefined) =>
    val ? colorImages[val] || null : null;

  const selectedVariant = useMemo(
    () =>
      (product?.variants || []).find(
        (v) =>
          (!color || optionValue(v, "Color") === color) &&
          (!size || optionValue(v, "Size") === size) &&
          Object.entries(extraSel).every(([k, val]) => optionValue(v, k) === val),
      ) || null,
    [product, color, size, extraSel],
  );

  const offer = useMemo(() => {
    if (!offers.length) return null;
    if (selectedVariant)
      return offers.find((o) => o.variant_id === selectedVariant.id) || offers[0];
    return offers[0];
  }, [offers, selectedVariant]);

  const amount = offer?.calculated_price?.calculated_amount ?? null;
  // strikethrough anchor: the seller-set compare-at wins, falling back to
  // a price-list original — see offerCompareAt in lib/data
  const oldAmount = offer ? offerCompareAt(offer) : null;
  const saleEndsAt = Number(
    offer?.product_variant?.metadata?.sale_ends_at ?? 0,
  );
  const stock = offer?.inventory_quantity ?? null;
  const outOfStock = stock !== null && stock <= 0;
  const bulkTier = getBulkPriceTier(
    product?.variants?.find((v) => v.id === offer?.variant_id) ??
      product?.variants?.[0],
  );
  const cartLine = useMemo(
    () =>
      cart?.items?.find((i) => i.metadata?.offer_id === offer?.id) ?? null,
    [cart, offer],
  );
  const bumpCartLine = (delta: number) => {
    if (!cartLine) return;
    const q = cartLine.quantity + delta;
    if (q <= 0) void removeItem(cartLine.id);
    else void updateQuantity(cartLine.id, q);
  };

  const priceForOption = (key: string, val: string) => {
    const v = (product?.variants || []).find((x) => optionValue(x, key) === val);
    const o = v && offers.find((x) => x.variant_id === v.id);
    return o?.calculated_price?.calculated_amount ?? null;
  };

  const pip = (md.pay_in_parts || {}) as {
    enabled?: boolean;
    parts?: number;
    interval_days?: number;
  };
  const pipParts = pip.enabled ? pip.parts || 4 : 0;
  const pipIntervalDays = pip.interval_days || 7;
  const pipPart =
    amount != null && pipParts > 0 ? Math.ceil(amount / pipParts) : null;
  const pipFirst =
    amount != null && pipPart != null
      ? amount - pipPart * (pipParts - 1)
      : null;
  const pipEvery =
    pipIntervalDays % 7 === 0
      ? pipIntervalDays === 7
        ? t("checkout.every_week")
        : t("checkout.every_weeks", { count: pipIntervalDays / 7 })
      : t("checkout.every_days", { count: pipIntervalDays });
  const pipWeeks = Math.round(((pipParts - 1) * pipIntervalDays) / 7);

  const images = (
    product?.images?.length
      ? product.images.map(i => i.url)
      : product?.thumbnail
        ? [product.thumbnail]
        : []
  )
    .filter((u): u is string => Boolean(u))
    .map((u) => mediaAsset(u, "card") as string);

  const ratioOf = (src: string) => {
    const r = imgRatios[src];
    if (r == null) return 0.95;
    return Math.min(1.5, Math.max(0.75, r));
  };
  const slideH = (src: string) =>
    Math.min(SCREEN_W / ratioOf(src), SCREEN_H * 0.85);

  const seller = useMemo(
    () => product?.seller ?? getBuyboxWinner(offers)?.seller ?? null,
    [product, offers],
  );
  const brand = seller?.name || "Hybreed";
  const typeName =
    (product?.metadata as Record<string, any> | undefined)?.product_type ||
    product?.categories?.[0]?.name ||
    t("pdp.product_fallback");
  const onSale =
    md.sale === true || String(md.badge ?? "").trim().toUpperCase() === "SALE";
  const discountPct =
    oldAmount != null && amount != null && amount > 0
      ? Math.round((1 - amount / oldAmount) * 100)
      : null;
  const priceAccent = onSale || oldAmount != null ? "#E11D48" : "#2563EB";

  useEffect(() => {
    if (!product?.id) return;
    getProductReviews(product.id, selectedVariant?.id ?? null).then(setReviews);
  }, [product?.id, selectedVariant?.id]);

  // the photo tied to the current selection — Color first, then any extra
  // axis (Variant, Length...) that maps to metadata.color_images
  const selImg =
    (color ? optionImg(color) : null) ??
    Object.values(extraSel)
      .map((v) => optionImg(v))
      .find(Boolean) ??
    null;

  // picking an option with its own photo resets the gallery to that photo —
  // keyed on selImg so it fires for Color AND extra-axis picks, even after
  // the user swiped deeper into the gallery
  useEffect(() => {
    if (!selImg) return;
    setGalleryPage(0);
    const t = setTimeout(
      () => galleryRef.current?.scrollTo({ x: 0, animated: false }),
      60,
    );
    return () => clearTimeout(t);
  }, [selImg]);

  const toggleFollow = async () => {
    const sellerId = seller?.id;
    if (!sellerId || followBusy) return;
    const next = !followed;
    setFollowed(next);
    setFollowBusy(true);
    try {
      const data = await apiFetch<{ following?: boolean }>(
        `/store/seller-follow/${sellerId}`,
        { method: "POST", auth: true },
      );
      if (typeof data.following === "boolean") setFollowed(data.following);
      else setFollowed(!next);
      if (next) trackSellerFollow(sellerId);
    } catch {
      setFollowed(!next);
    } finally {
      setFollowBusy(false);
    }
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const y = e.nativeEvent.contentOffset.y;
    setHeader((prev) => (prev ? y > galleryH - 72 : y > galleryH - 56));
  };

  // floating buttons ↔ mini header crossfade
  const ovOp = useSharedValue(1);
  const hdrOp = useSharedValue(0);
  useEffect(() => {
    const cfg = { duration: 200, easing: Easing.out(Easing.cubic) };
    ovOp.value = withTiming(header ? 0 : 1, cfg);
    hdrOp.value = withTiming(header ? 1 : 0, cfg);
  }, [header]);
  const ovAnim = useAnimatedStyle(() => ({ opacity: ovOp.value }));
  const hdrAnim = useAnimatedStyle(() => ({ opacity: hdrOp.value }));

  const specText = [
    (md.color as string) || "Black",
    (md.gender as string) || "Men",
    "calf suede",
    "pdp.season",
    "pdp.origin",
  ].join(" · ");
  const READMORE_LEN = 2 + t("pdp.read_more").length; // "… " + label
  const combinedLen = specText.length + READMORE_LEN;
  /**
   * descFit sentinel: null = measuring, -2 = platform can't report line
   * text → keep the old overlay look, n >= 0 = show spec.slice(0, n)
   * with the link appended inline (n == specText.length → it all fits).
   * The probe measures spec + "… Read more" as one string so the link
   * always survives the clip and sits right after the last word.
   */
  const onDescLayout = (e: {
    nativeEvent: { lines: { text?: string }[] };
  }) => {
    const lines = e.nativeEvent.lines;
    const l2 = lines[1];
    const l0t = lines[0]?.text;
    const l2t = l2?.text;
    if (lines.length <= 1 || l0t == null || l2t == null)
      return setDescFit(-2);
    const shown = l0t.length + l2t.length;
    if (shown >= combinedLen) return setDescFit(specText.length);
    const keep = shown - (l2t.endsWith("…") ? 1 : 0) - READMORE_LEN - 1;
    setDescFit(Math.max(0, keep));
  };

  const shareProduct = async () => {
    try {
      await Share.share({
        message: `${product?.title ?? t("pdp.product_fallback")} - Hybreed`,
      });
    } catch {}
  };

  const aboutRows = useMemo(() => {
    const rows: [string, string][] = [];
    const seen = new Set<string>();
    for (const [key, label] of ABOUT_FIELDS) {
      const v = md[key];
      if (v != null && v !== "") {
        rows.push([label === "SKU" ? "SKU" : t(label as TranslationKey), String(v)]);
        seen.add(key);
      }
    }
    if (Array.isArray(md.breadcrumb) && md.breadcrumb.length) {
      rows.unshift([t("pdp.attr_category"), (md.breadcrumb as string[]).join(" › ")]);
    }
    for (const [key, v] of Object.entries(md)) {
      if (
        seen.has(key) ||
        ABOUT_SKIP.has(key) ||
        v == null ||
        v === "" ||
        typeof v === "object"
      )
        continue;
      rows.push([
        key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
        String(v),
      ]);
    }
    return rows;
  }, [md, t]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const buy = async (go: boolean) => {
    if (sizes.length && !size) {
      showToast(t("pdp.select_size"));
      return;
    }
    if (colors.length > 1 && !color) {
      showToast(t("pdp.select_color"));
      return;
    }
    const missingAxis = extraAxes.find(([key]) => !extraSel[key]);
    if (missingAxis) {
      showToast(t("pdp.select_axis", { axis: missingAxis[0].toLowerCase() }));
      return;
    }
    if (!offer?.id || outOfStock) return;
    await addItem(offer.id, 1);
    if (go) router.push("/checkout");
  };

  const checkoutFromParts = async () => {
    setSheet(null);
    if (!offer?.id || outOfStock) return;
    await addItem(offer.id, 1);
    router.push("/checkout");
  };

  const galleryFallback = getProductImage(product);
  const gallery = images.length ? images : galleryFallback ? [galleryFallback] : [];
  // when the selected option has its own photo, show it first in the gallery
  const displayImages = useMemo(() => {
    if (!selImg) return gallery;
    return [selImg, ...gallery.filter((u) => u !== selImg)];
  }, [gallery, selImg]);
  const maxSlideH = displayImages.length
    ? Math.max(...displayImages.map((u) => slideH(u)))
    : SCREEN_W / 0.95;

  if (loading) {
    return (
      <View style={styles.safe}>
        <ScrollView
          contentContainerStyle={{ paddingBottom: 140 }}
          showsVerticalScrollIndicator={false}
        >
          <SkeletonBox
            color="#E7E7EA"
            style={{
              height: SCREEN_W / 0.95,
              borderRadius: 0,
              marginTop: insets.top + 8,
            }}
          />
          <View style={styles.mainCard}>
            <SkeletonBox style={{ height: 20, width: "70%" }} />
            <SkeletonBox
              style={{ height: 18, width: "40%", marginTop: 10 }}
            />
            <SkeletonBox
              style={{
                height: 12,
                width: "30%",
                borderRadius: 999,
                marginTop: 12,
              }}
            />
            <View style={{ flexDirection: "row", gap: 8, marginTop: 16 }}>
              {[64, 74, 58, 82].map((w, i) => (
                <SkeletonBox
                  key={i}
                  style={{ width: w, height: 34, borderRadius: 999 }}
                />
              ))}
            </View>
          </View>
          <View style={[styles.mainCard, { marginTop: 4 }]}>
            <SkeletonBox style={{ height: 14, width: "35%" }} />
            <SkeletonBox style={{ height: 13, width: "90%", marginTop: 12 }} />
            <SkeletonBox style={{ height: 13, width: "75%", marginTop: 8 }} />
            <SkeletonBox style={{ height: 13, width: "85%", marginTop: 8 }} />
          </View>
        </ScrollView>
      </View>
    );
  }

  if (!product) {
    return (
      <View style={styles.safe}>
        <View style={[styles.center, { flex: 1 }]}>
          <Ionicons name="alert-circle-outline" size={48} color={theme.colors.textTertiary} />
          <Text style={styles.missingTitle}>{t("pdp.not_found")}</Text>
          <Text style={styles.missingSubtitle}>
            {t("pdp.not_found_sub")}
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      <ScrollView
        ref={scrollRef}
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: 140 }}
      >
        {/* 1. gallery */}
        <View
          style={[styles.galleryWrap, { marginTop: insets.top + 8 }]}
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height;
            if (h > 0 && Math.abs(h - galleryH) > 1) setGalleryH(h);
          }}
        >
          <ScrollView
            ref={galleryRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            style={{ height: maxSlideH }}
            decelerationRate="fast"
            onMomentumScrollEnd={(e) =>
              setGalleryPage(
                Math.round(e.nativeEvent.contentOffset.x / SCREEN_W),
              )
            }
          >
            {displayImages.map((uri, i) => (
              <React.Fragment key={uri + i}>
                <Pressable
                  style={[styles.slide, { height: slideH(uri) }]}
                  onPress={() => setViewerIdx(i)}
                >
                  <Image
                    source={{ uri }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    transition={200}
                    recyclingKey={uri}
                    onLoad={(e: any) => {
                      const w = e?.source?.width;
                      const h = e?.source?.height;
                      if (w && h) {
                        const r = w / h;
                        setImgRatios((prev) =>
                          prev[uri] === r ? prev : { ...prev, [uri]: r },
                        );
                      }
                    }}
                  />
                </Pressable>
                {i === 0 && videoUrl && (
                  <View style={[styles.slide, { height: maxSlideH }]}>
                    <PdpVideoSlide uri={videoUrl} active={galleryPage === 1} />
                  </View>
                )}
              </React.Fragment>
            ))}
            {videoUrl && displayImages.length === 0 && (
              <View style={[styles.slide, { height: maxSlideH }]}>
                <PdpVideoSlide uri={videoUrl} active={galleryPage === 0} />
              </View>
            )}
          </ScrollView>

          {/* badges */}
          {oldAmount && onSale && (
            <View style={styles.badgeSale}>
              <Text style={styles.badgeSaleText}>SALE</Text>
            </View>
          )}
          {oldAmount && !onSale && discountPct != null && (
            <View style={styles.badgeDiscount}>
              <Text style={styles.badgeDiscountText}>-{discountPct}%</Text>
            </View>
          )}
          <Pressable
            style={styles.similarBtn}
            onPress={() =>
              product &&
              router.push({
                pathname: "/search",
                params: { similar: product.id },
              })
            }
          >
            <Text style={styles.similarText}>{t("pdp.similar_items")}</Text>
          </Pressable>
        </View>

        {/* 2. main card (price row only - rest comes in next sections) */}
        <View style={styles.mainCard}>
          <Pressable onPress={() => setSheet("about")}>
            <Text
              style={[styles.pdpTitle, { marginTop: 0, marginBottom: 4 }]}
              numberOfLines={2}
            >
              {briefProductName(product.title)}
            </Text>
          </Pressable>
          <Pressable style={styles.priceRow} onPress={() => setSheet("price")}>
            <Image
              source={walletIcon}
              style={styles.walletIcon}
              tintColor={priceAccent}
              contentFit="contain"
            />
            <Text style={[styles.priceText, { color: priceAccent }]}>
              {amount != null ? `${num(amount)} XAF` : "-"}
            </Text>
            {oldAmount ? (
              <Text style={styles.oldPrice}>{num(oldAmount)} XAF</Text>
            ) : null}
          </Pressable>

          {isDeal && (
            <View style={styles.dealPill}>
              <Ionicons name="flame" size={14} color="#16A34A" />
              <Text style={styles.dealText}>{t("pdp.nice_deal")}</Text>
            </View>
          )}

          {bulkTier && (
            <View style={styles.bulkPill}>
              <Text style={styles.bulkText}>
                {t("pdp.bulk_deal", { qty: bulkTier.minQuantity, price: num(bulkTier.amount) })}
              </Text>
            </View>
          )}

          {pipParts > 0 && (
            <Pressable style={styles.pipPill} onPress={() => setSheet("parts")}>
              <Image
                source={require("../../../assets/img/profile/pay-small-small.png")}
                style={styles.pipIcon}
              />
              <Text style={styles.pipText}>{t("checkout.pay_small_small")}</Text>
            </Pressable>
          )}

          {stock !== null && stock <= 30 && stock > 0 && (
            <View style={styles.stockRow}>
              <View style={styles.stockTrack}>
                <View
                  style={[
                    styles.stockFill,
                    { width: `${(Math.min(stock, 30) / 30) * 100}%` },
                  ]}
                />
              </View>
              <Text style={styles.stockText}>
                {stock <= 5
                  ? t("pdp.only_left", { count: stock })
                  : stock <= 10
                    ? t("pdp.less_than_10")
                    : t("pdp.less_than_30")}
              </Text>
            </View>
          )}

          {colors.length > 1 && (
            <View style={styles.selSection}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.selRow}
              >
                {colors.map((c) => {
                  const hex = colorSwatchHex(c);
                  return (
                    <Pressable
                      key={c}
                      onPress={() => setColor(c)}
                      style={[
                        styles.colorThumb,
                        color === c && styles.colorThumbActive,
                      ]}
                    >
                      {isMulticolorName(c) ? (
                        <View style={styles.swatchStripes}>
                          {["#DC2626", "#FACC15", "#16A34A", "#2563EB", "#7C3AED"].map(
                            (h) => (
                              <View
                                key={h}
                                style={{ flex: 1, backgroundColor: h }}
                              />
                            ),
                          )}
                        </View>
                      ) : (
                        <View
                          style={[
                            StyleSheet.absoluteFill,
                            { backgroundColor: hex ?? "#D4D4DC" },
                          ]}
                        />
                      )}
                      <View style={styles.swatchEdge} pointerEvents="none" />
                    </Pressable>
                  );
                })}
              </ScrollView>
              <View style={styles.selMetaRow}>
                <Text style={styles.selMetaValue}>
                  {color ?? t("pdp.choose_shade")}
                </Text>
                <Text style={styles.selMetaAccent}>{t("pdp.all_count", { count: colors.length })}</Text>
              </View>
            </View>
          )}

          {sizes.length > 0 && (
            <View style={[styles.selSection, { marginTop: 12 }]}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.selRow}
              >
                {sizes.map(([s]) => (
                  <Pressable
                    key={s}
                    onPress={() => setSize(s)}
                    style={[styles.sizePill, size === s && styles.sizePillActive]}
                  >
                    <Text style={styles.sizeValue}>{s}</Text>
                    <Text style={styles.sizeUnit}>EU</Text>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={styles.selMetaRowEnd}>
                <Pressable onPress={() => setSheet("sizes")}>
                  <Text style={styles.selMetaAccent}>{t("pdp.size_chart")}</Text>
                </Pressable>
              </View>
            </View>
          )}

          {extraAxes.map(([key, vals]) => {
            // when every option has its own photo, show preview cards —
            // tapping one selects the variant and swaps the gallery image
            const withImgs = vals.every((val) => optionImg(val));
            return (
              <View key={key} style={[styles.selSection, { marginTop: 12 }]}>
                <Text style={styles.axisLabel}>{key}</Text>
                {withImgs ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.selRow}
                  >
                    {vals.map((val) => {
                      const sel = extraSel[key] === val;
                      return (
                        <Pressable
                          key={val}
                          onPress={() =>
                            setExtraSel((s) => ({ ...s, [key]: val }))
                          }
                          style={[
                            styles.variantCard,
                            sel && styles.variantCardActive,
                          ]}
                        >
                          <Image
                            source={{ uri: mediaAsset(optionImg(val)!, "thumb") }}
                            style={styles.variantCardImg}
                            contentFit="cover"
                          />
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                ) : (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.selRow}
                  >
                    {vals.map((val) => {
                      const p = priceForOption(key, val);
                      return (
                        <Pressable
                          key={val}
                          onPress={() =>
                            setExtraSel((s) => ({ ...s, [key]: val }))
                          }
                          style={[
                            styles.axisPill,
                            extraSel[key] === val && styles.axisPillActive,
                          ]}
                        >
                          <Text style={styles.axisValue}>{val}</Text>
                          {p != null && (
                            <Text style={styles.axisPrice}>{num(p)} XAF</Text>
                          )}
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                )}
                {withImgs && (
                  <View style={styles.selMetaRow}>
                    <Text style={styles.selMetaValue}>
                      {extraSel[key] ?? t("pdp.choose_axis", { axis: key.toLowerCase() })}
                    </Text>
                    <Text style={styles.selMetaAccent}>{t("pdp.all_count", { count: vals.length })}</Text>
                  </View>
                )}
              </View>
            );
          })}
        </View>

        {/* 3. installments card */}
        {pipParts > 0 && (
          <Pressable style={styles.pipCard} onPress={() => setSheet("parts")}>
            <Image
              source={require("../../../assets/img/profile/pay-small-small.png")}
              style={styles.pipCardIcon}
            />
            <View style={styles.pipCardText}>
              <Text style={styles.pipCardTitle}>{t("checkout.pay_small_small")}</Text>
              <Text style={styles.pipCardSub}>
                {amount != null
                  ? t("pdp.weekly_interest_free", { price: num(Math.ceil(amount / pipParts)) })
                  : t("pdp.interest_free_weekly")}
              </Text>
            </View>
            <ChevronRight size={20} />
          </Pressable>
        )}

        {/* 4. reviews + questions tiles */}
        <View style={styles.tilesRow}>
          <Pressable
            style={[styles.reviewTile, { flex: 6 }]}
            onPress={() => router.push(`/product/${handle}/reviews`)}
          >
            <View style={styles.reviewTileText}>
              <Text style={styles.reviewLabel}>{t("pdp.reviews")}</Text>
              <View style={styles.reviewRatingRow}>
                <StarIcon />
                <Text style={styles.reviewAvg}>
                  {reviews?.summary.average != null
                    ? reviews.summary.average.toFixed(1)
                    : "–"}
                </Text>
              </View>
              <Text style={styles.reviewCount}>
                {reviews?.summary.count
                  ? t("pdp.review_count", { count: reviews.summary.count })
                  : t("pdp.no_reviews")}
              </Text>
            </View>
            {(() => {
              const pics = (reviews?.media ?? [])
                .filter((m) => m.type === "image" && (m.thumbnail_url || m.url))
                .slice(0, 3);
              if (!pics.length) return null;
              return (
                <View
                  style={[
                    styles.mediaStack,
                    { width: 46 + (pics.length - 1) * 18 },
                  ]}
                >
                  {pics.map((m, i) => (
                    <Image
                      key={m.id}
                      source={{
                        uri: mediaAsset(m.thumbnail_url || m.url, "thumb"),
                      }}
                      style={[
                        styles.mediaThumb,
                        { left: i * 18, zIndex: pics.length - i },
                      ]}
                      contentFit="cover"
                    />
                  ))}
                </View>
              );
            })()}
          </Pressable>
          <Pressable
            style={[styles.askTile, { flex: 4 }]}
            onPress={() => router.push(`/product/${handle}/questions` as never)}
          >
            <View style={styles.askTitleRow}>
              <ChatIcon />
              <Text style={styles.askTitle}>{t("pdp.ask")}</Text>
            </View>
            <Text style={styles.askSub}>{t("pdp.ask_sub")}</Text>
          </Pressable>
        </View>

        {/* 5. delivery card */}
        <Pressable style={styles.deliveryCard} onPress={() => setSheet("delivery")}>
          <View style={styles.deliveryTopRow}>
            <Text style={styles.deliveryDays}>2–5 days</Text>
            <View style={styles.deliveryTerms}>
              <Text style={styles.deliveryTermsText}>{t("pdp.full_terms")}</Text>
              <ChevronRight size={16} />
            </View>
          </View>
          <Text style={styles.deliverySub}>{t("pdp.delivery_sub")}</Text>
        </Pressable>

        {/* 6. product info card */}
        <View style={styles.infoCard}>
          <View style={styles.brandChip}>
            <TagIcon />
            <Text style={styles.brandChipText}>{brand.toUpperCase()}</Text>
            <ChevronRight size={14} color="#8A8A96" />
          </View>
          <Pressable onPress={() => setSheet("about")}>
          <Text style={styles.infoTitle} numberOfLines={2}>
            {product.title}
          </Text>
          <View style={styles.infoDescWrap}>
            {descFit == null ? (
              <Text
                style={styles.infoDesc}
                numberOfLines={2}
                onTextLayout={onDescLayout}
              >
                {specText}
                {"… "}
                <Text style={styles.readMoreText}>{t("pdp.read_more")}</Text>
              </Text>
            ) : descFit === -2 ? (
              <>
                <Text style={styles.infoDesc} numberOfLines={2}>
                  {specText}
                </Text>
                <View style={styles.readMoreWrap} pointerEvents="none">
                  <View style={styles.readMoreFade}>
                    <CssGradient
                      angle={90}
                      stops={[
                        { offset: 0, color: "rgba(255,255,255,0)" },
                        { offset: 0.4, color: "#FFFFFF" },
                        { offset: 1, color: "#FFFFFF" },
                      ]}
                    />
                  </View>
                  <Text style={styles.readMoreText}>{t("pdp.read_more")}</Text>
                </View>
              </>
            ) : (
              <Text style={styles.infoDesc} numberOfLines={2}>
                {specText.slice(0, descFit).trimEnd()}
                {"… "}
                <Text style={styles.readMoreText}>{t("pdp.read_more")}</Text>
              </Text>
            )}
          </View>
          </Pressable>

          <Pressable
            style={styles.sellerCard}
            onPress={() =>
              seller?.id &&
              router.push(
                `/seller/${seller.id}?from=${product?.id ?? ""}`,
              )
            }
          >
            {seller?.logo ? (
              <Image
                // seed sellers use dicebear /svg urls; expo-image needs a
                // raster format so swap the format segment to /png
                source={{ uri: mediaAsset(seller.logo.replace("/svg", "/png"), "thumb") }}
                style={styles.sellerAvatar}
                contentFit="cover"
              />
            ) : (
              <View style={styles.sellerAvatarFallback}>
                <Text style={styles.sellerAvatarInitial}>
                  {brand.charAt(0).toUpperCase()}
                </Text>
              </View>
            )}
            <View style={styles.sellerCardText}>
              <View style={styles.sellerNameRow}>
                <Text style={styles.sellerName} numberOfLines={1}>
                  {brand}
                </Text>
                {seller?.is_premium ? <VerifiedBadge size={16} /> : null}
              </View>
              <Text style={styles.sellerSub}>{t("pdp.seller")}</Text>
            </View>
            <Pressable
              style={styles.followBtn}
              onPress={toggleFollow}
              disabled={followBusy}
            >
              <HeartIcon size={20} filled={followed} color="#2563EB" />
            </Pressable>
          </Pressable>
        </View>

        {/* sell promo — "this item used" when secondhand stock matches,
            otherwise recruit the listing */}
        {shMatches != null && product ? (
          <View style={styles.promoWrap}>
            {shMatches.length > 0 ? (
              <SellPromoCard
                layout="banner"
                width={SCREEN_W - 16}
                title={t("pdp.used_item_sh", { count: shMatches.length })}
                subtitle={(() => {
                  const prices = shMatches
                    .map(x => getProductPrice(x)?.amount ?? null)
                    .filter((n): n is number => n != null);
                  return prices.length
                    ? t("pdp.from_price", { price: num(Math.min(...prices)) })
                    : t("pdp.see_listings");
                })()}
                cta={t("pdp.view")}
                onPress={() => {
                  void markSecondhandTap();
                  trackPromo("pdp", "buyer", "tap");
                  const m = shMatches[0];
                  if (shMatches.length === 1 && m?.handle) {
                    router.push(`/catalog/secondhand/${m.handle}` as never);
                  } else {
                    const cat = product.categories?.[0]?.id;
                    router.push({
                      pathname: "/catalog/secondhand" as never,
                      params: cat ? ({ cat } as never) : ({} as never),
                    });
                  }
                }}
                altMessage={{
                  title: t("pdp.live_auctions"),
                  subtitle: t("pdp.bid_deals"),
                  cta: t("pdp.place_bid"),
                  onPress: () => router.push("/auctions" as never),
                }}
              />
            ) : (
              <SellPromoCard
                layout="banner"
                width={SCREEN_W - 16}
                title={t("pdp.have_one")}
                subtitle={t("pdp.list_yours_free")}
                onPress={() => {
                  void markSecondhandTap();
                  trackPromo("pdp", "seller", "tap");
                  router.push("/catalog/secondhand/sell" as never);
                }}
                altMessage={{
                  title: t("pdp.live_auctions"),
                  subtitle: t("pdp.bid_deals"),
                  cta: t("pdp.place_bid"),
                  onPress: () => router.push("/auctions" as never),
                }}
              />
            )}
          </View>
        ) : null}

        {/* 7. others are buying */}
        <View style={styles.recCard}>
          <Text style={styles.recHeading}>{t("pdp.others_buying")}</Text>
          {(() => {
            const list = likeList;
            if (!list.length) {
              return <Text style={styles.recEmpty}>{t("pdp.no_similar")}</Text>;
            }
            return (
              <View style={styles.recGrid}>
                {list.map((p) => (
                  <RecCard
                    key={p.id}
                    p={p}
                    width={(SCREEN_W - 12) / 2}
                  />
                ))}
              </View>
            );
          })()}
        </View>
      </ScrollView>

      {/* floating gallery buttons — pinned while the gallery scrolls away,
          they crossfade into the mini header instead of being unmounted */}
      <FloatBtns
        style={[styles.floatWrap, { top: insets.top + 24 }, ovAnim]}
        pointerEvents={header ? "none" : "box-none"}
      >
        <Pressable
          style={[styles.overlayBtn, { top: 0, left: 16 }]}
          onPress={() => router.back()}
        >
          <BackIcon size={20} />
        </Pressable>
        <View style={[styles.overlayRight, { top: 0, right: 16 }]}>
          <Pressable style={styles.overlayCircle} onPress={() => setFav((f) => !f)}>
            <HeartIcon size={20} filled={fav} />
          </Pressable>
          <Pressable style={styles.overlayCircle} onPress={shareProduct}>
            <ShareIcon size={20} />
          </Pressable>
        </View>
      </FloatBtns>

      {/* sticky mini header */}
      <MiniHdr
        style={[
          styles.miniHeaderWrap,
          { paddingTop: insets.top },
          hdrAnim,
        ]}
        pointerEvents={header ? "auto" : "none"}
      >
      <View style={styles.miniHeader}>
        <Pressable style={styles.miniBtn} onPress={() => router.back()}>
          <Svg width={22} height={22} viewBox="0 0 24 24" {...stroke}>
            <Polyline points="15 18 9 12 15 6" stroke="#2563EB" strokeWidth={2.2} />
          </Svg>
        </Pressable>
        <View style={styles.miniCenter}>
          <Text style={styles.miniBrand} numberOfLines={1}>
            {brand} • {typeName}
          </Text>
          <Text style={styles.miniPrice}>
            {amount != null ? `${num(amount)} XAF` : ""}
          </Text>
        </View>
        <Pressable style={styles.miniBtn} onPress={() => setFav((f) => !f)}>
          <HeartIcon size={22} filled={fav} color="#2563EB" />
        </Pressable>
        <Pressable style={styles.miniBtn} onPress={shareProduct}>
          <ShareIcon size={22} color="#2563EB" />
        </Pressable>
      </View>
      </MiniHdr>

      {/* buy bar — the tab bar below now owns the bottom safe area */}
      <View style={[styles.buyBar, { paddingBottom: 10 }]}>
        {outOfStock ? (
          <View style={styles.buyBtnDisabled}>
            <Text style={styles.buyBtnDisabledText}>{t("pdp.out_of_stock")}</Text>
          </View>
        ) : (
          <>
            <Pressable
              style={styles.buyNowBtn}
              onPress={() => buy(true)}
              disabled={cartLoading}
            >
              <Text style={styles.buyNowText}>{t("pdp.buy_now")}</Text>
            </Pressable>
            {cartLine ? (
              <View style={styles.stepperBtn}>
                <Pressable
                  style={styles.stepperSide}
                  onPress={() => bumpCartLine(-1)}
                  hitSlop={6}
                >
                  <Text style={styles.stepperSign}>−</Text>
                </Pressable>
                <Text style={styles.stepperCount}>{cartLine.quantity}</Text>
                <Pressable
                  style={styles.stepperSide}
                  onPress={() => bumpCartLine(1)}
                  hitSlop={6}
                >
                  <Text style={styles.stepperSign}>+</Text>
                </Pressable>
              </View>
            ) : (
              <Pressable
                style={styles.addCartBtn}
                onPress={() => buy(false)}
                disabled={cartLoading}
              >
                <Text style={styles.addCartText}>{t("pdp.add_to_cart")}</Text>
              </Pressable>
            )}
          </>
        )}
      </View>
      <StackTabBar />

      {/* toast — clears the buy bar + tab bar */}
      {toast && (
        <View style={[styles.toast, { bottom: insets.bottom + 132 }]}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}

      {/* bottom sheets */}
      <SheetModal
        sheet={sheet}
        onClose={() => setSheet(null)}
        product={product}
        sizes={sizes}
        aboutRows={aboutRows}
        description={product.description}
        pipParts={pipParts}
        pipPart={pipPart}
        pipFirst={pipFirst}
        pipEvery={pipEvery}
        pipWeeks={pipWeeks}
        amount={amount}
        oldAmount={oldAmount}
        saleEndsAt={saleEndsAt}
        similar={likeList}
        firstImage={gallery[0]}
        outOfStock={outOfStock}
        onCheckoutFromParts={checkoutFromParts}
        onAddToCart={() => {
          setSheet(null);
          buy(false);
        }}
      />
      {viewerIdx !== null && (
        <ProductImageViewer
          images={displayImages.map(
            (u) => mediaAsset(u, "full") ?? u,
          )}
          index={viewerIdx}
          onClose={() => setViewerIdx(null)}
        />
      )}

    </View>
  );
}

// Second gallery slide (after the hero image): product video. Player mounts
// lazily on first view so
// never-swiped slides don't buffer on metered data; autoplay muted, tap = play/pause.
const PdpVideoSlide = ({ uri, active }: { uri: string; active: boolean }) => {
  const [activated, setActivated] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const player = useVideoPlayer(activated ? uri : null, (p) => {
    p.loop = true;
    p.muted = true;
  });

  useEffect(() => {
    if (active) setActivated(true);
  }, [active]);

  /* eslint-disable react-hooks/immutability -- player is a mutable native object */
  useEffect(() => {
    if (!activated) return;
    player.muted = muted;
    player.volume = muted ? 0 : 1;
    if (active && !paused) player.play();
    else player.pause();
  }, [activated, active, paused, muted, player]);
  /* eslint-enable react-hooks/immutability */

  if (!activated) {
    return (
      <View style={styles.videoSlidePlaceholder}>
        <View style={styles.videoPlayBadge}>
          <Ionicons name="play" size={34} color="#fff" />
        </View>
      </View>
    );
  }

  return (
    <View style={StyleSheet.absoluteFill}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        nativeControls={false}
      />
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => setPaused((p) => !p)}
      />
      {paused && (
        <View style={styles.videoPauseBadge} pointerEvents="none">
          <Ionicons name="pause" size={42} color="#fff" />
        </View>
      )}
      <Pressable
        style={styles.videoMuteBtn}
        onPress={() => setMuted((m) => !m)}
        hitSlop={8}
      >
        <Ionicons
          name={muted ? "volume-mute" : "volume-high"}
          size={18}
          color="#fff"
        />
      </Pressable>
    </View>
  );
};

const SheetPanel = createAnimatedComponent(View as any);

const SheetHandle = () => (
  <View style={styles.sheetHandleWrap}>
    <View style={styles.sheetHandle} />
  </View>
);

const ExplainerWalletIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24">
    <Path
      fill="#1F1F23"
      d="M5 4h11a2 2 0 0 1 2 2v1H5.5a.5.5 0 0 0 0 1H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3Zm11.5 9a1.5 1.5 0 1 0 0 3h2v-3h-2Z"
    />
  </Svg>
);

const ExplainerCalendarIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24">
    <Path
      fill="#1F1F23"
      d="M8 2a1 1 0 0 1 1 1v1h6V3a1 1 0 1 1 2 0v1h1a3 3 0 0 1 3 3v1H3V7a3 3 0 0 1 3-3h1V3a1 1 0 0 1 1-1ZM3 10h18v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-8Z"
    />
  </Svg>
);

const SheetModal = ({
  sheet,
  onClose,
  product,
  sizes,
  aboutRows,
  description,
  pipParts,
  pipPart,
  pipFirst,
  pipEvery,
  pipWeeks,
  amount,
  oldAmount,
  saleEndsAt,
  similar,
  firstImage,
  outOfStock,
  onCheckoutFromParts,
  onAddToCart,
}: {
  sheet: null | "sizes" | "delivery" | "parts" | "about" | "price";
  onClose: () => void;
  product: Product;
  sizes: [string, ProductVariant][];
  aboutRows: [string, string][];
  description?: string | null;
  pipParts: number;
  pipPart: number | null;
  pipFirst: number | null;
  pipEvery: string;
  pipWeeks: number;
  amount: number | null;
  oldAmount: number | null;
  saleEndsAt: number;
  similar: Product[];
  firstImage?: string;
  outOfStock: boolean;
  onCheckoutFromParts: () => void;
  onAddToCart: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const t = useT();
  const slideY = useSharedValue(SCREEN_H);
  const dragY = useSharedValue(0);
  useEffect(() => {
    if (!sheet) return;
    slideY.value = SCREEN_H;
    slideY.value = withTiming(0, {
      duration: 280,
      easing: Easing.bezier(0.32, 0.72, 0, 1),
    });
    dragY.value = 0;
  }, [sheet, slideY, dragY]);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // animate the panel back down before unmounting — the same slide the
  // open animation used, reversed
  const dismiss = () => {
    slideY.value = withTiming(SCREEN_H, { duration: 220 }, finished => {
      if (finished) runOnJS(onCloseRef.current)();
    });
  };
  // layout effect: hide the tab bar before paint so the scene resize
  // doesn't flash the buy bar mid-animation
  useLayoutEffect(() => {
    if (!sheet) return;
    setTabBarHidden(true);
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      dismiss();
      return true;
    });
    return () => {
      setTabBarHidden(false);
      sub.remove();
    };
  }, [sheet]);

  // pull-down-to-dismiss — same mechanism as the profile menu sheet:
  // only claims the touch when the scroll is at the top and the finger
  // moves clearly downward; normal scrolling is untouched
  const scrollOffset = useRef(0);
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_e, g) =>
          scrollOffset.current <= 1 &&
          g.dy > 6 &&
          g.dy > Math.abs(g.dx),
        // never let a child (footer button, scroll view) steal the
        // responder mid-drag — that caused the sheet to snap back up
        // abruptly during a pull-down
        onPanResponderTerminationRequest: () => false,
        onShouldBlockNativeResponder: () => true,
        onPanResponderMove: (_e, g) => {
          dragY.value = Math.max(0, g.dy);
        },
        onPanResponderRelease: (_e, g) => {
          if (g.dy > 90 || g.vy > 0.5) {
            dragY.value = withTiming(
              SCREEN_H,
              { duration: 200 },
              finished => {
                if (finished) runOnJS(onCloseRef.current)();
              },
            );
          } else {
            dragY.value = withTiming(0, { duration: 180 });
          }
        },
        onPanResponderTerminate: () => {
          dragY.value = withTiming(0, { duration: 150 });
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dragY],
  );
  const panelAnim = useAnimatedStyle(() => ({
    transform: [{ translateY: slideY.value + dragY.value }],
  }));
  if (!sheet) return null;
  const walletAmount = amount != null ? Math.round(amount * 0.97) : null;
  const cheaper = (() => {
    if (amount == null) return { count: 0, min: null as number | null };
    const prices = similar
      .filter(p => p.id !== product.id)
      .map(p => getProductPrice(p)?.amount)
      .filter((n): n is number => n != null && n < amount);
    return { count: prices.length, min: prices.length ? Math.min(...prices) : null };
  })();
  const etaDays = Number(product.metadata?.delivery_days) || 0;
  const etaText =
    etaDays === 1
      ? t("mpc.tomorrow")
      : t("pdp.deliver_in", { days: etaDays > 0 ? etaDays : "2–5" });

  return (
    <View style={styles.sheetOverlay}>
      <Pressable style={styles.sheetBackdrop} onPress={dismiss} />
        <SheetPanel
          style={[styles.sheetPanel, sheet === "parts" ? styles.sheetPanelTall : null, sheet === "price" ? styles.sheetPanelWhite : null, panelAnim]}
          {...panResponder.panHandlers}
        >
          <SheetHandle />
          <ScrollView
            style={styles.sheetScroll}
            contentContainerStyle={
              sheet === "parts" ? styles.sheetScrollParts : styles.sheetScrollPad
            }
            showsVerticalScrollIndicator={false}
            bounces={false}
            overScrollMode="never"
            scrollEventThrottle={16}
            onScroll={e => {
              scrollOffset.current = e.nativeEvent.contentOffset.y;
            }}
          >
            {sheet === "sizes" && (
              <>
                <Text style={[styles.sheetTitle, { marginBottom: 12 }]}>
                  {t("pdp.size_chart_title")}
                </Text>
                {sizes.map(([s], i) => (
                  <View key={s} style={styles.sheetRow}>
                    <Text style={styles.sheetRowKey}>EU {s}</Text>
                    <Text style={styles.sheetRowVal}>
                      {(24 + i * 0.7).toFixed(1)} cm
                    </Text>
                  </View>
                ))}
              </>
            )}

            {sheet === "delivery" && (
              <>
                <Text style={[styles.sheetTitle, { marginBottom: 12 }]}>
                  {t("pdp.delivery_terms")}
                </Text>
                <Text style={styles.sheetBody}>
                  {t("pdp.delivery_body")}
                </Text>
              </>
            )}

            {sheet === "parts" && (
              <View style={styles.partsWrap}>
                {/* plan card */}
                <View style={styles.planCard}>
                  {firstImage ? (
                    <Image
                      source={{ uri: mediaAsset(firstImage, "thumb") }}
                      style={styles.planImg}
                      contentFit="cover"
                    />
                  ) : null}
                  <Text style={styles.planTitle}>
                    {pipPart != null
                      ? t("pdp.plan_title_full", { price: num(pipPart), count: pipParts })
                      : t("checkout.pay_small_small")}
                  </Text>

                  <View style={styles.timeline}>
                    <View style={styles.tlGreenLine} />
                    <View style={styles.tlFadeLine} />
                    <View style={styles.tlDotActive}>
                      <View style={styles.tlDotInner} />
                    </View>
                    <View style={styles.tlDotIdle} />
                    <Text style={styles.tlFirst}>
                      {pipFirst != null
                        ? t("pdp.first_payment", { amount: `${num(pipFirst)} XAF` })
                        : "-"}
                    </Text>
                    <View style={styles.tlRest}>
                      <Text style={styles.tlRestTitle}>
                        {t("pdp.then_payments", {
                          count: pipParts - 1,
                          amount: pipPart != null ? ` ${num(pipPart)} XAF each` : "",
                        })}
                      </Text>
                      <Text style={[styles.tlSub, styles.tlSubGap]}>{pipEvery}</Text>
                      <Text style={styles.tlSub}>
                        {t("pdp.track_balance")}
                      </Text>
                    </View>
                  </View>
                </View>

                {/* explainer card */}
                <View style={styles.explainerCard}>
                  <Text style={styles.explainerTitle}>
                    {t("pdp.pss_explainer")}
                  </Text>
                  {[
                    {
                      icon: <ExplainerWalletIcon />,
                      t: t("pdp.pss_step1_title"),
                      s: t("pdp.pss_step1_sub"),
                    },
                    {
                      icon: <ExplainerCalendarIcon />,
                      t:
                        pipWeeks > 0
                          ? t("pdp.spread_over", {
                              count: pipWeeks,
                              unit: pipWeeks === 1 ? t("pdp.week") : t("pdp.weeks"),
                            })
                          : t("pdp.flexible_plan"),
                      s: t("pdp.pss_step2_sub"),
                    },
                    {
                      icon: (
                        <View style={styles.feeBadge}>
                          <Text style={styles.feeBadgeText}>F</Text>
                        </View>
                      ),
                      t: t("pdp.pss_step3_title"),
                      s: t("pdp.pss_step3_sub"),
                    },
                  ].map((r) => (
                    <View key={r.t} style={styles.explainerRow}>
                      <View style={styles.explainerIcon}>{r.icon}</View>
                      <View style={styles.explainerText}>
                        <Text style={styles.explainerRowTitle}>{r.t}</Text>
                        <Text style={styles.explainerRowSub}>{r.s}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {sheet === "price" && (
              <>
                <Text style={[styles.sheetTitle, { marginBottom: 4 }]}>
                  {t("pdp.price_breakdown")}
                </Text>
                <View style={styles.priceCardOuter}>
                  <View style={styles.priceCardWalletInner}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={[styles.priceCardAmount, { fontSize: 19, fontWeight: "700", color: "#00C451" }]}>
                        {walletAmount != null ? `${num(walletAmount)} XAF` : "-"}
                      </Text>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 2 }}>
                        <Text style={[styles.priceCardLabelWallet, { color: "#00C451", marginTop: 0 }]}>
                          {t("pdp.with_wallet")}
                        </Text>
                        <ChevronRight size={13} color="#00C451" sw={2.8} />
                      </View>
                    </View>
                    <Image
                      source={hbWalletIcon}
                      style={styles.priceWalletIcon}
                      contentFit="contain"
                    />
                  </View>
                  <View style={styles.priceCardPlainRow}>
                    <View style={styles.pricePlainAmounts}>
                      <Text style={[styles.priceCardAmount, { color: "#627282", fontWeight: "700", fontSize: 19 }]}>
                        {amount != null ? `${num(amount)} XAF` : "-"}
                      </Text>
                      {oldAmount ? (
                        <Text style={styles.priceCardOld}>
                          {num(oldAmount)} XAF
                        </Text>
                      ) : null}
                    </View>
                    <Text style={styles.priceCardLabel}>
                      {t("pdp.without_wallet")}
                    </Text>
                  </View>
                </View>
                {saleEndsAt > Date.now() && oldAmount ? (
                  <Text style={styles.saleEnds}>
                    {(() => {
                      const d = Math.ceil(
                        (saleEndsAt - Date.now()) / 86400000,
                      );
                      return d <= 1
                        ? t("pdp.sale_ends_today")
                        : t("pdp.sale_ends_in", { days: d });
                    })()}
                  </Text>
                ) : null}
                {cheaper.count > 0 && (
                  <Pressable
                    style={styles.cheaperCard}
                    onPress={() => {
                      dismiss();
                      router.push({
                        pathname: "/search",
                        params: {
                          similar: product.id,
                          max: String(amount! - 1),
                        },
                      } as never);
                    }}
                  >
                    {firstImage ? (
                      <Image
                        source={
                          mediaAsset(firstImage, "thumb") ?? firstImage
                        }
                        style={styles.cheaperThumb}
                        contentFit="cover"
                      />
                    ) : null}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.cheaperTitle}>
                        {t("pdp.cheaper_options")}
                      </Text>
                      <Text style={styles.cheaperFrom}>
                        {t("pdp.cheaper_from", {
                          price: `${num(cheaper.min ?? 0)} XAF`,
                        })}
                      </Text>
                    </View>
                    <View style={styles.cheaperCountPill}>
                      <Text style={styles.cheaperCount}>{cheaper.count}</Text>
                    </View>
                    <Ionicons
                      name="chevron-forward"
                      size={18}
                      color="#8A8A96"
                    />
                  </Pressable>
                )}
                <Text style={styles.priceNote}>
                  {t("pdp.wallet_note")}
                </Text>
              </>
            )}

            {sheet === "about" && (
              <>
                <Text style={styles.sheetTitle}>{product.title}</Text>
                {description ? (
                  <Text style={styles.aboutDesc}>{description}</Text>
                ) : null}
                {aboutRows.length > 0 && (
                  <>
                    <Text style={styles.aboutHeading}>{t("pdp.characteristics")}</Text>
                    {aboutRows.map(([k, v], i) => (
                      <View
                        key={k}
                        style={[
                          styles.aboutRow,
                          i === aboutRows.length - 1 && { borderBottomWidth: 0 },
                        ]}
                      >
                        <Text style={styles.aboutKey}>{k}</Text>
                        <Text style={styles.aboutVal}>{v}</Text>
                      </View>
                    ))}
                  </>
                )}
              </>
            )}
          </ScrollView>

          {sheet === "parts" && (
            <View
              style={[
                styles.sheetFooter,
                {
                  paddingHorizontal: 12,
                  paddingTop: 12,
                  paddingBottom: insets.bottom + 16,
                },
              ]}
            >
              <Pressable
                style={[styles.partsCta, outOfStock && styles.partsCtaDisabled]}
                onPress={onCheckoutFromParts}
                disabled={outOfStock}
              >
                <Text style={styles.partsCtaText}>
                  {outOfStock ? t("pdp.out_of_stock") : t("pdp.to_checkout")}
                </Text>
              </Pressable>
            </View>
          )}

          {sheet === "price" && (
            <View
              style={[
                styles.sheetFooter,
                {
                  paddingHorizontal: 12,
                  paddingTop: 12,
                  paddingBottom: insets.bottom + 16,
                },
              ]}
            >
              <Pressable
                style={[styles.priceCta, outOfStock && styles.partsCtaDisabled]}
                onPress={() => {
                  slideY.value = withTiming(SCREEN_H, { duration: 220 }, finished => {
                    if (finished) runOnJS(onAddToCart)();
                  });
                }}
                disabled={outOfStock}
              >
                <Text style={styles.partsCtaText}>
                  {outOfStock ? t("pdp.out_of_stock") : t("pdp.add_to_cart")}
                </Text>
                {!outOfStock && (
                  <Text style={styles.priceCtaSub}>
                    {t("pdp.deliver_eta", { when: etaText })}
                  </Text>
                )}
              </Pressable>
            </View>
          )}
        </SheetPanel>
    </View>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F5F5F7" },
  center: { alignItems: "center", justifyContent: "center", gap: 10 },
  missingTitle: { fontSize: 17, fontWeight: "700", color: theme.colors.text },
  missingSubtitle: { fontSize: 13, color: theme.colors.textSecondary },
  galleryWrap: {
    position: "relative",
    backgroundColor: "#E7E7EA",
    borderRadius: 16,
    overflow: "hidden",
  },
  videoSlidePlaceholder: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#17171C",
    alignItems: "center",
    justifyContent: "center",
  },
  videoPlayBadge: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
    paddingLeft: 4,
  },
  videoPauseBadge: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginTop: -34,
    marginLeft: -34,
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  videoMuteBtn: {
    position: "absolute",
    right: 14,
    bottom: 14,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  slide: {
    width: SCREEN_W,
    backgroundColor: "#E7E7EA",
    alignItems: "center",
    justifyContent: "center",
  },
  overlayBtn: {
    position: "absolute",
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  overlayRight: {
    position: "absolute",
    flexDirection: "row",
    gap: 8,
  },
  overlayCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0,0,0,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeSale: {
    position: "absolute",
    bottom: 16,
    left: 16,
    height: 31,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "#E11D48",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeSaleText: { color: "#fff", fontSize: 17, fontWeight: "600" },
  badgeDiscount: {
    position: "absolute",
    bottom: 16,
    left: 16,
    height: 31,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeDiscountText: { color: "#2563EB", fontSize: 17, fontWeight: "600" },
  similarBtn: {
    position: "absolute",
    bottom: 16,
    right: 16,
    height: 31,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  similarText: { color: "#1F1F23", fontSize: 15, fontWeight: "500" },
  mainCard: {
    backgroundColor: "#FFFFFF",
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    marginBottom: 4,
  },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 6, height: 28 },
  walletIcon: { width: 20, height: 20 },
  priceText: { fontSize: 18, fontWeight: "600", lineHeight: 24 },
  oldPrice: {
    fontSize: 15,
    color: "#8A8A96",
    textDecorationLine: "line-through",
  },
  pdpTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F1F23",
    lineHeight: 25,
    marginTop: 10,
  },
  bulkPill: {
    marginTop: 6,
    height: 22,
    paddingHorizontal: 10,
    borderRadius: 11,
    backgroundColor: "#DCFCE7",
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
  },
  bulkText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#15803D",
    letterSpacing: 0.3,
  },
  pipPill: {
    marginTop: 6,
    height: 22,
    paddingHorizontal: 10,
    borderRadius: 11,
    backgroundColor: "#DBEAFE",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
  },
  dealPill: {
    marginTop: 6,
    height: 22,
    paddingHorizontal: 10,
    borderRadius: 11,
    backgroundColor: "#DCFCE7",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
  },
  dealText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#16A34A",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  pipIcon: { width: 16, height: 16 },
  pipText: {
    fontSize: 13,
    fontWeight: "500",
    color: "#2563EB",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  stockRow: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  stockTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E4E4EA",
    overflow: "hidden",
  },
  stockFill: { height: "100%", backgroundColor: "#E11D48", borderRadius: 2 },
  stockText: { fontSize: 14, fontWeight: "500", color: "#E11D48" },
  selSection: { marginTop: 16 },
  selRow: { gap: 6, paddingRight: 8 },
  colorThumb: {
    width: 45,
    height: 59,
    borderRadius: 14,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "transparent",
    backgroundColor: "#F0F0F3",
  },
  colorThumbActive: { borderColor: "#2563EB" },
  swatchStripes: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    flexDirection: "row",
  },
  swatchEdge: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(0,0,0,0.08)",
  },
  selMetaRow: {
    marginTop: 6,
    height: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selMetaRowEnd: {
    marginTop: 8,
    height: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  selMetaValue: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F1F23",
  },
  selMetaAccent: { fontSize: 16, fontWeight: "500", color: "#2563EB" },
  sizePill: {
    width: 58,
    height: 48,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "transparent",
    backgroundColor: "#F0F0F3",
    alignItems: "center",
    justifyContent: "center",
  },
  sizePillActive: { borderColor: "#2563EB", backgroundColor: "#DBEAFE" },
  sizeValue: { fontSize: 20, fontWeight: "500", color: "#1F1F23" },
  sizeUnit: { fontSize: 13, color: "#8A8A96", marginTop: 2 },
  axisLabel: { fontSize: 14, color: "#8A8A96", marginBottom: 6 },
  axisPill: {
    minWidth: 110,
    paddingHorizontal: 12,
    height: 48,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: "transparent",
    backgroundColor: "#F0F0F3",
    alignItems: "center",
    justifyContent: "center",
  },
  axisPillActive: { borderColor: "#2563EB", backgroundColor: "#DBEAFE" },
  axisValue: { fontSize: 14, fontWeight: "500", color: "#1F1F23" },
  axisPrice: { fontSize: 12, color: "#8A8A96", marginTop: 2 },
  variantCard: {
    width: 60,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: "transparent",
    backgroundColor: "#F0F0F3",
    overflow: "hidden",
  },
  variantCardActive: { borderColor: "#2563EB", backgroundColor: "#DBEAFE" },
  variantCardImg: { width: "100%", height: 80, backgroundColor: "#E7E7EA" },
  pipCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  pipCardIcon: { width: 30, height: 30 },
  pipCardText: { flex: 1, minWidth: 0 },
  pipCardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F1F23",
    lineHeight: 21,
  },
  pipCardSub: { fontSize: 14, color: "#8A8A96" },
  tilesRow: { flexDirection: "row", gap: 4, marginBottom: 4 },
  reviewTile: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingLeft: 12,
    paddingRight: 10,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minWidth: 0,
  },
  reviewTileText: { flexShrink: 1, minWidth: 0 },
  reviewLabel: { fontSize: 13, fontWeight: "600", color: "#1F1F23" },
  reviewRatingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 2,
  },
  reviewAvg: { fontSize: 18, fontWeight: "600", color: "#1F1F23" },
  reviewCount: {
    fontSize: 12,
    color: "#8A8A96",
    marginTop: 2,
  },
  mediaStack: { position: "relative", height: 56, marginLeft: "auto" },
  mediaThumb: {
    position: "absolute",
    top: 0,
    width: 46,
    height: 56,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#FFFFFF",
    backgroundColor: "#F0F0F3",
  },
  askTile: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 8,
    justifyContent: "center",
  },
  askTitleRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  askTitle: { fontSize: 16, fontWeight: "600", color: "#1F1F23" },
  askSub: { fontSize: 12, color: "#8A8A96", marginTop: 2, lineHeight: 15 },
  qaCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  qaHeading: { fontSize: 15, fontWeight: "700", color: "#1F1F23", marginBottom: 8 },
  qaItem: {
    borderTopWidth: 1,
    borderTopColor: "#F0F0F4",
    paddingVertical: 10,
  },
  qaQ: { fontSize: 13, fontWeight: "600", color: "#1F1F23", lineHeight: 18 },
  qaA: { fontSize: 13, color: "#5A5A66", lineHeight: 18, marginTop: 4 },
  qaPending: {
    fontSize: 12,
    color: "#B45309",
    fontWeight: "600",
    marginTop: 4,
  },
  askBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  askPanel: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: "40%",
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 16,
  },
  askPanelTitle: { fontSize: 16, fontWeight: "700", color: "#1F1F23", marginBottom: 10 },
  askInput: {
    borderWidth: 1,
    borderColor: "#E4E4EA",
    borderRadius: 12,
    padding: 10,
    minHeight: 80,
    fontSize: 14,
    color: "#1F1F23",
    textAlignVertical: "top",
  },
  askSend: {
    marginTop: 12,
    backgroundColor: "#1F1F23",
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
  },
  askSendText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  deliveryCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginBottom: 4,
  },
  deliveryTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  deliveryDays: { fontSize: 16, fontWeight: "600", color: "#1F1F23" },
  deliveryTerms: { flexDirection: "row", alignItems: "center", gap: 4 },
  deliveryTermsText: { fontSize: 13, color: "#8A8A96" },
  deliverySub: { fontSize: 13, color: "#8A8A96", marginTop: 2 },
  infoCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    padding: 16,
    marginBottom: 4,
  },
  brandChip: {
    height: 24,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: "#F0F0F3",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
  },
  brandChipText: {
    fontSize: 15,
    fontWeight: "500",
    color: "#1F1F23",
    textTransform: "uppercase",
  },
  infoTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F1F23",
    lineHeight: 25,
    marginTop: 10,
  },
  infoDescWrap: {
    position: "relative",
    marginTop: 4,
    paddingHorizontal: 8,
  },
  infoDesc: {
    fontSize: 15,
    lineHeight: 20,
    color: "#8A8A96",
  },
  readMoreWrap: {
    position: "absolute",
    right: 8,
    bottom: 0,
    flexDirection: "row",
    alignItems: "flex-end",
  },
  readMoreFade: {
    position: "absolute",
    left: -56,
    top: 0,
    bottom: 0,
    width: 56,
  },
  readMoreText: {
    fontSize: 15,
    lineHeight: 20,
    color: "#2563EB",
    fontWeight: "500",
    backgroundColor: "#FFFFFF",
  },
  sellerCard: {
    marginTop: 16,
    height: 56,
    borderRadius: 20,
    backgroundColor: "#F0F0F3",
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sellerAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10,
    backgroundColor: "#E4E4EA",
  },
  sellerAvatarFallback: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10,
    backgroundColor: "#1F1F23",
    alignItems: "center",
    justifyContent: "center",
  },
  sellerAvatarInitial: { fontSize: 17, fontWeight: "700", color: "#FFFFFF" },
  sellerCardText: { flex: 1, minWidth: 0 },
  sellerNameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  sellerName: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F1F23",
    flexShrink: 1,
  },
  sellerSub: { fontSize: 14, color: "#8A8A96", marginTop: 1 },
  followBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "#E4E4EA",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  recCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    paddingTop: 16,
    paddingBottom: 16,
    marginBottom: 4,
  },
  promoWrap: { marginHorizontal: 8, marginBottom: 4 },
  recHeading: {
    fontSize: 19,
    fontWeight: "600",
    color: "#1F1F23",
    paddingHorizontal: 16,
  },
  recEmpty: {
    fontSize: 15,
    color: "#8A8A96",
    paddingVertical: 24,
    textAlign: "center",
  },
  recGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 4,
    rowGap: 12,
    paddingHorizontal: 4,
    marginTop: 16,
  },
  recItem: {},
  recImgWrap: {
    aspectRatio: 0.75,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: "#F6F6F9",
  },
  recDots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 5,
    marginTop: 4,
  },
  recDot: { height: 4, borderRadius: 999 },
  recDotActive: { width: 10, backgroundColor: "#2563EB" },
  recDotInactive: { width: 4, backgroundColor: "#d1d5db" },
  recInfo: {
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 4,
    gap: 3,
  },
  recTitle: {
    fontSize: 15,
    color: "#374151",
  },
  recPriceRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  recPrice: {
    fontSize: 17,
    fontWeight: "500",
    lineHeight: 22,
  },
  recCompare: {
    fontSize: 14,
    color: "#9ca3af",
    textDecorationLine: "line-through",
  },
  recWallet: { width: 18, height: 18, marginTop: 2 },
  recRatingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  recRatingValue: { fontSize: 14, fontWeight: "500", color: "#1f2937" },
  recRatingSep: { fontSize: 14, color: "#6B7280" },
  recRating: { flexShrink: 1, fontSize: 14, color: "#6B7280" },
  recCta: {
    alignItems: "center",
    justifyContent: "center",
    marginTop: 5,
    backgroundColor: "#2563EB",
    borderRadius: 10,
    paddingVertical: 8,
  },
  recCtaText: { fontSize: 12, fontWeight: "600", color: "#fff" },
  legacyBody: { paddingHorizontal: 16, paddingTop: 8, gap: 4 },
  category: {
    fontSize: 11,
    fontWeight: "700",
    color: theme.colors.primary,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  description: { fontSize: 14, lineHeight: 21, color: theme.colors.textSecondary },
  miniHeaderWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: "#F5F5F7",
    zIndex: 40,
  },
  floatWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 36,
    zIndex: 45,
  },
  miniHeader: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    zIndex: 40,
  },
  miniBtn: { width: 36, height: 36, alignItems: "center", justifyContent: "center" },
  miniCenter: { flex: 1, alignItems: "center" },
  miniBrand: { fontSize: 16, fontWeight: "600", color: "#1F1F23" },
  miniPrice: { fontSize: 14, color: "#FA1F4B" },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: theme.colors.background,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.colors.border,
  },
  qtyWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.full,
    overflow: "hidden",
  },
  qtyBtn: { paddingHorizontal: 14, paddingVertical: 10 },
  qtyText: { fontSize: 15, fontWeight: "700", color: theme.colors.text, minWidth: 24, textAlign: "center" },
  addBtn: {
    flex: 1,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.full,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  addBtnDisabled: { backgroundColor: colors.neutral[300] },
  addBtnText: { color: "#fff", fontSize: 15, fontWeight: "800" },

  /* buy bar */
  buyBar: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: "#fff",
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.06)",
  },
  buyNowBtn: {
    flex: 1,
    backgroundColor: "#EA580C",
    borderRadius: 14,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  buyNowText: { color: "#fff", fontSize: 19, fontWeight: "600" },
  addCartBtn: {
    flex: 1.6,
    backgroundColor: "#2563EB",
    borderRadius: 14,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  addCartText: { color: "#fff", fontSize: 19, fontWeight: "600" },
  stepperBtn: {
    flex: 1.6,
    backgroundColor: "#2563EB",
    borderRadius: 14,
    height: 52,
    flexDirection: "row",
    alignItems: "center",
  },
  stepperSide: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  stepperSign: { color: "#fff", fontSize: 26, fontWeight: "500", lineHeight: 30 },
  stepperCount: {
    color: "#fff",
    fontSize: 19,
    fontWeight: "600",
    minWidth: 28,
    textAlign: "center",
  },
  buyBtnDisabled: {
    flex: 1,
    backgroundColor: "#F0F0F3",
    borderRadius: 14,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  buyBtnDisabledText: { color: "#8A8A96", fontSize: 19, fontWeight: "600" },

  /* toast */
  toast: {
    position: "absolute",
    alignSelf: "center",
    backgroundColor: "rgba(15,23,42,0.92)",
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  toastText: { color: "#fff", fontSize: 13, fontWeight: "600" },

  /* sheets */
  sheetOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "flex-end",
  },
  sheetBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheetPanel: {
    backgroundColor: "#F5F5F7",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "80%",
    overflow: "hidden",
  },
  sheetPanelTall: { maxHeight: "88%" },
  sheetPanelWhite: { backgroundColor: "#fff" },
  sheetHandleWrap: { alignItems: "center", paddingTop: 12, paddingBottom: 8 },
  sheetHandle: {
    width: 40,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#D4D4DC",
  },
  sheetScroll: { flexGrow: 0 },
  sheetScrollPad: { paddingHorizontal: 20, paddingBottom: 32 },
  sheetScrollParts: { paddingHorizontal: 8, paddingBottom: 8 },
  sheetTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#1F1F23",
    marginTop: 4,
  },
  sheetSub: {
    fontSize: 14,
    color: "#8A8A96",
    marginTop: 4,
    marginBottom: 16,
    lineHeight: 20,
  },
  sheetBody: {
    fontSize: 15,
    color: "rgba(31,31,35,0.8)",
    lineHeight: 22,
  },
  sheetRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#E4E4EA",
  },
  sheetRowKey: { fontSize: 15, color: "#1F1F23" },
  sheetRowVal: { fontSize: 15, color: "#8A8A96" },
  sheetFooter: { paddingHorizontal: 20, paddingTop: 8 },

  /* parts sheet */
  partsWrap: { gap: 8 },
  planCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
  },
  planImg: {
    position: "absolute",
    top: 16,
    right: 16,
    width: 64,
    height: 76,
    borderRadius: 12,
    backgroundColor: "#F6F6F9",
  },
  planTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#1F1F23",
    lineHeight: 26,
    paddingRight: 76,
  },
  timeline: {
    position: "relative",
    marginTop: 16,
    paddingLeft: 40,
  },
  tlGreenLine: {
    position: "absolute",
    left: 13,
    top: 14,
    width: 3,
    height: 40,
    borderRadius: 2,
    backgroundColor: "#22C55E",
  },
  tlFadeLine: {
    position: "absolute",
    left: 13,
    top: 64,
    bottom: 0,
    width: 3,
    borderRadius: 2,
    backgroundColor: "#C7C7D1",
  },
  tlDotActive: {
    position: "absolute",
    left: 3,
    top: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#22C55E",
    alignItems: "center",
    justifyContent: "center",
  },
  tlDotInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#fff",
  },
  tlDotIdle: {
    position: "absolute",
    left: 9,
    top: 54,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#A1A1AA",
  },
  tlFirst: {
    height: 24,
    fontSize: 16,
    fontWeight: "500",
    color: "#16A34A",
    paddingRight: 60,
  },
  tlRest: { marginTop: 22 },
  tlRestTitle: { fontSize: 16, color: "#1F1F23" },
  tlSub: { fontSize: 14, color: "#8A8A96" },
  tlSubGap: { marginTop: 4 },
  explainerCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
  },
  explainerTitle: {
    fontSize: 19,
    fontWeight: "600",
    color: "#1F1F23",
    lineHeight: 25,
  },
  explainerRow: { flexDirection: "row", gap: 16, marginTop: 16 },
  explainerIcon: { width: 24, height: 24, marginTop: 1 },
  explainerText: { flex: 1 },
  explainerRowTitle: {
    fontSize: 16,
    lineHeight: 22,
    color: "#1F1F23",
  },
  explainerRowSub: {
    fontSize: 14,
    lineHeight: 20,
    color: "#8A8A96",
    marginTop: 2,
  },
  feeBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#1F1F23",
    alignItems: "center",
    justifyContent: "center",
  },
  feeBadgeText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  partsCta: {
    backgroundColor: "#2563EB",
    borderRadius: 20,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
  },
  priceCta: {
    backgroundColor: "#005BFE",
    borderRadius: 20,
    paddingVertical: 10,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  priceCtaSub: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 13,
    fontWeight: "500",
  },
  partsCtaDisabled: { backgroundColor: colors.neutral[300] },
  partsCtaText: { color: "#fff", fontSize: 18, fontWeight: "600" },

  /* price sheet */
  priceCardOuter: {
    backgroundColor: "#f6f7fb",
    borderRadius: 20,
    padding: 10,
    marginTop: 10,
  },
  priceCardWalletInner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  priceWalletIcon: { width: 40, height: 40 },
  priceCardPlainRow: { paddingHorizontal: 6, paddingTop: 8 },
  pricePlainAmounts: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 8,
  },
  priceCardAmount: {
    fontSize: 17,
    fontWeight: "600",
    color: "#1F1F23",
  },
  priceCardOld: {
    fontSize: 13,
    color: "#8A8A96",
    textDecorationLine: "line-through",
  },
  cheaperCard: {
    backgroundColor: "#f6f7fb",
    borderRadius: 20,
    marginTop: 10,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    overflow: "hidden",
  },
  cheaperThumb: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: "#fff",
  },
  cheaperTitle: {
    fontSize: 15,
    fontWeight: "500",
    color: "#1F1F23",
  },
  cheaperFrom: {
    fontSize: 13,
    color: "#8A8A96",
    marginTop: 2,
  },
  cheaperCountPill: {
    backgroundColor: "#E9EAEF",
    borderRadius: 10,
    minWidth: 30,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  cheaperCount: {
    fontSize: 15,
    fontWeight: "700",
    color: "#6B6B76",
  },
  priceCardLabelWallet: {
    fontSize: 12,
    fontWeight: "500",
    color: "#2563EB",
    marginTop: 2,
  },
  priceCardLabel: {
    fontSize: 12,
    fontWeight: "500",
    color: "#8A8A96",
    marginTop: 2,
  },
  priceNote: {
    fontSize: 13,
    color: "#8A8A96",
    marginTop: 12,
    lineHeight: 18,
  },
  saleEnds: {
    fontSize: 13,
    color: "#E11D48",
    fontWeight: "700",
    marginTop: 10,
  },

  /* about sheet */
  aboutDesc: {
    fontSize: 15,
    lineHeight: 22,
    color: "rgba(31,31,35,0.8)",
    marginTop: 8,
  },
  aboutHeading: {
    fontSize: 17,
    fontWeight: "600",
    color: "#1F1F23",
    marginTop: 20,
  },
  aboutRow: {
    flexDirection: "row",
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#E4E4EA",
  },
  aboutKey: { width: "42%", fontSize: 15, color: "#8A8A96" },
  aboutVal: { width: "58%", fontSize: 15, color: "#1F1F23" },
});
