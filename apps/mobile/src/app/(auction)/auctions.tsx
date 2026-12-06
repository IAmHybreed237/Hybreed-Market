import { gt, useT } from "../../lib/i18n";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, Share, StyleSheet, Text, useWindowDimensions, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { theme } from "../../theme";
import { SkeletonBox } from "../../components/Skeleton";
import { CssGradient } from "../../components/CssGradient";
import {
  formatXaf,
  getAuctionPrice,
  getCustomer,
  listAuctions,
  num,
  mediaAsset,
  type Auction,
} from "../../lib/data";

const FILTERS = [
  { key: "all", label: "shared.all" as const, icon: "apps" },
  { key: "ending", label: "auc.filter_ending" as const, icon: "timer-outline" },
  { key: "flash", label: "auc.filter_flash" as const, icon: "flash-outline" },
  { key: "upcoming", label: "auc.filter_upcoming" as const, icon: "calendar-clock-outline" },
  { key: "nearby", label: "auc.filter_nearby" as const, icon: "map-marker-radius-outline" },
] as const;

type FilterKey = (typeof FILTERS)[number]["key"];

const GREEN = "#16a34a";
const RED = "#ef4444";
const MUTED = "#9ca3af";

const pad2 = (n: number) => String(n).padStart(2, "0");

