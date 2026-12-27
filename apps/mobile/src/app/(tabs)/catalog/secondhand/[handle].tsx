import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Dimensions,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Polyline } from "react-native-svg";
import { SkeletonBox } from "../../../../components/Skeleton";
import { useT } from "../../../../lib/i18n";
import VerifiedBadge from "../../../../components/VerifiedBadge";

import {
  formatXaf,
  getProductByHandle,
  getProductImage,
  getProductPrice,
  getRegion,
  listSecondhandProducts,
  type Product,
  mediaAsset,
} from "../../../../lib/data";
import { demoSecondhand } from "../../../../lib/demo";
import { theme } from "../../../../theme";

const { width: SCREEN_W } = Dimensions.get("window");
const IMG_H = (SCREEN_W * 4) / 3;

const stroke = {
  fill: "none",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const BackIcon = ({ size = 20 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke}>
    <Polyline points="15 18 9 12 15 6" stroke="#fff" strokeWidth={2.2} />
  </Svg>
);

const HeartIcon = ({
  size = 20,
  filled = false,
}: {
  size?: number;
  filled?: boolean;
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"
      fill={filled ? "#EF4444" : "none"}
      stroke={filled ? "#EF4444" : "#fff"}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const ShareIcon = ({ size = 20 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke}>
    <Circle cx={18} cy={5} r={3} stroke="#fff" strokeWidth={2} />
    <Circle cx={6} cy={12} r={3} stroke="#fff" strokeWidth={2} />
    <Circle cx={18} cy={19} r={3} stroke="#fff" strokeWidth={2} />
    <Path d="M8.6 10.6l6.8-4.2M8.6 13.4l6.8 4.2" stroke="#fff" strokeWidth={2} />
  </Svg>
);

const ChevronRight = ({ size = 16, color = "#8A8A96" }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke}>
    <Polyline points="9 18 15 12 9 6" stroke={color} strokeWidth={2} />
  </Svg>
);

const StarIcon = ({ size = 14 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M12 2l3 6.3L22 9.3l-5 4.9L18.2 21 12 17.8 5.8 21 7 14.2 2 9.3l7-1z"
      fill="#F59E0B"
    />
  </Svg>
);

// compact listing card used for "other listings" and suggestions
const MiniCard = ({ p, width }: { p: Product; width: number }) => {
  const t = useT();
  const img = getProductImage(p);
  const cardImg = img ? mediaAsset(img, "card") : null;
  const price = getProductPrice(p);
  return (
    <Pressable
      style={{ width }}
      onPress={() => router.push(`/catalog/secondhand/${p.handle}` as never)}
    >
      <View style={[styles.miniImgWrap, { height: (width * 4) / 3 }]}>
        {cardImg ? (
          <Image
            source={{ uri: cardImg }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={150}
          />
        ) : (
          <Text style={styles.miniNoImg}>{t("shp.no_image")}</Text>
        )}
      </View>
      <Text style={styles.miniTitle} numberOfLines={2}>
        {p.title}
      </Text>
      <Text style={styles.miniPrice}>{formatXaf(price?.amount)}</Text>
    </Pressable>
  );
};

export default function SecondhandProductScreen() {
  const t = useT();
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewInstance>(null);

  const [product, setProduct] = useState<Product | null>(null);
  const [pool, setPool] = useState<Product[]>([]);
  const [loaded, setLoaded] = useState<string | null>(null);
  const [fav, setFav] = useState(false);
  const [sellerY, setSellerY] = useState(0);
  const loading = loaded !== handle;

  useEffect(() => {
    let alive = true;
    (async () => {
      const region = await getRegion();
      let prod: Product | null = null;
      if (region) {
        prod = await getProductByHandle(handle, region.id).catch(() => null);
      }
      // dev fixtures back the page until real secondhand stock exists
      prod ??= __DEV__
        ? (demoSecondhand.find(p => p.handle === handle) ?? null)
        : null;
      if (!alive) return;
      setProduct(prod);
      setLoaded(handle);
      // related sections stream in after — same as the main page, which
      // doesn't block its render on recommendations
      let items: Product[] = [];
      if (region) {
        items = await listSecondhandProducts(region.id).catch(() => []);
      }
      if (items.length === 0 && __DEV__) items = demoSecondhand;
      if (!alive) return;
      setPool(items);
    })();
    return () => {
      alive = false;
    };
  }, [handle]);

  const seller = product?.seller;
  const rating = product?.metadata?.rating;
  const reviews = product?.metadata?.reviews;

  const sellerListings = pool.filter(
    p =>
      p.id !== product?.id &&
      seller?.id != null &&
      p.seller?.id === seller.id,
  );
  const suggestions = pool.filter(p => p.id !== product?.id);

  const shareProduct = () =>
    Share.share({
      message: `${product?.title ?? t("shp.fallback_title")} — ${t("shp.share_suffix")}`,
    }).catch(() => {});

  const scrollToSeller = () =>
    scrollRef.current?.scrollTo({ y: sellerY - 12, animated: true });

  const img = getProductImage(product);
  const price = getProductPrice(product);
  const miniW = (SCREEN_W - 32 - 20) / 3; // 3-up inside the padded cards

  return (
    <View style={styles.safe}>
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        {/* hero image + overlay buttons */}
        <View style={styles.heroWrap}>
          {loading ? (
            <SkeletonBox color="#E7E7EA" style={StyleSheet.absoluteFill} />
          ) : img ? (
            <Image
              source={{ uri: mediaAsset(img!, "card") }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              transition={200}
            />
          ) : (
            <View style={styles.heroNoImg}>
              <Text style={styles.miniNoImg}>{t("shp.no_image")}</Text>
            </View>
          )}
          <Pressable
            style={[styles.overlayBtn, { top: insets.top + 12, left: 16 }]}
            onPress={() => router.back()}
          >
            <BackIcon />
          </Pressable>
          <View style={[styles.overlayRight, { top: insets.top + 12, right: 16 }]}>
            <Pressable
              style={styles.overlayBtn}
              onPress={() => setFav(f => !f)}
            >
              <HeartIcon filled={fav} />
            </Pressable>
            <Pressable style={styles.overlayBtn} onPress={shareProduct}>
              <ShareIcon />
            </Pressable>
          </View>
        </View>

        {/* secondhand strip attached to the bottom of the image */}
        <Pressable style={styles.strip} onPress={scrollToSeller}>
          <Text style={styles.stripBold}>{t("shp.strip")}</Text>
          <Text style={styles.stripDot}> · </Text>
          <Text style={styles.stripText}>{t("shp.strip_items")}</Text>
          <ChevronRight size={16} />
        </Pressable>

        {loading ? (
          <View style={styles.body}>
            {/* price + offer pill */}
            <View style={styles.priceRow}>
              <SkeletonBox
                color="#E7E7EA"
                style={{ height: 28, width: "45%", borderRadius: 8 }}
              />
              <SkeletonBox
                color="#E7E7EA"
                style={{ height: 40, width: 110, borderRadius: 20 }}
              />
            </View>
            {/* delivery card */}
            <SkeletonBox
              color="#E7E7EA"
              style={{ height: 64, borderRadius: 20 }}
            />
            {/* description card */}
            <View style={styles.card}>
              <SkeletonBox
                color="#E7E7EA"
                style={{ height: 14, width: "35%" }}
              />
              <SkeletonBox
                color="#E7E7EA"
                style={{ height: 13, width: "90%", marginTop: 12 }}
              />
              <SkeletonBox
                color="#E7E7EA"
                style={{ height: 13, width: "65%", marginTop: 8 }}
              />
            </View>
            {/* seller card */}
            <View style={styles.card}>
              <View style={styles.sellerRow}>
                <SkeletonBox
                  color="#E7E7EA"
                  style={{ width: 44, height: 44, borderRadius: 22 }}
                />
                <View style={{ flex: 1 }}>
                  <SkeletonBox
                    color="#E7E7EA"
                    style={{ height: 15, width: "55%" }}
                  />
                  <SkeletonBox
                    color="#E7E7EA"
                    style={{ height: 12, width: "30%", marginTop: 6 }}
                  />
                </View>
              </View>
            </View>
          </View>
        ) : !product ? (
          <View style={styles.body}>
            <Text style={styles.notFound}>{t("shp.not_found")}</Text>
          </View>
        ) : (
          <View style={styles.body}>
            {/* price + make offer */}
            <View style={styles.priceRow}>
              <Text style={styles.price}>{formatXaf(price?.amount)}</Text>
              <Pressable
                style={styles.offerBtn}
                onPress={() =>
                  Alert.alert(
                    t("shp.make_offer"),
                    t("shp.offer_soon"),
                  )
                }
              >
                <Text style={styles.offerBtnText}>{t("shp.make_offer")}</Text>
              </Pressable>
            </View>

            {/* delivery */}
            <Pressable
              style={styles.card}
              onPress={() =>
                Alert.alert(
                  t("shp.delivery_terms"),
                  t("shp.delivery_terms_body"),
                )
              }
            >
              <View style={styles.deliveryTopRow}>
                <Text style={styles.deliveryDays}>{t("shp.delivery_days")}</Text>
                <View style={styles.deliveryTerms}>
                  <Text style={styles.deliveryTermsText}>{t("shp.full_terms")}</Text>
                  <ChevronRight size={16} />
                </View>
              </View>
              <Text style={styles.deliverySub}>
                {t("shp.delivery_sub")}
              </Text>
            </Pressable>

            {/* description */}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>{t("shp.description")}</Text>
              <Text style={styles.descText}>
                {product.description?.trim() ||
                  t("shp.no_description")}
              </Text>
            </View>

            {/* seller */}
            <View
              style={styles.card}
              onLayout={e => setSellerY(e.nativeEvent.layout.y)}
            >
              <View style={styles.sellerRow}>
                {seller?.logo ? (
                  <Image
                    source={{ uri: mediaAsset(seller.logo.replace("/svg", "/png"), "thumb") }}
                    style={styles.sellerAvatar}
                    contentFit="cover"
                  />
                ) : (
                  <View style={styles.sellerAvatarFallback}>
                    <Text style={styles.sellerAvatarInitial}>
                      {(seller?.name ?? "S").charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}
                <View style={styles.sellerTextCol}>
                  <View style={styles.sellerNameRow}>
                    <Text style={styles.sellerName} numberOfLines={1}>
                      {seller?.name ?? t("shp.seller_fallback")}
                    </Text>
                    {seller?.is_premium ? <VerifiedBadge size={16} /> : null}
                  </View>
                  {rating != null ? (
                    <View style={styles.ratingRow}>
                      <StarIcon />
                      <Text style={styles.ratingText}>{rating}</Text>
                      {reviews != null && (
                        <Text style={styles.reviewsText}>
                          · {t("pdp.review_count", { count: reviews })}
                        </Text>
                      )}
                    </View>
                  ) : (
                    <Text style={styles.sellerSub}>{t("shp.individual_seller")}</Text>
                  )}
                </View>
              </View>
            </View>

            {/* other listings from this seller */}
            {sellerListings.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {t("shp.other_listings", { name: seller?.name ?? t("shp.this_seller") })}
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.miniRow}
                >
                  {sellerListings.map(p => (
                    <MiniCard key={p.id} p={p} width={miniW} />
                  ))}
                </ScrollView>
              </View>
            )}

            {/* sell promo */}
            <Pressable
              style={styles.promoCard}
              onPress={() => router.push("/catalog/secondhand/sell" as never)}
            >
              <View style={styles.promoText}>
                <Text style={styles.promoTitle}>{t("shp.sell_promo")}</Text>
                <Text style={styles.promoSub}>
                  {t("sh.sell_ad_sub")}
                </Text>
              </View>
              <View style={styles.promoImgWrap}>
                <Image
                  source={require("../../../../../assets/img/sell-hero.png")}
                  style={StyleSheet.absoluteFill}
                  contentFit="contain"
                />
              </View>
            </Pressable>

            {/* suggestions */}
            {suggestions.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>{t("shp.also_like")}</Text>
                <View style={styles.suggestGrid}>
                  {suggestions.slice(0, 6).map(p => (
                    <MiniCard key={p.id} p={p} width={miniW} />
                  ))}
                </View>
              </View>
            )}
          </View>
        )}
      </ScrollView>

    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F5F5F7" },
  content: { paddingBottom: 32 },

  heroWrap: { height: IMG_H, backgroundColor: "#ECECF0" },
  heroNoImg: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  overlayBtn: {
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

  strip: {
    marginTop: -18,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  stripBold: { fontSize: 13, fontWeight: "700", color: "#1F1F23" },
  stripDot: { fontSize: 13, color: "#8A8A96" },
  stripText: { fontSize: 13, color: "#8A8A96" },

  body: { marginTop: 16, gap: 8 },
  notFound: {
    marginTop: 40,
    textAlign: "center",
    fontSize: 16,
    color: "#8A8A96",
  },

  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  price: { fontSize: 22, fontWeight: "700", color: "#1F1F23" },
  offerBtn: {
    height: 40,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  offerBtnText: { fontSize: 14, fontWeight: "600", color: "#FFFFFF" },

  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F1F23",
    marginBottom: 8,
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

  descText: { fontSize: 14, lineHeight: 20, color: "#5A5A64" },

  sellerRow: { flexDirection: "row", alignItems: "center" },
  sellerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
    backgroundColor: "#E4E4EA",
  },
  sellerAvatarFallback: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
    backgroundColor: "#1F1F23",
    alignItems: "center",
    justifyContent: "center",
  },
  sellerAvatarInitial: { fontSize: 18, fontWeight: "700", color: "#FFFFFF" },
  sellerTextCol: { flex: 1, minWidth: 0 },
  sellerNameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  sellerName: {
    fontSize: 17,
    fontWeight: "600",
    color: "#1F1F23",
    flexShrink: 1,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  ratingText: { fontSize: 13, fontWeight: "600", color: "#1F1F23" },
  reviewsText: { fontSize: 13, color: "#8A8A96" },
  sellerSub: { fontSize: 13, color: "#8A8A96", marginTop: 2 },

  miniRow: { gap: 10 },
  miniImgWrap: {
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#F0F0F3",
    alignItems: "center",
    justifyContent: "center",
  },
  miniNoImg: { fontSize: 11, color: "#9CA3AF" },
  miniTitle: { fontSize: 12, color: "#1F1F23", marginTop: 6 },
  miniPrice: { fontSize: 13, fontWeight: "700", color: "#1F1F23", marginTop: 2 },

  promoCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
  },
  promoText: { flex: 1, paddingRight: 12 },
  promoTitle: { fontSize: 16, fontWeight: "700", color: "#1F1F23" },
  promoSub: { fontSize: 13, color: "#8A8A96", marginTop: 4 },
  promoImgWrap: { width: 72, height: 72 },

  suggestGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
});
