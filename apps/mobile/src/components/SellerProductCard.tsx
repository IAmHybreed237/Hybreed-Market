import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { useCart } from "../lib/cart";
import { shortProductName } from "../lib/product-name";
import { invalidateWishlistCache, useWishlist } from "../lib/wishlist";
import VerifiedBadge from "./VerifiedBadge";
import { WhatsAppGate } from "./WhatsAppGate";
import { gt, useT } from "../lib/i18n";
import { mediaAsset, type Offer } from "../lib/data";

const walletIcon = require("../../assets/img/wallet-icon.png");
const cartIcon = require("../../assets/img/cart-icon.png");

const num = (n: number) =>
  Math.round(n).toLocaleString("fr-FR").replace(/[  ]/g, " ");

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

const CardHeartIcon = ({ filled }: { filled: boolean }) => (
  <Svg width={26} height={26} viewBox="0 0 24 24">
    <Path
      d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"
      fill={filled ? "#EF4444" : "none"}
      stroke={filled ? "#EF4444" : "#FFFFFF"}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

/** Same look as the search-results card, driven by the offer's own data. */
export const SellerProductCard = ({
  offer,
  cardW,
}: {
  offer: Offer;
  cardW: number;
}) => {
  const t = useT();
  const { cart, addItem, updateQuantity, refresh } = useCart();
  const { liked, toggle: toggleLike } = useWishlist(offer.product?.id);
  const [likeGate, setLikeGate] = useState(false);
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const p = offer.product;
  const price = offer.calculated_price?.calculated_amount ?? null;
  const orig = offer.calculated_price?.original_amount;
  const compare = orig != null && price != null && orig > price ? orig : null;
  const discountPct =
    compare != null && price != null && compare > 0
      ? Math.round((1 - price / compare) * 100)
      : null;
  const sellerName = offer.seller?.name || gt("mpc.seller_fallback");
  const img = p?.thumbnail ? mediaAsset(p.thumbnail, "card") : undefined;
  const imgH = cardW * (4 / 3);

  const open = () => p?.handle && router.push(`/product/${p.handle}` as never);

  const line = (cart?.items || []).find(
    (i) =>
      i.product_id === p?.id ||
      i.product?.id === p?.id ||
      i.offer?.product_id === p?.id,
  );
  const qty = line?.quantity ?? 0;

  const add = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (qty > 0 && line?.id) await updateQuantity(line.id, qty + 1);
      else await addItem(offer.id, 1);
      await refresh();
    } catch {
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={[styles.card, { width: cardW }]}>
      {/* image */}
      <Pressable style={[styles.cardImage, { height: imgH }]} onPress={open}>
        {img ? (
          <>
            {!loaded && (
              <View style={[StyleSheet.absoluteFill, styles.imgSkeleton]} />
            )}
            <Image
              source={{ uri: img }}
              style={StyleSheet.absoluteFill}
              contentFit="cover"
              recyclingKey={img}
              onLoad={() => setLoaded(true)}
            />
          </>
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.noImage]} />
        )}
        <Pressable
          style={[styles.cardOverlayBtn, { top: 12, left: 12 }]}
          onPress={() =>
            p?.title &&
            router.push({ pathname: "/search", params: { q: p.title } } as never)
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
          <CardHeartIcon filled={liked} />
        </Pressable>
        {discountPct != null && (
          <View style={styles.badgeCol} pointerEvents="none">
            <View style={[styles.cardBadge, { backgroundColor: "#DBEAFE" }]}>
              <Text
                style={[styles.cardBadgeText, { color: "#2563EB" }]}
                numberOfLines={1}
              >
                -{discountPct}%
              </Text>
            </View>
          </View>
        )}
      </Pressable>

      {/* text block */}
      <Pressable style={styles.cardText} onPress={open}>
        <View style={styles.priceRow}>
          <Image
            source={walletIcon}
            style={styles.walletIcon}
            tintColor={discountPct != null ? "#E11D48" : "#2563EB"}
            contentFit="contain"
          />
          <View>
            <Text
              style={[
                styles.priceText,
                { color: discountPct != null ? "#E11D48" : "#2563EB" },
              ]}
            >
              {price != null ? `${num(price)} XAF` : "—"}
            </Text>
            {compare != null && (
              <Text style={styles.compareText} numberOfLines={1}>
                {num(compare)} XAF
              </Text>
            )}
          </View>
        </View>
        <View style={styles.sellerRow}>
          {offer.seller?.is_premium ? <VerifiedBadge size={14} /> : null}
          <Text style={styles.sellerText} numberOfLines={1}>
            {sellerName}
          </Text>
        </View>
        <Text style={styles.titleText} numberOfLines={1}>
          {shortProductName(p?.title ?? "")}
        </Text>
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
            <Text style={styles.cartPillText}>{t("card.tomorrow")}</Text>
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
          reason={gt("mpc.gate_reason")}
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
  card: { marginBottom: 2 },
  cardImage: {
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
    position: "relative",
  },
  imgSkeleton: { backgroundColor: "#E8E8EE" },
  noImage: { backgroundColor: "#F0F0F3" },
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
  cardText: { paddingHorizontal: 12, paddingTop: 6 },
  priceRow: { flexDirection: "row", alignItems: "flex-start", gap: 6 },
  walletIcon: { width: 19, height: 19, marginTop: 2 },
  priceText: { fontSize: 16, fontWeight: "600" },
  compareText: {
    fontSize: 12,
    color: "#6B6B76",
    textDecorationLine: "line-through",
  },
  sellerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 4,
  },
  sellerText: { fontSize: 15, color: "#1F1F23", flexShrink: 1 },
  titleText: { fontSize: 15, color: "rgba(31,31,35,0.85)", marginTop: 2 },
  cartWrap: { marginTop: 12, marginHorizontal: 8 },
  cartPill: {
    height: 38,
    borderRadius: 14,
    backgroundColor: "#2563EB",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  cartPillText: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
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
  cartBadgeText: { color: "#FFFFFF", fontSize: 11, fontWeight: "700" },
});