const timeAgo = (iso?: string) => {
  if (!iso) return "";
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d ago`;
  return `${Math.floor(d / 7)}w ago`;
};

const auctionImages = (a: Auction): string[] => {
  const urls = [
    a.product?.thumbnail,
    ...(a.product?.images ?? []).map(i => i.url),
  ].filter(Boolean) as string[];
  return [...new Set(urls)];
};

const auctionStatus = (a: Auction): "live" | "upcoming" | "ended" => {
  if (a.status === "live") return "live";
  if (a.status === "scheduled") return "upcoming";
  return "ended";
};

const countdown = (
  endAt: string | undefined,
  now: number
): { text: string; urgent: boolean; live: boolean } => {
  if (!endAt) return { text: "", urgent: false, live: false };
  const ms = new Date(endAt).getTime() - now;
  if (ms <= 0) return { text: gt("auc.time_ended"), urgent: false, live: false };
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const urgent = ms < 2 * 60 * 60 * 1000;
  if (days > 0)
    return { text: gt("auc.time_dh", { d: days, h: hrs }), urgent, live: false };
  if (hrs > 0)
    return { text: gt("auc.time_hm", { h: pad2(hrs), m: pad2(mins) }), urgent, live: true };
  if (urgent) return { text: gt("auc.time_ms", { m: mins, s: pad2(secs) }), urgent, live: true };
  return { text: gt("auc.time_m", { m: mins }), urgent: false, live: true };
};

function PulseDot() {
  const [opacity, setOpacity] = useState(1);
  useEffect(() => {
    const interval = setInterval(() => {
      setOpacity(v => (v === 1 ? 0.25 : 1));
    }, 800);
    return () => clearInterval(interval);
  }, []);
  return <View style={[styles.pulseDot, { opacity }]} />;
}

const MOSAIC_H = 220;

const FeaturedPostCard = ({
  auction,
  width,
  now,
}: {
  auction: Auction;
  width: number;
  now: number;
}) => {
  const t = useT();
  const images = auctionImages(auction);
  const price = getAuctionPrice(auction);
  const cd = countdown(auction.end_at, now);
  const sellerName = auction.seller?.name ?? gt("auc.seller_fallback");
  const extra = images.length - 3;

  const onShare = async () => {
    try {
      await Share.share({
        message: t("auc.share_msg", { title: auction.product?.title ?? auction.title, price: formatXaf(price ?? 0) }),
      });
    } catch {}
  };

  const tile = (uri: string, style?: object, key?: string, overlay?: React.ReactNode) => (
    <View key={key ?? uri} style={[styles.mosaicTile, style]}>
      <Image
        source={{ uri: mediaAsset(uri, "card") }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
      />
      {overlay}
    </View>
  );

  const mosaic =
    images.length === 2 ? (
      <View style={[styles.mosaic, { height: MOSAIC_H }]}>
        {tile(images[0], { flex: 1 }, "a")}
        {tile(images[1], { flex: 1 }, "b")}
      </View>
    ) : (
      <View style={[styles.mosaic, { height: MOSAIC_H }]}>
        {tile(images[0], { flex: 2 }, "a")}
        <View style={{ flex: 1, gap: 3 }}>
          {tile(images[1], { flex: 1 }, "b")}
          {tile(
            images[2],
            { flex: 1 },
            "c",
            extra > 0 && (
              <View style={styles.mosaicMore}>
                <Text style={styles.mosaicMoreText}>+{extra}</Text>
              </View>
            ),
          )}
        </View>
      </View>
    );

  return (
    <Pressable
      style={[styles.postCard, { width }]}
      onPress={() => router.push(`/auction/${auction.id}`)}
    >
      {/* post header */}
      <View style={styles.postHeader}>
        <View style={styles.postAvatar}>
          <Text style={styles.postAvatarText}>
            {sellerName.charAt(0).toUpperCase()}
          </Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.postSeller} numberOfLines={1}>
            {sellerName}
          </Text>
          <View style={styles.postSubRow}>
            {auction.status === "live" && (
              <View style={styles.livePill}>
                <PulseDot />
                <Text style={styles.livePillText}>{t("auc.live")}</Text>
              </View>
            )}
            <Text style={styles.postTime} numberOfLines={1}>
              {timeAgo(auction.created_at)}
              {auction.metadata?.location
                ? ` · ${auction.metadata.location}`
                : ""}
            </Text>
          </View>
        </View>
        <Pressable
          onPress={onShare}
          style={styles.postShareBtn}
          hitSlop={8}
          accessibilityLabel={t("auc.a11y_share")}
        >
          <MaterialCommunityIcons
            name="share-outline"
            size={22}
            color="#6B7280"
          />
        </Pressable>
      </View>

      {/* caption */}
      <Text style={styles.postTitle} numberOfLines={2}>
        {auction.product?.title ?? auction.title}
      </Text>
      <Text style={styles.postMeta} numberOfLines={1}>
        <Text style={styles.postMetaPrice}>{formatXaf(price)}</Text>
        {` · ${t("auc.bid_count", { count: auction.bid_count ?? 0 })}`}
        {cd.text ? ` · ${cd.text}` : ""}
      </Text>

      {/* gallery */}
      {mosaic}

      {/* action row */}
      <View style={styles.postActions}>
        <View style={styles.postBidBtn}>
          <Text style={styles.postBidText}>{t("auc.place_bid")}</Text>
        </View>
      </View>
    </Pressable>
  );
};

export default function AuctionsScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  const cardW = screenW - 42;
  const recentW = (screenW - 32 - 10) / 2;

  const [featured, setFeatured] = useState<Auction[]>([]);
  const [recent, setRecent] = useState<Auction[]>([]);
  const [loading, setLoading] = useState(true);
  const [recentLoading, setRecentLoading] = useState(true);
  const [now, setNow] = useState(() => Date.now());
  const [filter, setFilter] = useState<FilterKey>("all");
  const [userCity, setUserCity] = useState<string | null>(null);
  const featuredRef = useRef<ScrollViewInstance>(null);
  const featuredIdx = useRef(0);
  const featuredPaused = useRef(false);

  useEffect(() => {
    listAuctions({ status: "live", limit: 10 }).then(list => {
      // Featured posts only make sense with a gallery: 2+ images.
      setFeatured(list.filter(a => auctionImages(a).length >= 2));
      setLoading(false);
    });
    listAuctions({ limit: 40 }).then(list => {
      setRecentLoading(false);
      setRecent(
        list
          .filter(a => a.status === "live" || a.status === "scheduled")
          .sort(
            (x, y) =>
              new Date(y.created_at ?? 0).getTime() -
              new Date(x.created_at ?? 0).getTime()
          )
      );
    });
    getCustomer()
      .then(c =>
        setUserCity(c?.addresses?.find(a => a?.city)?.city ?? null)
      )
      .catch(() => {});
  }, []);

  const filteredRecent = useMemo(() => {
    const endMs = (a: Auction) => new Date(a.end_at ?? 0).getTime();
    const endsWithin = (a: Auction, ms: number) => {
      if (a.status !== "live" || !a.end_at) return false;
      const left = endMs(a) - now;
      return left > 0 && left <= ms;
    };
    const byEndAsc = (x: Auction, y: Auction) => endMs(x) - endMs(y);
    switch (filter) {
      case "ending":
        return recent
          .filter(a => endsWithin(a, 24 * 3600e3))
          .sort(byEndAsc)
          .slice(0, 8);
      case "flash":
        return recent
          .filter(a => endsWithin(a, 2 * 3600e3))
          .sort(byEndAsc)
          .slice(0, 8);
      case "upcoming":
        return recent
          .filter(a => a.status === "scheduled")
          .sort(
            (x, y) =>
              new Date(x.start_at ?? 0).getTime() -
              new Date(y.start_at ?? 0).getTime()
          )
          .slice(0, 8);
      case "nearby": {
        const city = userCity?.toLowerCase();
        const list = city
          ? recent.filter(a =>
              (a.metadata?.location ?? "").toLowerCase().includes(city)
            )
          : recent.filter(a => !!a.metadata?.location);
        return list.slice(0, 8);
      }
      default:
        return recent.slice(0, 8);
    }
  }, [recent, filter, userCity, now]);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  // Gently auto-advance the featured carousel; pauses while the user drags.
  // A clone of the first card sits at the end so wrapping looks seamless.
  useEffect(() => {
    if (featured.length <= 1) return;
    const auto = setInterval(() => {
      if (featuredPaused.current) return;
      featuredIdx.current += 1;
      if (featuredIdx.current > featured.length) featuredIdx.current = 1;
      featuredRef.current?.scrollTo({
        x: featuredIdx.current * (cardW + 10),
        animated: true,
      });
    }, 5000);
    return () => clearInterval(auto);
  }, [featured.length, cardW]);

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />

      {/* header */}
      <View style={[styles.header, { paddingTop: insets.top + 2 }]}>
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
            hitSlop={8}
            style={styles.headerBtn}
            accessibilityLabel={t("shared.back")}
          >
            <MaterialCommunityIcons name="chevron-left" size={30} color={theme.colors.text} />
          </Pressable>
          <Text style={styles.headerTitle}>{t("auc.title")}</Text>
          <View style={styles.headerActions}>
            <Pressable style={styles.sellBtn} accessibilityLabel={t("auc.create")}>
              <MaterialCommunityIcons name="plus" size={18} color="#fff" />
              <Text style={styles.sellBtnText}>{t("auc.create")}</Text>
            </Pressable>
          </View>
        </View>
        <Pressable
          style={styles.searchRow}
          onPress={() => router.push("/search")}
          accessibilityLabel={t("auc.a11y_search")}
        >
          <MaterialCommunityIcons name="magnify" size={18} color="#B5B5C0" />
          <Text style={styles.searchPlaceholder} numberOfLines={1}>
            {t("auc.search_ph")}
          </Text>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
      >
      {/* promo banner */}
      <Pressable
        style={styles.promoBanner}
        onPress={() => setFilter("ending")}
        accessibilityLabel={t("auc.a11y_ending")}
      >
        <CssGradient
          angle={115}
          stops={[
            { offset: 0, color: "#1D4ED8" },
            { offset: 1, color: "#3B82F6" },
          ]}
        />
        <View style={styles.promoIcon}>
          <MaterialCommunityIcons name="timer-sand" size={16} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.promoTitle} numberOfLines={1}>
            {t("auc.promo_title")}
          </Text>
          <Text style={styles.promoSub} numberOfLines={1}>
            {t("auc.promo_sub")}
          </Text>
        </View>
        <MaterialCommunityIcons
          name="chevron-right"
          size={18}
          color="rgba(255,255,255,0.8)"
        />
      </Pressable>

      {/* featured auctions */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>{t("auc.featured")}</Text>
        {loading ? (
          <View style={styles.skeletonRow}>
            {[0, 1].map(i => (
              <View
                key={i}
                style={[styles.postCard, { width: cardW }]}
              >
                <View style={styles.postHeader}>
                  <SkeletonBox
                    style={{ width: 40, height: 40, borderRadius: 20 }}
                  />
                  <View style={{ flex: 1, gap: 6 }}>
                    <SkeletonBox style={{ width: "45%", height: 13 }} />
                    <SkeletonBox style={{ width: "30%", height: 11 }} />
                  </View>
                </View>
                <SkeletonBox style={{ width: "70%", height: 14, marginTop: 10 }} />
                <SkeletonBox style={{ width: "50%", height: 12, marginTop: 6 }} />
                <SkeletonBox
                  style={{ width: "100%", height: 220, borderRadius: 14, marginTop: 10 }}
                />
                <SkeletonBox
                  style={{ height: 40, borderRadius: 12, marginTop: 10 }}
                />
              </View>
            ))}
          </View>
        ) : featured.length === 0 ? (
          <Text style={styles.emptyText}>{t("auc.empty_featured")}</Text>
        ) : (
          <ScrollView
            ref={featuredRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.auctionRow}
            snapToInterval={cardW + 10}
            decelerationRate="fast"
            disableIntervalMomentum
            scrollEventThrottle={16}
            onScroll={e => {
              // Reached the trailing clone — snap back to the real first
              // card invisibly so the loop looks continuous.
              const wrapX = featured.length * (cardW + 10);
              if (featured.length > 1 && e.nativeEvent.contentOffset.x >= wrapX - 2) {
                featuredIdx.current = 0;
                featuredRef.current?.scrollTo({ x: 0, animated: false });
              }
            }}
            onScrollBeginDrag={() => {
              featuredPaused.current = true;
            }}
            onScrollEndDrag={e => {
              featuredPaused.current = false;
              featuredIdx.current =
                Math.round(e.nativeEvent.contentOffset.x / (cardW + 10)) %
                Math.max(featured.length, 1);
            }}
            onMomentumScrollEnd={e => {
              featuredPaused.current = false;
              featuredIdx.current =
                Math.round(e.nativeEvent.contentOffset.x / (cardW + 10)) %
                Math.max(featured.length, 1);
            }}
          >
            {(featured.length > 1 ? [...featured, featured[0]] : featured).map(
              (a, i) => (
                <FeaturedPostCard
                  key={i === featured.length ? `${a.id}-loop` : a.id}
                  auction={a}
                  width={cardW}
                  now={now}
                />
              )
            )}
          </ScrollView>
        )}
      </View>

      {/* recently listed */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {filter === "all"
            ? t("auc.recent_title")
            : t(FILTERS.find(f => f.key === filter)!.label)}
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {FILTERS.map(f => {
            const active = filter === f.key;
            return (
              <Pressable
                key={f.key}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setFilter(f.key)}
              >
                <MaterialCommunityIcons
                  name={f.icon}
                  size={15}
                  color={active ? "#fff" : theme.colors.textSecondary}
                />
                <Text
                  style={[styles.chipText, active && styles.chipTextActive]}
                >
                  {t(f.label)}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {recentLoading ? (
          <View style={styles.recentGrid}>
            {[0, 1, 2, 3].map(i => (
              <View key={i} style={[styles.recentCard, { width: recentW }]}>
                <SkeletonBox style={{ width: "100%", aspectRatio: 1 }} />
                <View style={{ padding: 10, gap: 6 }}>
                  <SkeletonBox
                    style={{ width: 52, height: 16, borderRadius: 999 }}
                  />
                  <SkeletonBox style={{ width: "85%", height: 14 }} />
                  <SkeletonBox style={{ width: "50%", height: 16 }} />
                  <SkeletonBox style={{ width: "65%", height: 11 }} />
                </View>
              </View>
            ))}
          </View>
        ) : filteredRecent.length === 0 ? (
          <Text style={styles.emptyText}>
            {filter === "all"
              ? t("auc.empty_recent")
              : filter === "nearby"
                ? userCity
                  ? t("auc.empty_city", { city: userCity })
                  : t("auc.empty_loc")
                : t("auc.empty_filter", { filter: t(FILTERS.find(f => f.key === filter)!.label).toLowerCase() })}
          </Text>
        ) : (
          <View style={styles.recentGrid}>
            {filteredRecent.map(a => {
              const img =
                a.product?.thumbnail ?? a.product?.images?.[0]?.url ?? null;
              const bid = num(a.current_price) || num(a.starting_price);
              const status = auctionStatus(a);
              const cd = countdown(a.end_at, now);
              return (
                <Pressable
                  key={a.id}
                  style={[styles.recentCard, { width: recentW }]}
                  onPress={() => router.push(`/auction/${a.id}`)}
                >
                  <View style={styles.recentImgWrap}>
                    {img ? (
                      <Image
                        source={{ uri: mediaAsset(img, "card") }}
                        style={StyleSheet.absoluteFill}
                        contentFit="contain"
                      />
                    ) : (
                      <View style={styles.auctionImgEmpty}>
                        <MaterialCommunityIcons
                          name="image-outline"
                          size={28}
                          color="#B4B4BE"
                        />
                      </View>
                    )}
                  </View>
                  <View style={styles.recentBody}>
                    {status === "live" && (
                      <View style={styles.statusPill}>
                        <PulseDot />
                        <Text style={styles.statusText}>{t("auc.live")}</Text>
                      </View>
                    )}
                    <Text style={styles.recentName} numberOfLines={2}>
                      {a.product?.title ?? a.title}
                    </Text>
                    <Text style={styles.bidPrice}>
                      {bid ? formatXaf(bid) : "—"}
                    </Text>
                    <View style={styles.recentMetaRow}>
                      <Text style={styles.recentMeta}>
                        {a.bid_count ?? 0} bids
                      </Text>
                      <Text
                        style={[
                          styles.recentMeta,
                          cd.urgent && styles.countdownUrgent,
                        ]}
                      >
                        {cd.text}
                      </Text>
                    </View>
                    <Text style={styles.recentSeller} numberOfLines={1}>
                      {a.seller?.name ?? gt("auc.seller_fallback")}
                      {a.metadata?.location ? ` · ${a.metadata.location}` : ""}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.colors.backgroundSecondary },
  scroll: { flex: 1 },
  header: {
    paddingHorizontal: 12,
    paddingBottom: 8,
    backgroundColor: theme.colors.background,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  headerBtn: {
    width: 40,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 20,
    fontWeight: "700",
    color: theme.colors.text,
  },
  headerActions: { flexDirection: "row", alignItems: "center" },
  sellBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    backgroundColor: "#F59E0B",
    borderRadius: 18,
    paddingHorizontal: 14,
    height: 36,
    marginRight: 4,
  },
  sellBtnText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#F1F1F4",
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    marginTop: 4,
  },
  searchPlaceholder: { color: "#B5B5C0", fontSize: 15, flex: 1 },
  promoBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 52,
    marginHorizontal: 16,
    marginTop: 10,
    borderRadius: 12,
    paddingHorizontal: 12,
    overflow: "hidden",
  },
  promoIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  promoTitle: { color: "#fff", fontSize: 13, fontWeight: "700" },
  promoSub: { color: "rgba(255,255,255,0.75)", fontSize: 11, marginTop: 1 },
  chipRow: {
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  chipActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  chipText: { color: theme.colors.text, fontSize: 13, fontWeight: "600" },
  chipTextActive: { color: "#fff" },
  section: { marginTop: 14 },
  sectionTitle: {
    color: theme.colors.text,
    fontSize: 18,
    fontWeight: "700",
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  emptyText: {
    color: "#8A8A96",
    fontSize: 14,
    paddingHorizontal: 16,
  },
  auctionRow: { gap: 10, paddingHorizontal: 16 },
  skeletonRow: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 16,
  },
  auctionImgEmpty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  // featured post cards
  postCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E5E5EA",
    padding: 12,
  },
  postHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
  postAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: theme.colors.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  postAvatarText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  postSeller: { fontSize: 14, fontWeight: "700", color: theme.colors.text },
  postSubRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 1,
  },
  livePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(34,197,94,0.12)",
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  livePillText: { color: GREEN, fontSize: 10, fontWeight: "700" },
  postTime: { fontSize: 11, color: "#8A8A96" },
  postTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: theme.colors.text,
    marginTop: 10,
  },
  postMeta: { fontSize: 12, color: "#8A8A96", marginTop: 4 },
  postMetaPrice: {
    fontSize: 13,
    fontWeight: "700",
    color: theme.colors.primary,
  },
  mosaic: {
    flexDirection: "row",
    gap: 3,
    marginTop: 10,
    borderRadius: 10,
    overflow: "hidden",
  },
  mosaicTile: { overflow: "hidden", backgroundColor: "#F0F0F3" },
  mosaicMore: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  mosaicMoreText: { color: "#fff", fontSize: 18, fontWeight: "700" },
  postShareBtn: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  postActions: { marginTop: 10 },
  postBidBtn: {
    backgroundColor: theme.colors.primary,
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 11,
  },
  postBidText: { color: "#fff", fontSize: 14, fontWeight: "700" },
  recentGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    paddingHorizontal: 16,
  },
  recentCard: {
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E5E5EA",
    overflow: "hidden",
  },
  recentImgWrap: {
    width: "100%",
    aspectRatio: 1,
    backgroundColor: "#fff",
  },
  recentBody: {
    paddingHorizontal: 10,
    paddingTop: 10,
    paddingBottom: 8,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    alignSelf: "flex-start",
    backgroundColor: "rgba(34,197,94,0.12)",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 8,
  },
  pulseDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: GREEN,
  },
  statusText: {
    color: GREEN,
    fontSize: 10,
    fontWeight: "700",
  },
  recentName: {
    color: theme.colors.text,
    fontSize: 14,
    fontWeight: "600",
    marginBottom: 4,
  },
  bidPrice: {
    color: theme.colors.primary,
    fontSize: 16,
    fontWeight: "700",
    fontFamily: Platform.OS === "ios" ? "System" : "Roboto",
  },
  recentMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
    marginBottom: 6,
  },
  recentMeta: {
    color: MUTED,
    fontSize: 12,
  },
  countdownUrgent: {
    color: RED,
  },
  recentSeller: {
    color: MUTED,
    fontSize: 12,
  },
});
