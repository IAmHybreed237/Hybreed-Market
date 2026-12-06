import { useT } from "../../../../lib/i18n";
import { Image } from "expo-image";
import { useLocalSearchParams, router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  createAnimatedComponent,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Path, Polyline, Rect } from "react-native-svg";
import { apiFetch } from "../../../../lib/api";
import {
  getRegion,
  getSellerProfile,
  getSellerStats,
  listFollowedSellerIds,
  listSellerProducts,
  mediaAsset,
  type Offer,
  type SellerProfile,
  type SellerStats,
} from "../../../../lib/data";
import { trackSellerFollow } from "../../../../lib/analytics";
import { getCategoryAffinity } from "../../../../lib/behavior";
import VerifiedBadge from "../../../../components/VerifiedBadge";
import { SellerProductCard } from "../../../../components/SellerProductCard";
import { SkeletonBox } from "../../../../components/Skeleton";

const aboutOrdersIcon = require("../../../../../assets/img/about-orders.png");
const aboutRatingIcon = require("../../../../../assets/img/about-rating.png");
const aboutReviewsIcon = require("../../../../../assets/img/about-reviews.png");
const aboutCalendarIcon = require("../../../../../assets/img/about-calendar.png");

const stroke = {
  fill: "none",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const SheetPanel = createAnimatedComponent(View as any);

/** Bottom sheet: scrim fades, panel slides up on open and back down on close. */
const BottomSheet = ({
  open,
  onClose,
  style,
  children,
}: {
  open: boolean;
  onClose: () => void;
  style?: object | object[];
  children: React.ReactNode;
}) => {
  const { height } = useWindowDimensions();
  const slideY = useSharedValue(height);
  const fade = useSharedValue(0);
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) {
      setMounted(true);
      slideY.value = withTiming(0, {
        duration: 280,
        easing: Easing.bezier(0.32, 0.72, 0, 1),
      });
      fade.value = withTiming(1, { duration: 220 });
    } else if (mounted) {
      slideY.value = withTiming(height, {
        duration: 240,
        easing: Easing.bezier(0.55, 0.06, 0.68, 0.19),
      });
      fade.value = withTiming(0, { duration: 220 }, (fin) => {
        "worklet";
        if (fin) runOnJS(setMounted)(false);
      });
    }
  }, [open, mounted, slideY, fade, height]);

  const slide = useAnimatedStyle(() => ({
    transform: [{ translateY: slideY.value }],
  }));
  const bg = useAnimatedStyle(() => ({ opacity: fade.value }));

  if (!mounted) return null;
  return (
    <Modal
      transparent
      animationType="none"
      visible
      onRequestClose={onClose}
    >
      <View style={styles.sheetWrap}>
        <SheetPanel style={[styles.sheetBg, bg]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        </SheetPanel>
        <SheetPanel style={[style, slide]}>{children}</SheetPanel>
      </View>
    </Modal>
  );
};

const BackIcon = ({ size = 20, color = "#1F1F23" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke}>
    <Polyline points="15 18 9 12 15 6" stroke={color} strokeWidth={2.2} />
  </Svg>
);

const SearchIcon = ({ size = 16, color = "#8A8A96" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke}>
    <Circle cx={11} cy={11} r={7} stroke={color} strokeWidth={2} />
    <Path d="M21 21l-4.3-4.3" stroke={color} strokeWidth={2} />
  </Svg>
);

