import { MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { router } from "expo-router";
import { Image } from "expo-image";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Modal,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  createAnimatedComponent,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Line, Path, Polyline } from "react-native-svg";
import { useCart } from "../lib/cart";
import { useT } from "../lib/i18n";
import { trackCartAdd } from "../lib/analytics";
import { shortProductName } from "../lib/product-name";
import { invalidateWishlistCache, useWishlist } from "../lib/wishlist";
import VerifiedBadge from "./VerifiedBadge";
import { WhatsAppGate } from "./WhatsAppGate";
import {
  getFirstOffer,
  getRegion,
  getVariantPrice,
  hideProduct,
  listOffers,
  reportProduct,
  mediaAsset,
  unhideProduct,
  type HideReason,
  type Offer,
  type Product,
  type ProductVariant,
} from "../lib/data";

const walletIcon = require("../../assets/img/wallet-icon.png");
const cartIcon = require("../../assets/img/cart-icon.png");
const cameraSearchIcon = require("../../assets/img/icons/camera-search.png");

const SheetPanel = createAnimatedComponent(View as any);

type VariantOption = NonNullable<ProductVariant["options"]>[number];

const optionKey = (o: VariantOption, i: number) =>
  o.option_id ?? o.option?.id ?? o.option?.title ?? String(i);

/** App convention: static backdrop, panel slides up on mount. */
const SlideUpPanel = ({
  style,
  children,
}: {
  style?: object;
  children: React.ReactNode;
}) => {
  const { height } = useWindowDimensions();
  const slideY = useSharedValue(height);
  useEffect(() => {
    slideY.value = withTiming(0, {
      duration: 280,
      easing: Easing.bezier(0.32, 0.72, 0, 1),
    });
  }, [slideY, height]);
  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: slideY.value }],
  }));
  return <SheetPanel style={[style, anim]}>{children}</SheetPanel>;
};

const EyeOffIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Path
      d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"
      stroke="#1f2937"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Line x1={1} y1={1} x2={23} y2={23} stroke="#1f2937" strokeWidth={1.9} strokeLinecap="round" />
    <Path
      d="M9.9 9.9a3 3 0 0 0 4.24 4.24"
      stroke="#1f2937"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const HeartIcon = ({ filled }: { filled: boolean }) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill={filled ? "#EF4444" : "none"}>
    <Path
      d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"
      stroke={filled ? "#EF4444" : "#1f2937"}
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const CheckIcon = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="20 6 9 17 4 12"
      stroke="#FFFFFF"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const StarIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24" fill="#F59E0B">
    <Path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
  </Svg>
);

// web: `${Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")} XAF`
const fmt = (n: number) =>
  `${Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")} XAF`;

type Badge = { label: string; bg: string; fg: string; leftRadius: number };

