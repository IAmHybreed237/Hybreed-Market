import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import Svg, { Circle, Path, Polyline } from "react-native-svg";
import VerifiedBadge from "./VerifiedBadge";
import { gt, useT } from "../lib/i18n";
import { useCart } from "../lib/cart";
import {
  getFirstOffer,
  getRegion,
  getVariantPrice,
  listProducts,
  mediaAsset,
  type Product,
} from "../lib/data";
import { shortProductName } from "../lib/product-name";

const walletIcon = require("../../assets/img/wallet-icon.png");
const cartIcon = require("../../assets/img/cart-icon.png");

const num = (n: number) =>
  Math.round(n).toLocaleString("fr-FR").replace(/[   ]/g, " ");

const StarIcon = () => (
  <Svg width={14} height={14} viewBox="0 0 24 24" fill="#F59E0B">
    <Path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z" />
  </Svg>
);

const DotsIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={5} r={2.2} fill="#1F1F23" />
    <Circle cx={12} cy={12} r={2.2} fill="#1F1F23" />
    <Circle cx={12} cy={19} r={2.2} fill="#1F1F23" />
  </Svg>
);

const CheckCircle = ({ on }: { on: boolean }) => (
  <View
    style={[
      favStyles.checkCircle,
      on && { backgroundColor: "#2563EB", borderColor: "#2563EB" },
    ]}
  >
    {on && (
      <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
        <Polyline
          points="20 6 9 17 4 12"
          stroke="#FFFFFF"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    )}
  </View>
);

/** Horizontally scrollable row of similar-item thumbs; last tile = "All". */
const SimilarRow = ({ product }: { product: Product }) => {
  const t = useT();
  const { width } = useWindowDimensions();
  const [items, setItems] = useState<Product[] | null>(null);

  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        const region = await getRegion();
        if (!region) return;
        const cat = product.categories?.[0]?.id;
        const { products } = await listProducts({
          regionId: region.id,
          categoryId: cat,
          limit: 12,
        });
        if (dead) return;
        setItems(products.filter(p => p.id !== product.id).slice(0, 10));
      } catch {
        if (!dead) setItems([]);
      }
    })();
    return () => {
      dead = true;
    };
  }, [product.id]);

  if (items == null || items.length === 0) return null;

  const inner = width - 24; // card padding 12 each side (card is full width)
  const tile = inner / 6.5;
  const openAll = () =>
    router.push({
      pathname: "/search",
      params: { similar: product.id },
    } as never);

  return (
    <View>
      <Pressable style={favStyles.similarHead} onPress={openAll}>
        <Text style={favStyles.similarLabel}>{t("card.similar")}</Text>
        <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
          <Polyline
            points="9 6 15 12 9 18"
            stroke="#2563EB"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Pressable>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8, paddingRight: 4 }}
      >
        {items.map(p => {
          const uri = p.thumbnail
            ? mediaAsset(p.thumbnail, "thumb")
            : undefined;
          return (
            <Pressable
              key={p.id}
              style={[favStyles.simTile, { width: tile, height: tile * 1.4 }]}
              onPress={() => router.push(`/product/${p.handle}` as never)}
            >
              {uri && (
                <Image
                  source={{ uri }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                />
              )}
            </Pressable>
          );
        })}
        <Pressable
          style={[
            favStyles.simTile,
            favStyles.simAll,
            { width: tile, height: tile * 1.4 },
          ]}
          onPress={openAll}
        >
          <Text style={favStyles.simAllText}>{t("shared.all")}</Text>
          <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
            <Polyline
              points="9 6 15 12 9 18"
              stroke="#2563EB"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Pressable>
      </ScrollView>
    </View>
  );
};

/** Full-width favorites-style card: photo left, details + delivery pill
 *  right, similar-items strip below. */