// swoosh share arrow — same glyph as the product page
const ShareIcon = ({ size = 20, color = "#1F1F23" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M5 16.5C10.5 16.5 14 13.5 15.5 8.5"
      stroke={color}
      strokeWidth={3}
      strokeLinecap="round"
      fill="none"
    />
    <Path d="M20.5 3L13.5 6.5 17 11Z" fill={color} />
  </Svg>
);

const HeartIcon = ({
  size = 20,
  filled = false,
  color = "#1F1F23",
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

const InfoIcon = ({ size = 20, color = "#8A8A96" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke}>
    <Circle cx={12} cy={12} r={9} stroke={color} strokeWidth={2} />
    <Path d="M12 8h.01M12 11v5" stroke={color} strokeWidth={2} />
  </Svg>
);

const ChatIcon = ({ size = 16 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke}>
    <Path
      d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"
      stroke="#2563EB"
      strokeWidth={1.8}
    />
  </Svg>
);

const CatalogIcon = ({ size = 16, color = "#FFFFFF" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Rect x={3.25} y={3.25} width={7.5} height={7.5} rx={2} fill={color} />
    <Rect x={13.25} y={3.25} width={7.5} height={7.5} rx={2} fill={color} />
    <Rect x={3.25} y={13.25} width={7.5} height={7.5} rx={2} fill={color} />
    <Rect x={13.25} y={13.25} width={7.5} height={7.5} rx={2} fill={color} />
  </Svg>
);

const StoreIcon = ({ size = 20, color = "#8A8A96" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke}>
    <Path
      d="M4 10.5V19a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8.5"
      stroke={color}
      strokeWidth={1.8}
    />
    <Path
      d="M3 6.5L4.5 3h15L21 6.5c0 1.6-1.3 3-3 3-1.3 0-2.4-.8-2.8-2-.4 1.2-1.5 2-3.2 2s-2.8-.8-3.2-2c-.4 1.2-1.5 2-2.8 2-1.7 0-3-1.4-3-3z"
      stroke={color}
      strokeWidth={1.8}
    />
    <Path d="M9.5 20v-5.5h5V20" stroke={color} strokeWidth={1.8} />
  </Svg>
);

const fmtCount = (n: number) =>
  n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k` : `${n}`;

const StatCell = ({ value, label }: { value: React.ReactNode; label: string }) => (
  <View style={styles.statCell}>
    {typeof value === "string" ? <Text style={styles.statValue}>{value}</Text> : value}
    <Text style={styles.statLabel}>{label}</Text>
  </View>
);

const AboutRow = ({
  icon,
  title,
  desc,
  value,
  last,
}: {
  icon: React.ReactNode;
  title: string;
  desc?: string;
  value?: string;
  last?: boolean;
}) => (
  <View style={styles.aboutRow}>
    <View style={styles.aboutIcon}>{icon}</View>
    <View
      style={[
        styles.aboutBody,
        !last && styles.aboutDivider,
        last && { paddingBottom: 18 },
      ]}
    >
      <View style={styles.aboutTop}>
        <Text style={styles.aboutTitle}>{title}</Text>
        {value != null ? <Text style={styles.aboutValue}>{value}</Text> : null}
      </View>
      {desc ? <Text style={styles.aboutDesc}>{desc}</Text> : null}
    </View>
  </View>
);

type Category = { id: string; name: string };

type SellerProduct = {
  offer: Offer;
  categories: Category[];
  discounted: boolean;
};

/**
 * Default shop ordering - relevance to this buyer, not insertion order:
 * 1. the product they tapped through from is pinned first
 * 2. items sharing that entry product's categories rank next
 * 3. items matching their long-term browsing affinities (local profile)
 * 4. discounted items boosted - price sensitivity is high in this market
 * 5. out-of-stock sinks regardless of relevance (dead click otherwise)
 * 6. newest first as the tiebreaker - a freshly stocked shop looks alive
 * Filtering (search/pills) never reorders - it only narrows this ranking.
 */
const rankSellerProducts = (
  list: SellerProduct[],
  entryProductId: string | undefined,
  affinity: Record<string, number>,
): SellerProduct[] => {
  const entry = entryProductId
    ? list.find((it) => it.offer.product_id === entryProductId)
    : undefined;
  const entryCats = new Set((entry?.categories ?? []).map((c) => c.id));

  const score = (it: SellerProduct) => {
    let s = 0;
    if (entryProductId && it.offer.product_id === entryProductId) s += 10000;
    if (it.categories.some((c) => entryCats.has(c.id))) s += 500;
    let aff = 0;
    for (const c of it.categories) aff += affinity[c.id] ?? 0;
    s += Math.min(200, aff * 40);
    if (it.discounted) s += 150;
    const stock = it.offer.inventory_quantity;
    if (stock != null && stock <= 0) s -= 100000;
    return s;
  };

  return [...list].sort((a, b) => {
    const d = score(b) - score(a);
    if (d !== 0) return d;
    const ta = a.offer.created_at ? +new Date(a.offer.created_at) : 0;
    const tb = b.offer.created_at ? +new Date(b.offer.created_at) : 0;
    return tb - ta;
  });
};

export default function SellerScreen() {
  const t = useT();
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [seller, setSeller] = useState<SellerProfile | null>(null);
  const [stats, setStats] = useState<SellerStats | null>(null);
  const [items, setItems] = useState<SellerProduct[] | null>(null);
  const [followed, setFollowed] = useState(false);
  const [query, setQuery] = useState("");
  const [pill, setPill] = useState<string | null>(null);
  const [infoOpen, setInfoOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const showToast = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(null), 2200);
  };

  const load = useCallback(async () => {
    if (!id) return;
    const region = await getRegion();
    const [p, s, follows, products, affinity] = await Promise.all([
      getSellerProfile(id),
      getSellerStats(id),
      listFollowedSellerIds(),
      region ? listSellerProducts(id, region.id) : Promise.resolve([]),
      getCategoryAffinity(),
    ]);
    setSeller(p);
    setStats(s);
    setFollowed(follows.has(id));
    setItems(
      rankSellerProducts(
        products.map((offer) => {
          const price = offer.calculated_price;
          const discounted =
            price?.original_amount != null &&
            price.calculated_amount != null &&
            price.original_amount > price.calculated_amount;
          const cats: Category[] = offer.product?.categories ?? [];
          return { offer, categories: cats, discounted };
        }),
        from || undefined,
        affinity,
      ),
    );
  }, [id, from]);

  useEffect(() => {
    void load();
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  };

  const pills = useMemo(() => {
    const cats = new Map<string, string>();
    let anySale = false;
    for (const it of items ?? []) {
      if (it.discounted) anySale = true;
      for (const c of it.categories) cats.set(c.id, c.name);
    }
    const list: { key: string; label: string }[] = [];
    for (const [cid, name] of cats) list.push({ key: `cat:${cid}`, label: name });
    if (anySale) list.push({ key: "sale", label: "Sale" });
    return list;
  }, [items]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items ?? []).filter((it) => {
      if (q && !(it.offer.product?.title ?? "").toLowerCase().includes(q))
        return false;
      if (pill === "sale" && !it.discounted) return false;
      if (pill?.startsWith("cat:")) {
        const cid = pill.slice(4);
        if (!it.categories.some((c) => c.id === cid)) return false;
      }
      return true;
    });
  }, [items, query, pill]);

  // how long the shop has worked with Hybreed — earliest listing date
  const tenure = useMemo(() => {
    const dates = (items ?? [])
      .map((it) => it.offer.created_at)
      .filter((d): d is string => !!d);
    if (!dates.length) return null;
    const start = new Date(Math.min(...dates.map((d) => +new Date(d))));
    const months = Math.max(
      0,
      Math.floor((Date.now() - start.getTime()) / (30.44 * 24 * 3600e3)),
    );
    if (months < 1) return t("sd.tenure_lt");
    const y = Math.floor(months / 12);
    const m = months % 12;
    const parts: string[] = [];
    if (y) parts.push(t(y === 1 ? "sd.year" : "sd.years", { count: y }));
    if (m) parts.push(t(m === 1 ? "sd.month" : "sd.months", { count: m }));
    return parts.join(" ");
  }, [items, t]);

  const share = async () => {
    try {
      await Share.share({
        message: t("sd.share", { name: seller?.name ?? t("sd.seller") }),
      });
    } catch {}
  };

  const toggleFollow = async () => {
    if (!id) return;
    const next = !followed;
    setFollowed(next);
    try {
      const data = await apiFetch<{ following?: boolean }>(
        `/store/seller-follow/${id}`,
        { method: "POST", auth: true },
      );
      if (typeof data.following === "boolean") setFollowed(data.following);
      if (next) trackSellerFollow(id);
    } catch {
      setFollowed(!next);
      showToast(t("sd.sign_in_to_like_sellers"));
    }
  };

  const logo = seller?.logo
    ? mediaAsset(seller.logo.replace("/svg", "/png"), "thumb")
    : null;
  const cardW = (width - 8 - 4) / 2;

  return (
    <View style={styles.safe}>
      {/* header row: back + search + share + like */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable style={styles.hBtn} onPress={() => router.back()}>
          <BackIcon size={31} />
        </Pressable>
        <View style={styles.searchPill}>
          <SearchIcon size={18} />
          <TextInput
            style={styles.searchInput}
            placeholder={`Search ${seller?.name ?? "shop"}`}
            placeholderTextColor="#8A8A96"
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
          />
        </View>
        <Pressable style={styles.hBtn} onPress={share}>
          <ShareIcon size={23} />
        </Pressable>
        <Pressable style={styles.hBtn} onPress={toggleFollow}>
          <HeartIcon size={23} filled={followed} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#2563EB"
            colors={["#2563EB"]}
            progressBackgroundColor="#FFFFFF"
          />
        }
      >
        {/* keeps the pull-down gap white instead of the grey page bg */}
        <View style={styles.overscrollCover} />
        {/* hero card body — scrolls with the page */}
        <View style={styles.hero}>
          {/* profile row: photo + name left, info right */}
          <Pressable style={styles.profileRow} onPress={() => setInfoOpen(true)}>
          {logo ? (
            <Image source={{ uri: logo }} style={styles.avatar} contentFit="cover" />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarLetter}>
                {(seller?.name ?? "?").slice(0, 1).toUpperCase()}
              </Text>
            </View>
          )}
          <View style={styles.profileText}>
            {seller ? (
              <View style={styles.nameRow}>
                <Text style={styles.sellerName} numberOfLines={1}>
                  {seller.name}
                </Text>
                {seller.is_premium ? <VerifiedBadge size={16} /> : null}
              </View>
            ) : (
              <SkeletonBox style={{ height: 18, width: 140 }} />
            )}
            <Text style={styles.sellerSub} numberOfLines={1}>
              {t("sd.store")}
            </Text>
          </View>
          <View style={styles.hBtn}>
            <InfoIcon />
          </View>
        </Pressable>

        {/* divider + stats row */}
        <View style={styles.divider} />
        <View style={styles.statsRow}>
          <StatCell
            value={
              stats && stats.reviews > 0 ? (
                <Text style={styles.statValue}>
                  <Text style={styles.statStar}>★</Text> {stats.avg_rating?.toFixed(1) ?? "–"}
                </Text>
              ) : (
                "—"
              )
            }
            label={stats ? t("sd.reviews_n", { count: fmtCount(stats.reviews) }) : t("sd.reviews")}
          />
          <StatCell
            value={
              stats ? (
                <View style={styles.statRow}>
                  <Image
                    source={aboutOrdersIcon}
                    style={{ width: 15, height: 15 }}
                    contentFit="contain"
                  />
                  <Text style={styles.statValue}>{fmtCount(stats.orders)}</Text>
                </View>
              ) : (
                "—"
              )
            }
            label={t("sd.orders")}
          />
          <StatCell
            value={
              stats ? (
                <View style={styles.statRow}>
                  <HeartIcon size={14} color="#8A8A96" />
                  <Text style={styles.statValue}>{fmtCount(stats.followers)}</Text>
                </View>
              ) : (
                "—"
              )
            }
            label={t("sd.likes")}
          />
        </View>

        {/* catalog + chat */}
        <View style={styles.actionRow}>
          <Pressable
            style={styles.catalogBtn}
            onPress={() =>
              router.push({
                pathname: "/seller/catalog",
                params: { seller_id: id ?? "", seller_name: seller?.name ?? "" },
              })
            }
          >
            <CatalogIcon size={20} />
            <Text style={styles.catalogBtnText}>{t("sd.catalog")}</Text>
          </Pressable>
          <Pressable
            style={styles.chatBtn}
            onPress={() => showToast(t("sd.chat_with_sellers_is_comin"))}
          >
            <ChatIcon />
          </Pressable>
        </View>
        </View>

        {/* filter pills — what applies to the seller's niche */}
        {pills.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillRow}
          >
            {pills.map((p) => (
              <Pressable
                key={p.key}
                style={[styles.pill, pill === p.key && styles.pillActive]}
                onPress={() => setPill((cur) => (cur === p.key ? null : p.key))}
              >
                <Text
                  style={[styles.pillText, pill === p.key && styles.pillTextActive]}
                >
                  {p.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

        {/* product grid */}
        {items == null ? (
          <View style={styles.grid}>
            {[0, 1, 2, 3].map((i) => (
              <SkeletonBox
                key={i}
                style={{ width: cardW, height: cardW * 2.1, borderRadius: 24 }}
              />
            ))}
          </View>
        ) : visible.length === 0 ? (
          <Text style={styles.empty}>
            {items.length === 0 ? t("sd.no_products_yet") : t("sd.nothing_matches")}
          </Text>
        ) : (
          <View style={styles.grid}>
            {visible.map(({ offer }) => (
              <SellerProductCard key={offer.id} offer={offer} cardW={cardW} />
            ))}
          </View>
        )}
        <View style={{ height: insets.bottom + 24 }} />
      </ScrollView>

      {/* info sheet */}
      <BottomSheet
        open={infoOpen}
        onClose={() => setInfoOpen(false)}
        style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}
      >
        <View style={styles.sheetHandleWrap}>
          <View style={styles.sheetHandle} />
        </View>
        <Text style={styles.sheetTitle}>{t("sd.about_the_store")}</Text>
        <View style={styles.aboutCard}>
              <AboutRow
                icon={
                  seller?.is_premium ? (
                    <VerifiedBadge size={24} />
                  ) : (
                    <StoreIcon size={22} />
                  )
                }
                title={seller?.is_premium ? t("sd.premium_store") : t("sd.store")}
                desc={
                  seller?.is_premium
                    ? "This is a large store that has passed a special inspection. Customers highly appreciate the quality of the goods."
                    : t("sd.an_official_hybreed_store")
                }
              />
              <AboutRow
                icon={
                  <Image
                    source={aboutOrdersIcon}
                    style={styles.aboutImg}
                    contentFit="contain"
                  />
                }
                title={t("sd.orders")}
                value={fmtCount(stats?.orders ?? 0)}
              />
              <AboutRow
                icon={
                  <Image
                    source={aboutCalendarIcon}
                    style={styles.aboutImg}
                    contentFit="contain"
                  />
                }
                title={t("sd.on_hybreed")}
                value={tenure ?? "—"}
              />
              <AboutRow
                icon={
                  <Image
                    source={aboutRatingIcon}
                    style={styles.aboutImg}
                    contentFit="contain"
                  />
                }
                title={t("sd.product_rating")}
                value={
                  stats?.avg_rating != null ? stats.avg_rating.toFixed(1) : "—"
                }
              />
              <AboutRow
                icon={
                  <Image
                    source={aboutReviewsIcon}
                    style={styles.aboutImg}
                    contentFit="contain"
                  />
                }
                title={t("sd.reviews")}
                value={fmtCount(stats?.reviews ?? 0)}
                last
              />
            </View>
            <Pressable style={styles.sheetClose} onPress={() => setInfoOpen(false)}>
              <Text style={styles.sheetCloseText}>{t("sd.got_it")}</Text>
            </Pressable>
      </BottomSheet>

      {toast && (
        <View style={styles.toast}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F5F5F7" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 26,
    backgroundColor: "#FFFFFF",
  },
  scroll: {
    flex: 1,
    marginTop: -16,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    backgroundColor: "#F5F5F7",
  },
  overscrollCover: {
    height: 600,
    marginTop: -600,
    backgroundColor: "#FFFFFF",
  },
  hero: {
    backgroundColor: "#FFFFFF",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    marginBottom: 6,
    overflow: "hidden",
  },
  hBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  searchPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 40,
    paddingHorizontal: 12,
    backgroundColor: "#F5F5F7",
    borderRadius: 12,
  },
  searchInput: { flex: 1, fontSize: 15, color: "#1F1F23", padding: 0 },
  profileRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 0,
    paddingBottom: 8,
    gap: 12,
  },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: "#E7E7EA" },
  avatarFallback: { alignItems: "center", justifyContent: "center" },
  avatarLetter: { fontSize: 22, fontWeight: "600", color: "#8A8A96" },
  profileText: { flex: 1, minWidth: 0 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  sellerName: { fontSize: 18, fontWeight: "700", color: "#1F1F23", flexShrink: 1 },
  sellerSub: { fontSize: 13, color: "#8A8A96", marginTop: 2 },
  divider: { height: 1, backgroundColor: "#E7E7EA", marginHorizontal: 16 },
  statsRow: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  statCell: { flex: 1, alignItems: "center" },
  statValue: { fontSize: 16, fontWeight: "700", color: "#1F1F23" },
  statStar: { color: "#FFB800" },
  statRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  statLabel: { fontSize: 12, color: "#8A8A96", marginTop: 2 },
  actionRow: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  catalogBtn: {
    flex: 1,
    flexDirection: "row",
    gap: 7,
    height: 40,
    borderRadius: 10,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  catalogBtnText: { color: "#FFFFFF", fontSize: 17, fontWeight: "600" },
  chatBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 40,
    paddingHorizontal: 18,
    borderRadius: 10,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E7EA",
  },
  pillRow: { gap: 8, paddingHorizontal: 16, paddingBottom: 12 },
  pill: {
    paddingHorizontal: 14,
    height: 32,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E7E7EA",
    justifyContent: "center",
  },
  pillActive: { backgroundColor: "#1F1F23", borderColor: "#1F1F23" },
  pillText: { fontSize: 13, color: "#1F1F23" },
  pillTextActive: { color: "#FFFFFF" },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    paddingHorizontal: 4,
  },
  empty: {
    textAlign: "center",
    color: "#8A8A96",
    fontSize: 14,
    marginTop: 48,
  },
  sheetWrap: { flex: 1, justifyContent: "flex-end" },
  sheetBg: {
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
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  sheetHandleWrap: { alignItems: "center", paddingVertical: 8 },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D9D9DE",
  },
  sheetTitle: { fontSize: 18, fontWeight: "700", color: "#1F1F23" },
  aboutCard: {
    backgroundColor: "#F5F5F7",
    borderRadius: 16,
    marginTop: 14,
    marginHorizontal: -6,
    overflow: "hidden",
  },
  aboutRow: { flexDirection: "row", paddingHorizontal: 16, paddingTop: 12 },
  aboutIcon: {
    width: 44,
    alignItems: "center",
  },
  aboutImg: { width: 28, height: 28 },
  aboutBody: { flex: 1, paddingBottom: 12 },
  aboutDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E7E7EA",
  },
  aboutTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  aboutTitle: { fontSize: 15, fontWeight: "600", color: "#1F1F23" },
  aboutValue: { fontSize: 15, fontWeight: "600", color: "#1F1F23" },
  aboutDesc: {
    fontSize: 13,
    color: "#8A8A96",
    marginTop: 3,
    lineHeight: 18,
  },
  sheetClose: {
    marginTop: 16,
    height: 48,
    borderRadius: 12,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  sheetCloseText: { fontSize: 17, fontWeight: "600", color: "#FFFFFF" },
  toast: {
    position: "absolute",
    bottom: 80,
    alignSelf: "center",
    backgroundColor: "rgba(0,0,0,0.8)",
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  toastText: { color: "#FFFFFF", fontSize: 13 },
});