export const MobileProductCard = ({
  product: p,
  cardWidth,
  href,
  similarSearch,
  showWallet = true,
}: {
  product: Product;
  cardWidth?: number;
  href?: string;
  similarSearch?: boolean;
  showWallet?: boolean;
}) => {
  const { width } = useWindowDimensions();
  const t = useT();
  // web grid: px-3 section, 2 cols, columnGap 4px
  const cardW = cardWidth ?? (width - 24 - 4) / 2;
  const dest = (href ?? `/product/${p.handle}`) as never;
  const imageH = (cardW * 4) / 3;

  const [hidden, setHidden] = useState(false);
  const [hideReason, setHideReason] = useState<string | null>(null);
  const [hideDone, setHideDone] = useState(false);

  const REASON_MAP: Record<string, HideReason> = {
    "Already purchased": "purchased",
    "Not Interested": "not_interested",
    "Bad Content": "bad_content",
  };

  const confirmHide = (label: string) => {
    setHideReason(label);
    const reason = REASON_MAP[label] ?? "not_interested";
    hideProduct(p.id, reason);
    if (reason === "bad_content") reportProduct(p.id, "bad_content");
    setHideDone(true);
  };

  const undoHide = () => {
    setHideDone(false);
    setHideReason(null);
    setHidden(false);
    unhideProduct(p.id);
  };
  const { liked, toggle: toggleLike } = useWishlist(p.id);
  const [likeGate, setLikeGate] = useState(false);
  const [checked, setChecked] = useState(false);
  const [slide, setSlide] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const { addItem, cart } = useCart();
  const insets = useSafeAreaInsets();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sheetOffers, setSheetOffers] = useState<Offer[] | null>(null);
  const [sheetBusy, setSheetBusy] = useState(false);

  const images: string[] = (
    (p.images?.map(i => i.url).filter(Boolean).length
      ? p.images.map(i => i.url)
      : [p.thumbnail]
    ).filter(Boolean) as string[]
  ).map((u) => mediaAsset(u, "card") as string);

  const v = p.variants?.[0];
  const pv = getVariantPrice(v);
  const price = pv.amount;
  // compare-at anchor: seller-set metadata wins over price-list original —
  // resolved centrally in getVariantPrice
  const compare = pv.compare;
  const discounted = compare != null;
  const onSale =
    p.metadata?.sale === true ||
    String(p.metadata?.badge ?? "").trim().toUpperCase() === "SALE";
  const discountPct =
    discounted && price != null && compare != null && compare > 0
      ? Math.round((1 - price / compare) * 100)
      : null;
  const priceColor = onSale || discounted ? "#E11D48" : "#2563EB";
  const walletColor = priceColor;
  const seller = p.seller?.name || t("mpc.seller_fallback");
  const rating = p.metadata?.rating ?? null;
  const reviews = p.metadata?.reviews ?? null;

  const badges: Badge[] = [];
  if (onSale) badges.push({ label: t("mpc.sale_badge"), bg: "#E11D48", fg: "#FFFFFF", leftRadius: 6 });
  else if (discounted && discountPct)
    badges.push({ label: `-${discountPct}%`, bg: "#EFF6FF", fg: "#2563EB", leftRadius: 6 });
  else if (p.best_price)
    badges.push({ label: t("mpc.best_price_badge"), bg: "#ECFDF5", fg: "#059669", leftRadius: 6 });
  if (
    p.metadata?.badge &&
    String(p.metadata.badge).trim().toUpperCase() !== "SALE"
  )
    badges.push({
      label: String(p.metadata.badge),
      bg: "#F3E8FF",
      fg: "#7C3AED",
      leftRadius: 6,
    });

  const cartQty = (cart?.items ?? []).reduce(
    (sum, i) =>
      i.product_id === p.id ||
      i.product?.id === p.id ||
      i.offer?.product_id === p.id
        ? sum + (i.quantity ?? 1)
        : sum,
    0,
  );

  const needsPicker = (p.variants?.length ?? 0) > 1;

  const confirmAdd = async (offerId: string) => {
    // instant feedback before the server round-trip; revert if it fails
    setChecked(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await addItem(offerId, 1);
      trackCartAdd({
        id: p.id,
        categoryIds: (p.categories ?? []).map(c => c.id),
        price: getVariantPrice(p.variants?.[0]).amount ?? null,
      });
    } catch {
      setChecked(false);
      return false;
    }
    setTimeout(() => setChecked(false), 1200);
    return true;
  };

  const addToCart = async () => {
    try {
      if (needsPicker) {
        setSheetOpen(true);
        // variants carry offer_id/price/stock — rows render instantly; only
        // fetch offers as a fallback when a variant lacks a direct link
        if (
          sheetOffers === null &&
          (p.variants ?? []).some(v => !v.offer_id)
        ) {
          const region = await getRegion();
          const { offers } = await listOffers({
            productId: p.id,
            regionId: region?.id,
          });
          setSheetOffers(offers);
        }
        return;
      }
      // variant already carries the buybox offer — skip the extra fetch
      let offerId = p.variants?.[0]?.offer_id;
      if (!offerId) {
        const region = await getRegion();
        const offer = await getFirstOffer({
          productId: p.id,
          regionId: region?.id,
        });
        offerId = offer?.id;
      }
      if (!offerId) return;
      await confirmAdd(offerId);
    } catch {}
  };

  // Option groups whose values actually differ between variants — shared
  // attributes ("Condition: New", "Color: Black" when every variant is
  // black) aren't a choice, so they stay out of the picker entirely.
  const differingKeys = useMemo(() => {
    const all = p.variants ?? [];
    const keys = new Set<string>();
    (all[0]?.options ?? []).forEach((o, i) => {
      const key = o.option_id ?? o.option?.id ?? o.option?.title ?? String(i);
      const distinct = new Set(
        all.map(
          other =>
            other.options?.find(
              (oo, j) =>
                (oo.option_id ?? oo.option?.id ?? oo.option?.title ??
                  String(j)) === key,
            )?.value,
        ),
      );
      if (distinct.size > 1) keys.add(key);
    });
    return keys;
  }, [p.variants]);

  const variantLabel = (v: ProductVariant) => {
    const values = (v.options ?? [])
      .filter((o, i) => differingKeys.has(optionKey(o, i)))
      .map(o => o.value)
      .filter(Boolean);
    if (values.length) return values.join(" / ");
    return v.options?.length
      ? v.options.map(o => o.value).filter(Boolean).join(" / ")
      : v.title || t("mpc.default_variant");
  };

  // "Choose a size" / "choose a color" — named after the groups that differ
  const pickerPrompt = useMemo(() => {
    const titles: string[] = [];
    (p.variants?.[0]?.options ?? []).forEach((o, i) => {
      const title = o.option?.title;
      if (title && differingKeys.has(optionKey(o, i))) titles.push(title);
    });
    if (!titles.length) return t("mpc.choose_option");
    const joined = titles.map(x => x.toLowerCase()).join(" & ");
    return t("mpc.choose_axes", { axes: joined });
  }, [differingKeys, p.variants, t]);

  const variantPrice = (v: ProductVariant) => {
    const offer = sheetOffers?.find(o => o.variant_id === v.id);
    return (
      getVariantPrice(v).amount ??
      offer?.calculated_price?.calculated_amount
    );
  };

  const variantStock = (v: ProductVariant) => {
    const offer = sheetOffers?.find(o => o.variant_id === v.id);
    return v.inventory_quantity ?? offer?.inventory_quantity ?? null;
  };

  const pickVariant = async (v: ProductVariant) => {
    if (sheetBusy) return;
    const offerId =
      v.offer_id ??
      sheetOffers?.find(o => o.variant_id === v.id)?.id ??
      sheetOffers?.[0]?.id;
    if (!offerId) return;
    setSheetBusy(true);
    try {
      if (await confirmAdd(offerId)) setSheetOpen(false);
    } catch {
    } finally {
      setSheetBusy(false);
    }
  };

  const onScrollEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setSlide(Math.round(e.nativeEvent.contentOffset.x / cardW));
  };

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const idx = Math.round(e.nativeEvent.contentOffset.x / cardW);
    setSlide(prev => (prev === idx ? prev : idx));
  };

  return (
    <View style={[styles.card, { width: cardW }]}>
      {/* image card */}
      <View>
        <View style={[styles.imageCard, { height: imageH }]}>
          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            snapToInterval={cardW}
            decelerationRate="fast"
            scrollEventThrottle={16}
            onScroll={onScroll}
            onMomentumScrollEnd={onScrollEnd}
            style={styles.imageScroll}
          >
            {images.length ? (
              images.map((src, i) => (
                <Pressable
                  key={i}
                  style={{ width: cardW, height: imageH }}
                  onPress={() => router.push(dest)}
                >
                  {!loaded && i === 0 && (
                    <View style={[StyleSheet.absoluteFill, styles.skeleton]} />
                  )}
                  <Image
                    source={{ uri: src }}
                    style={StyleSheet.absoluteFill}
                    contentFit="cover"
                    onLoad={() => i === 0 && setLoaded(true)}
                  />
                </Pressable>
              ))
            ) : (
              <Pressable
                style={[styles.noImage, { width: cardW, height: imageH }]}
                onPress={() => router.push(dest)}
              >
                <Text style={styles.noImageText}>{t("mpc.no_image")}</Text>
              </Pressable>
            )}
          </ScrollView>

          {/* hide / visual search - top-left */}
          {similarSearch ? (
            <Pressable
              style={[styles.circleBtn, styles.hideBtn]}
              onPress={() =>
                router.push({
                  pathname: "/search",
                  params: { similar: p.id },
                })
              }
              accessibilityLabel={t("card.similar")}
              hitSlop={4}
            >
              <Image
                source={cameraSearchIcon}
                style={styles.searchIconImg}
                contentFit="contain"
              />
            </Pressable>
          ) : (
            <Pressable
              style={[styles.circleBtn, styles.hideBtn]}
              onPress={() => setHidden(true)}
              accessibilityLabel="Not interested"
              hitSlop={4}
            >
              <EyeOffIcon />
            </Pressable>
          )}

          {/* like - top-right */}
          <Pressable
            style={[styles.circleBtn, styles.likeBtn]}
            onPress={() => {
              void toggleLike().then(ok => {
                if (!ok) setLikeGate(true);
              });
            }}
            accessibilityLabel="Like"
            hitSlop={4}
          >
            <HeartIcon filled={liked} />
          </Pressable>

          {/* badges - bottom-left stack */}
          <View style={styles.badgeStack} pointerEvents="none">
            {badges.slice(0, 3).map(b => (
              <View
                key={b.label}
                style={[
                  styles.badge,
                  {
                    backgroundColor: b.bg,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    { color: b.fg },
                  ]}
                  numberOfLines={1}
                >
                  {b.label}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* add-to-cart - bottom-right, overlapping edge */}
        <View style={styles.cartWrap} pointerEvents="box-none">
          <View style={styles.cartRing}>
            <Pressable
              style={styles.cartBtn}
              onPress={addToCart}
              accessibilityLabel={t("pdp.add_to_cart")}
            >
              {checked ? (
                <CheckIcon />
              ) : (
                <Image
                  source={cartIcon}
                  style={styles.cartIconImg}
                  contentFit="contain"
                />
              )}
            </Pressable>
            {cartQty > 0 && (
              <View style={styles.cartBadge} pointerEvents="none">
                <Text style={styles.cartBadgeText}>
                  {cartQty > 99 ? "99+" : cartQty}
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>

      {/* dots below image */}
      {images.length <= 1 && <View style={styles.dotsSpacer} />}
      {images.length > 1 && (
        <View style={styles.dots}>
          {images.slice(0, 5).map((_, i) => (
            <View
              key={i}
              style={[
                styles.dot,
                i === slide
                  ? { width: 10, backgroundColor: "#2563EB" }
                  : { width: 4, backgroundColor: "#d1d5db" },
              ]}
            />
          ))}
        </View>
      )}

      {/* text block */}
      <Pressable
        style={styles.info}
        onPress={() => router.push(dest)}
      >
        <View style={styles.priceRow}>
          {showWallet && (
            <Image
              source={walletIcon}
              style={styles.walletIcon}
              tintColor={walletColor}
              contentFit="contain"
            />
          )}
          <View>
            <Text style={[styles.price, { color: priceColor }]}>
              {price != null ? fmt(price) : "-"}
            </Text>
            {discounted && compare != null && (
              <Text style={styles.compare}>{fmt(compare)}</Text>
            )}
          </View>
        </View>
        <View style={styles.sellerRow}>
          {p.seller?.is_premium ? <VerifiedBadge size={16} /> : null}
          <Text style={styles.seller} numberOfLines={1}>
            {seller}
          </Text>
        </View>
        <Text style={styles.title} numberOfLines={1}>
          {shortProductName(p.title)}
        </Text>
        {rating != null ? (
          <View style={styles.ratingRow}>
            <StarIcon />
            <Text style={styles.ratingValue}>{rating}</Text>
            <Text style={styles.ratingSep}>·</Text>
            <Text style={styles.reviews} numberOfLines={1}>
              {reviews} reviews
            </Text>
          </View>
        ) : (
          <View style={styles.ratingRow} />
        )}
      </Pressable>

      {/* hidden overlay */}
      {hidden && (
        <View style={styles.hideOverlay}>
          {hideDone ? (
            <View style={styles.hideBody}>
              <MaterialCommunityIcons
                name="eye-off-outline"
                size={30}
                color="#fff"
              />
              <Text style={styles.hideTitle}>{t("mpc.hide_done_title")}</Text>
              <Text style={styles.hideSub}>
                {hideReason === "Bad Content"
                  ? t("mpc.hide_review")
                  : t("mpc.hide_less")}
              </Text>
              <Pressable style={styles.hideUndoBtn} onPress={undoHide}>
                <Text style={styles.hideUndoText}>{t("mpc.undo")}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.hideBody}>
                <Text style={styles.hideTitle}>{t("mpc.hide_title")}</Text>
                <Text style={styles.hideSub}>
                  {t("mpc.hide_sub")}
                </Text>
                <View style={styles.hideReasons}>
                  {["Already purchased", "Not Interested", "Bad Content"].map(
                    r => (
                      <Pressable
                        key={r}
                        style={styles.hideReasonBtn}
                        onPress={() => confirmHide(r)}
                      >
                        <Text style={styles.hideReasonText} numberOfLines={1}>
                          {t(r === "Already purchased" ? "mpc.reason_purchased" : r === "Not Interested" ? "mpc.reason_not_interested" : "mpc.reason_bad_content")}
                        </Text>
                      </Pressable>
                    ),
                  )}
                </View>
              </View>
              <Pressable
                style={styles.hideCancel}
                onPress={() => setHidden(false)}
              >
                <Text style={styles.hideCancelText}>{t("shared.cancel")}</Text>
              </Pressable>
            </>
          )}
        </View>
      )}

      {/* variant picker sheet */}
      <Modal
        visible={sheetOpen}
        transparent
        animationType="none"
        onRequestClose={() => setSheetOpen(false)}
      >
        <View style={styles.sheetWrap}>
          <Pressable style={styles.sheetScrim} onPress={() => setSheetOpen(false)} />
          <SlideUpPanel
            style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}
          >
            <View style={styles.sheetHandleWrap}>
              <View style={styles.sheetHandle} />
            </View>
            <Text style={styles.sheetTitle} numberOfLines={2}>
              {shortProductName(p.title)}
            </Text>
            <Text style={styles.sheetSub}>{pickerPrompt}</Text>
            <ScrollView
              style={styles.sheetList}
              keyboardShouldPersistTaps="handled"
            >
              {(p.variants ?? []).map(v => {
                const price = variantPrice(v);
                const stock = variantStock(v);
                const soldOut = stock !== null && stock <= 0;
                return (
                  <Pressable
                    key={v.id}
                    style={[styles.variantRow, soldOut && { opacity: 0.45 }]}
                    disabled={sheetBusy || soldOut}
                    onPress={() => pickVariant(v)}
                  >
                    <Text style={styles.variantLabel} numberOfLines={1}>
                      {variantLabel(v)}
                    </Text>
                    <Text style={styles.variantPrice}>
                      {price != null ? fmt(price) : "-"}
                      {soldOut ? `  ·  ${t("mpc.sold_out")}` : ""}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </SlideUpPanel>
        </View>
      </Modal>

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

const styles = StyleSheet.create({
  card: {},
  imageCard: {
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#f1f1f4",
  },
  imageScroll: {
    flex: 1,
  },
  skeleton: {
    backgroundColor: "#e5e5ea",
  },
  noImage: {
    alignItems: "center",
    justifyContent: "center",
  },
  noImageText: {
    fontSize: 12,
    color: "#9ca3af",
  },
  circleBtn: {
    position: "absolute",
    top: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.7)",
    alignItems: "center",
    justifyContent: "center",
  },
  hideBtn: { left: 12 },
  likeBtn: { right: 12 },
  badgeStack: {
    position: "absolute",
    bottom: 12,
    left: 0,
    flexDirection: "column",
    gap: 4,
    alignItems: "flex-start",
    maxWidth: "70%",
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderTopRightRadius: 999,
    borderBottomRightRadius: 999,
    borderTopLeftRadius: 6,
    borderBottomLeftRadius: 6,
    maxWidth: "100%",
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600",
  },
  cartWrap: {
    position: "absolute",
    bottom: -12,
    right: 10,
  },
  cartRing: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  cartIconImg: {
    width: 20,
    height: 20,
  },
  searchIconImg: {
    width: 20,
    height: 20,
  },
  cartBtn: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  cartBadge: {
    position: "absolute",
    top: -6,
    right: -6,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  cartBadgeText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 14,
  },
  dots: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 5,
    marginTop: 2,
  },
  dotsSpacer: { height: 4, marginTop: 2 },
  dot: {
    height: 4,
    borderRadius: 999,
  },
  info: {
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 4,
    gap: 3,
  },
  priceRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 6,
  },
  walletIcon: {
    width: 18,
    height: 18,
    marginTop: 2,
  },
  price: {
    fontSize: 17,
    fontWeight: "500",
    lineHeight: 22,
  },
  compare: {
    fontSize: 14,
    color: "#9ca3af",
    textDecorationLine: "line-through",
  },
  sellerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  seller: {
    flexShrink: 1,
    fontSize: 15,
    color: "#1f2937",
  },
  title: {
    fontSize: 15,
    color: "#374151",
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 18,
  },
  ratingValue: {
    fontSize: 14,
    fontWeight: "500",
    color: "#1f2937",
  },
  ratingSep: {
    fontSize: 14,
    color: "#6B7280",
  },
  reviews: {
    flexShrink: 1,
    fontSize: 14,
    color: "#6B7280",
  },
  hideOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(15,15,20,0.88)",
    borderRadius: 14,
    alignItems: "center",
    paddingHorizontal: 12,
    paddingTop: 20,
    paddingBottom: 14,
  },
  hideBody: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  hideTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
  },
  hideSub: {
    fontSize: 12,
    color: "rgba(255,255,255,0.65)",
    textAlign: "center",
    lineHeight: 16,
    marginBottom: 10,
  },
  hideReasons: {
    alignSelf: "stretch",
    gap: 8,
  },
  hideReasonBtn: {
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: "center",
  },
  hideReasonBtnActive: {
    backgroundColor: "#2563EB",
  },
  hideReasonText: {
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(255,255,255,0.9)",
  },
  hideCancel: {
    alignSelf: "center",
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  hideCancelText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#60A5FA",
  },
  hideUndoBtn: {
    marginTop: 14,
    paddingHorizontal: 22,
    paddingVertical: 9,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.6)",
  },
  hideUndoText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#fff",
  },
  sheetWrap: {
    flex: 1,
    justifyContent: "flex-end",
  },
  sheetScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  sheetHandleWrap: {
    alignItems: "center",
    paddingVertical: 8,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D4D4DB",
  },
  sheetTitle: {
    fontSize: 17,
    fontWeight: "700",
    color: "#1F2937",
  },
  sheetSub: {
    fontSize: 13,
    color: "#6B7280",
    marginTop: 2,
    marginBottom: 8,
  },
  sheetList: {
    maxHeight: 380,
  },
  variantRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    gap: 12,
  },
  variantLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: "500",
    color: "#1F2937",
  },
  variantPrice: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1F2937",
  },
});
