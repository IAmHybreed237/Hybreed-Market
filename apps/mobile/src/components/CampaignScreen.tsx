import { languageTag, useT } from "../lib/i18n";
import { flagGradient, prettifyKey } from "../lib/flags";
import { router } from "expo-router";
import { Image } from "expo-image";
import React, { useEffect, useMemo, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Svg, { Polyline } from "react-native-svg";
import { CssGradient } from "./CssGradient";
import { MobileProductCard } from "./MobileProductCard";
import { SkeletonBox } from "./Skeleton";
import { ICONS as TAB_ICONS } from "./WebTabBar";
import { useCart } from "../lib/cart";
import {
  categorySubtreeIds,
  getProductImage,
  getRegion,
  getSiteFlags,
  listCategories,
  listProducts,
  mediaAsset,
  type Category,
  type Product,
} from "../lib/data";

const designerImg = require("../../assets/img/offers/designer.png");

const fmtXaf = (amount?: number | null) =>
  amount == null
    ? "—"
    : `${Math.round(amount).toLocaleString(languageTag())} XAF`;

const TAB_ITEMS = [
  { name: "index", route: "/(tabs)" },
  { name: "catalog", route: "/(tabs)/catalog" },
  { name: "wallet", route: "/(tabs)/wallet" },
  { name: "cart", route: "/(tabs)/cart" },
  { name: "profile", route: "/(tabs)/profile" },
] as const;

const BLUE_GRADIENT = {
  angle: 180,
  stops: [
    { offset: 0, color: "#38A3FF" },
    { offset: 0.3, color: "#1C7DFF" },
    { offset: 0.6, color: "#0F52D9" },
    { offset: 1, color: "#072A8D" },
  ],
};

const BackIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" stroke="#FFFFFF">
    <Polyline
      points="15 18 9 12 15 6"
      fill="none"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const dealInfo = (p: Product) => {
  const v = p.variants?.[0];
  const price = v?.calculated_price?.calculated_amount ?? null;
  const orig = v?.calculated_price?.original_amount ?? null;
  const pct =
    price != null && orig != null && orig > price
      ? Math.round((1 - price / orig) * 100)
      : null;
  const stock = v?.inventory_quantity ?? null;
  return { price, orig, pct, stock };
};

const inCategory = (p: Product, ids: Set<string>) =>
  !ids.size || (p.categories ?? []).some(c => ids.has(c.id));

const BLUE_SKEL = "rgba(255,255,255,0.16)";

const PillsSkeleton = () => (
  <View style={styles.pillsSkeleton}>
    {[76, 92, 64, 104, 82, 70].map((w, i) => (
      <SkeletonBox key={i} color={BLUE_SKEL} style={{ width: w, height: 34, borderRadius: 12 }} />
    ))}
  </View>
);

const DealCardSkeleton = () => (
  <View style={styles.dealCard}>
    <SkeletonBox style={styles.dealImgWrap} />
    <View style={styles.dealBody}>
      <SkeletonBox style={{ height: 14, width: "55%" }} />
      <SkeletonBox style={{ height: 11, width: "40%", marginTop: 6 }} />
      <SkeletonBox style={{ height: 10, width: "70%", marginTop: 9 }} />
      <SkeletonBox style={[styles.stockTrack, { marginTop: 8 }]} />
    </View>
  </View>
);

const RecCardSkeleton = ({ width }: { width: number }) => {
  const imgH = Math.round((width * 4) / 3);
  return (
    <View style={{ width }}>
      <SkeletonBox style={{ height: imgH, borderRadius: 14 }} />
      <SkeletonBox style={{ height: 15, width: "60%", marginTop: 10 }} />
      <SkeletonBox style={{ height: 12, width: "45%", marginTop: 6 }} />
      <SkeletonBox style={{ height: 13, width: "85%", marginTop: 6 }} />
    </View>
  );
};

export const CampaignScreen = ({ flagKey }: { flagKey: string }) => {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const { itemCount } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [cat, setCat] = useState<Category | null>(null);
  const [promoImage, setPromoImage] = useState<string | null>(null);
  const [title, setTitle] = useState(() =>
    flagKey === "default" ? "DEALS" : prettifyKey(flagKey).toUpperCase()
  );
  const [flagColors, setFlagColors] = useState<{ color1?: string; color2?: string }>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getSiteFlags().then(flags => {
      const flag = flags.find(f => f.key === flagKey);
      setPromoImage(flag?.image ?? null);
      if (flag?.label) setTitle(flag.label.toUpperCase());
      setFlagColors({ color1: flag?.color1, color2: flag?.color2 });
    });
  }, [flagKey]);

  useEffect(() => {
    (async () => {
      const region = await getRegion();
      if (!region) return;
      const [{ products: ps }, cats] = await Promise.all([
        listProducts({ regionId: region.id, limit: 60 }),
        listCategories(),
      ]);
      setProducts(ps);
      setCategories(
        [...cats].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0)),
      );
    })().finally(() => setLoading(false));
  }, []);

  const catIds = useMemo(
    () => new Set(cat ? categorySubtreeIds(categories, cat.id) : []),
    [cat, categories],
  );

  const filtered = useMemo(
    () => products.filter(p => inCategory(p, catIds)),
    [products, catIds],
  );

  const deals = useMemo(
    () =>
      filtered
        .map(p => ({ p, d: dealInfo(p) }))
        .filter(x => x.d.pct != null)
        .sort((a, b) => (b.d.pct ?? 0) - (a.d.pct ?? 0))
        .slice(0, 10)
        .map(x => x.p),
    [filtered],
  );

  const recommended = useMemo(() => {
    const dealIds = new Set(deals.map(d => d.id));
    return filtered.filter(p => !dealIds.has(p.id)).slice(0, 12);
  }, [filtered, deals]);

  const cardW = (screenW - 16 * 2 - 12) / 2;
  const gradientStops = flagGradient(flagColors.color1, flagColors.color2, BLUE_GRADIENT.stops);

  return (
    <View style={[styles.page, { backgroundColor: flagColors.color1 ?? "#1C7DFF" }]}>
      <StatusBar style="light" />
      <CssGradient angle={BLUE_GRADIENT.angle} stops={gradientStops} />

      <ScrollView
        style={StyleSheet.absoluteFill}
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
      >
        {/* header */}
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <Pressable
            style={styles.backBtn}
            onPress={() => router.back()}
            accessibilityLabel={t("bf.back")}
          >
            <BackIcon />
          </Pressable>
          <Text style={styles.pageTitle}>{title}</Text>
          <View style={styles.headerSpacer} />
        </View>

        {/* category pills */}
        {loading ? (
          <PillsSkeleton />
        ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pills}
        >
          <Pressable
            style={[styles.pill, !cat && styles.pillActive]}
            onPress={() => setCat(null)}
          >
            <Text style={[styles.pillText, !cat && styles.pillTextActive]}>
              All
            </Text>
          </Pressable>
          {categories.map(c => (
            <Pressable
              key={c.id}
              style={[styles.pill, cat?.id === c.id && styles.pillActive]}
              onPress={() => setCat(c)}
            >
              <Text
                style={[
                  styles.pillText,
                  cat?.id === c.id && styles.pillTextActive,
                ]}
              >
                {c.name}
              </Text>
            </Pressable>
          ))}
        </ScrollView>
        )}

        {/* hero banner */}
        <Image
          source={
            promoImage
              ? { uri: mediaAsset(promoImage, "card") }
              : designerImg
          }
          style={styles.heroImg}
          contentFit="contain"
        />

        {/* great deals */}
        <View style={styles.dealsHead}>
          <Text style={styles.dealsTitle}>{t("bf.great_deals")}</Text>
          <Pressable onPress={() => router.push("/(tabs)/catalog")}>
            <Text style={styles.dealsMore}>More &gt;</Text>
          </Pressable>
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.dealsRow}
        >
          {loading &&
            [0, 1, 2].map(i => <DealCardSkeleton key={i} />)}
          {!loading && deals.length === 0 && (
            <Text style={styles.emptyText}>{t("bf.no_deals_right_now")}</Text>
          )}
          {!loading &&
          deals.map(p => {
            const d = dealInfo(p);
            const img = getProductImage(p);
            const stockPct =
              d.stock != null ? Math.min(100, Math.max(8, d.stock * 12)) : 55;
            return (
              <Pressable
                key={p.id}
                style={styles.dealCard}
                onPress={() => router.push(`/product/${p.handle}`)}
              >
                <View style={styles.dealImgWrap}>
                  {img ? (
                    <Image
                      source={{ uri: mediaAsset(img, "card") }}
                      style={StyleSheet.absoluteFill}
                      contentFit="cover"
                    />
                  ) : null}
                </View>
                <View style={styles.dealBody}>
                  <View style={styles.dealPriceRow}>
                    <Text style={styles.dealPrice}>
                      {fmtXaf(d.price)}
                    </Text>
                    {d.pct != null && (
                      <Text style={styles.dealPct}>-{d.pct}%</Text>
                    )}
                  </View>
                  {d.orig != null && d.price != null && (
                    <Text style={styles.dealOrig}>
                      {fmtXaf(d.orig)}
                    </Text>
                  )}
                  <Text style={styles.dealStockText} numberOfLines={1}>
                    {d.stock != null && d.stock <= 3
                      ? t("bf.almost_sold_out")
                      : t("bf.just_a_few_left")}
                  </Text>
                  <View style={styles.stockTrack}>
                    <View
                      style={[
                        styles.stockFill,
                        { width: `${stockPct}%` },
                      ]}
                    />
                  </View>
                </View>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* recommended */}
        <View
          style={[
            styles.recSection,
            { paddingBottom: 100 + insets.bottom },
          ]}
        >
          <Text style={styles.recTitle}>{t("bf.recommended")}</Text>
          <View style={styles.recGrid}>
            {loading
              ? [0, 1, 2, 3, 4, 5].map(i => (
                  <RecCardSkeleton key={i} width={cardW} />
                ))
              : recommended.map(p => (
                  <MobileProductCard
                    key={p.id}
                    product={p}
                    cardWidth={cardW}
                  />
                ))}
          </View>
        </View>
      </ScrollView>

      {/* bottom nav */}
      <View style={[styles.tabNav, { paddingBottom: insets.bottom }]}>
        <View style={styles.tabRow}>
          {TAB_ITEMS.map(item => {
            const focused = item.name === "index";
            const color = focused ? "#2563EB" : "#6B7280";
            const Icon = TAB_ICONS[item.name] ?? TAB_ICONS.index;
            const badge =
              item.name === "cart"
                ? itemCount
                : item.name === "profile"
                  ? 1
                  : 0;
            return (
              <Pressable
                key={item.name}
                onPress={() => router.push(item.route)}
                style={({ pressed }) => [
                  styles.tabItem,
                  pressed && { opacity: 0.8, transform: [{ scale: 0.92 }] },
                ]}
                accessibilityRole="button"
                accessibilityLabel={item.name}
              >
                <View style={styles.tabIconWrap}>
                  <Icon color={color} active={focused} />
                  {badge > 0 ? (
                    <View style={styles.tabBadge}>
                      <Text style={styles.tabBadgeText}>
                        {badge > 9 ? "9+" : badge}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#1C7DFF" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 2,
    gap: 8,
  },
  backBtn: {
    width: 44,
    height: 44,
    marginLeft: -12,
    alignItems: "center",
    justifyContent: "center",
  },
  pageTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 22,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  headerSpacer: { width: 32 },
  pills: {
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  pillsSkeleton: {
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 4,
  },
  pill: {
    height: 34,
    paddingHorizontal: 18,
    borderRadius: 12,
    backgroundColor: "rgba(0,70,180,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  pillActive: { backgroundColor: "rgba(255,255,255,0.22)" },
  pillText: { color: "#FFFFFF", fontSize: 14, fontWeight: "400" },
  pillTextActive: { fontWeight: "700" },
  heroImg: {
    height: 70,
    width: "100%",
    marginTop: 42,
  },
  dealsHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 52,
  },
  dealsTitle: { color: "#FFFFFF", fontSize: 22, fontWeight: "600" },
  dealsMore: { color: "#FFFFFF", fontSize: 15, fontWeight: "600" },
  dealsRow: {
    gap: 6,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 4,
  },
  emptyText: { color: "rgba(255,255,255,0.7)", fontSize: 14, padding: 16 },
  dealCard: {
    width: 132,
    height: 195,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    padding: 10,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  dealImgWrap: {
    height: 108,
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: "#F0F0F3",
  },
  dealBody: { paddingTop: 10, gap: 2 },
  dealPriceRow: { flexDirection: "row", alignItems: "baseline", gap: 8 },
  dealPrice: { fontSize: 12, fontWeight: "700", color: "#EA3355" },
  dealPct: { fontSize: 12, fontWeight: "700", color: "#EA3355" },
  dealOrig: {
    fontSize: 13,
    color: "#9CA3AF",
    textDecorationLine: "line-through",
  },
  dealStockText: { fontSize: 12, fontWeight: "600", color: "#333" },
  stockTrack: {
    height: 4,
    borderRadius: 999,
    backgroundColor: "#E3E3E8",
    marginTop: 3,
    overflow: "hidden",
  },
  stockFill: { height: 4, borderRadius: 999, backgroundColor: "#F14556" },
  recSection: {
    flex: 1,
    marginTop: 24,
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    paddingTop: 20,
    paddingHorizontal: 16,
  },
  recTitle: {
    color: "#1F2937",
    fontSize: 24,
    fontWeight: "700",
    paddingHorizontal: 4,
    paddingBottom: 14,
  },
  recGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    paddingBottom: 30,
  },
  tabNav: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.08)",
  },
  tabRow: {
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "space-around",
    height: 56,
  },
  tabItem: {
    flex: 1,
    minWidth: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  tabIconWrap: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  tabBadge: {
    position: "absolute",
    top: 4,
    right: -8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#EF4444",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  tabBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
    lineHeight: 14,
  },
});