export const FavoriteCard = ({
  product: p,
  selecting = false,
  selected = false,
  onToggleSelect,
  onMenuPress,
}: {
  product: Product;
  selecting?: boolean;
  selected?: boolean;
  onToggleSelect?: () => void;
  onMenuPress?: () => void;
}) => {
  const t = useT();
  const { addItem } = useCart();
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const v = p.variants?.[0];
  const pv = getVariantPrice(v);
  const price = pv.amount;
  const compare =
    v?.calculated_price?.original_amount != null &&
    price != null &&
    (v.calculated_price.original_amount ?? 0) > price
      ? v.calculated_price.original_amount
      : null;
  const discounted = compare != null;
  const seller = p.seller?.name || gt("mpc.seller_fallback");
  const rating = p.metadata?.rating ?? null;
  const reviews = p.metadata?.reviews ?? null;
  const variantText =
    v?.options?.map(o => o.value).filter(Boolean).join(" / ") || null;
  const img = p.thumbnail ? mediaAsset(p.thumbnail, "card") : undefined;
  const dest = `/product/${p.handle}` as never;

  const add = async () => {
    if (busy) return;
    setBusy(true);
    try {
      let offerId = v?.offer_id;
      if (!offerId) {
        const region = await getRegion();
        const offer = await getFirstOffer({
          productId: p.id,
          regionId: region?.id,
        });
        offerId = offer?.id;
      }
      if (offerId) await addItem(offerId, 1);
    } catch {
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={favStyles.card}>
      <Pressable
        style={favStyles.cardMain}
        onPress={() =>
          selecting ? onToggleSelect?.() : router.push(dest)
        }
      >
        <View style={favStyles.cardImage}>
          {!loaded && img != null && (
            <View style={[StyleSheet.absoluteFill, favStyles.imgSkel]} />
          )}
          {img ? (
            <Image
              source={{ uri: img }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              onLoad={() => setLoaded(true)}
            />
          ) : (
            <View style={[StyleSheet.absoluteFill, favStyles.imgSkel]} />
          )}
        </View>

        <View style={favStyles.cardBody}>
          <View style={favStyles.priceRow}>
            <Image
              source={walletIcon}
              style={favStyles.walletIcon}
              tintColor={discounted ? "#E11D48" : "#2563EB"}
              contentFit="contain"
            />
            <Text
              style={[favStyles.price, { color: discounted ? "#E11D48" : "#2563EB" }]}
            >
              {price != null ? `${num(price)} XAF` : "—"}
            </Text>
            {compare != null && (
              <Text style={favStyles.compare}>{num(compare)}</Text>
            )}
          </View>
          <View style={favStyles.sellerRow}>
            {p.seller?.is_premium ? <VerifiedBadge size={14} /> : null}
            <Text style={favStyles.seller} numberOfLines={1}>
              {seller}
            </Text>
          </View>
          <Text style={favStyles.title} numberOfLines={2}>
            {shortProductName(p.title)}
          </Text>
          {variantText != null && (
            <Text style={favStyles.variant} numberOfLines={1}>
              {variantText}
            </Text>
          )}
          {rating != null && (
            <View style={favStyles.ratingRow}>
              <StarIcon />
              <Text style={favStyles.rating}>{rating}</Text>
              {reviews != null && (
                <Text style={favStyles.reviews} numberOfLines={1}>
                  · {reviews} reviews
                </Text>
              )}
            </View>
          )}
          <Pressable
            style={[favStyles.deliveryBtn, busy && { opacity: 0.6 }]}
            onPress={add}
            disabled={busy}
          >
            <Image
              source={cartIcon}
              style={favStyles.cartIconImg}
              contentFit="contain"
            />
            <Text style={favStyles.deliveryText}>{t("card.tomorrow")}</Text>
          </Pressable>
        </View>
      </Pressable>

      {selecting && (
        <View style={favStyles.checkPosCard} pointerEvents="none">
          <CheckCircle on={selected} />
        </View>
      )}

      {!selecting && onMenuPress && (
        <Pressable style={favStyles.dotsBtn} onPress={onMenuPress} hitSlop={6}>
          <DotsIcon />
        </Pressable>
      )}

      {!selecting && <SimilarRow product={p} />}
    </View>
  );
};

export const favStyles = StyleSheet.create({
  headerIconImg: { width: 22, height: 22 },
  listIconImg: { width: 38, height: 38 },
  listPillIcon: { width: 36, height: 36 },
  selCheck: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#C9C9D1",
    alignItems: "center",
    justifyContent: "center",
  },
  selListIcon: { width: 22, height: 22 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 12,
    marginHorizontal: -12,
  },
  cardMain: { flexDirection: "row", gap: 12 },
  cardImage: {
    width: 96,
    height: 120,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#F0F0F3",
  },
  imgSkel: { backgroundColor: "#E8E8EE" },
  checkPosCard: {
    position: "absolute",
    top: 14,
    right: 14,
  },
  dotsBtn: {
    position: "absolute",
    top: 14,
    right: 14,
    padding: 4,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#C9C9D1",
    backgroundColor: "rgba(255,255,255,0.85)",
    alignItems: "center",
    justifyContent: "center",
  },
  cardBody: { flex: 1 },
  priceRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  walletIcon: { width: 17, height: 17 },
  price: { fontSize: 16, fontWeight: "600", color: "#1F1F23" },
  compare: {
    fontSize: 12,
    color: "#8A8A96",
    textDecorationLine: "line-through",
  },
  sellerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 4,
  },
  seller: { fontSize: 13, color: "#1F1F23", flexShrink: 1 },
  title: { fontSize: 15, color: "rgba(31,31,35,0.75)", marginTop: 3, lineHeight: 19 },
  variant: { fontSize: 12, color: "#8A8A96", marginTop: 3 },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 4,
  },
  rating: { fontSize: 13, fontWeight: "600", color: "#1F1F23" },
  reviews: { fontSize: 12, color: "#8A8A96", flexShrink: 1 },
  deliveryBtn: {
    marginTop: 10,
    height: 40,
    borderRadius: 13,
    backgroundColor: "#2563EB",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    paddingHorizontal: 18,
    alignSelf: "flex-start",
  },
  cartIconImg: { width: 19, height: 19 },
  deliveryText: { color: "#FFFFFF", fontSize: 14, fontWeight: "600" },
  similarHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 14,
    marginBottom: 8,
  },
  similarLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1F1F23",
  },
  simTile: {
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#F0F0F3",
  },
  simAll: {
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  simAllText: { fontSize: 13, fontWeight: "700", color: "#2563EB" },
});
