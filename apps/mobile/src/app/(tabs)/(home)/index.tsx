import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  createAnimatedComponent,
  useAnimatedScrollHandler,
  useSharedValue,
} from "react-native-reanimated";

import { useRouter } from "expo-router";

import { ActiveOrdersRow } from "../../../components/ActiveOrdersRow";
import { AppHeader } from "../../../components/AppHeader";
import { CategoryTiles } from "../../../components/CategoryTiles";
import { ForYouShelf } from "../../../components/ForYouShelf";
import { HeroCarousel } from "../../../components/HeroCarousel";
import { HomeBanner } from "../../../components/HomeBanner";
import { MobileProductCard } from "../../../components/MobileProductCard";
import { prefetchAll, productCardUrls } from "../../../lib/prefetch";
import { SellPromoCard } from "../../../components/SellPromoCard";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  formatXaf,
  getBestPriceProductIds,
  getPersonalizedFeed,
  getRegion,
  listProducts,
  listProductsByIds,
  type Product,
} from "../../../lib/data";
import { getDeviceId } from "../../../lib/analytics";
import {
  initLocation,
  detectCityFromGps,
  subscribeLocation,
  getLocationState,
} from "../../../lib/location";
import {
  getSecondhandDigest,
  markSecondhandTap,
  resolveHomePromo,
  trackPromo,
  type HomePromo,
} from "../../../lib/promo";
import { theme } from "../../../theme";
import { useT } from "../../../lib/i18n";

const AnimatedScrollView = createAnimatedComponent(
  ScrollView as any
) as typeof ScrollView;

const SHELF_LIMIT = 10;

// cache of the last good personalized home feed — cold starts paint this
// instantly even on a dead connection (stale-while-revalidate)
const FEED_CACHE_KEY = "hb_home_feed_v1";

// per-session seed: ranking shuffle is stable within a session (no items
// jumping around on pull-to-refresh) but fresh across sessions
const SESSION_SEED = 1 + Math.floor(Math.random() * 100000);

const ProductShelf = ({
  heading,
  withLocation = false,
  overlapBanner = false,
  products,
  promo,
}: {
  heading: string;
  withLocation?: boolean;
  overlapBanner?: boolean;
  products: Product[];
  promo?: React.ReactNode;
}) => {
  if (!products.length) return null;
  const city = getLocationState().city;
  const { width } = useWindowDimensions();
  const cardW = (width - 8) / 2;
  return (
    <View style={[styles.shelf, overlapBanner && styles.shelfOverlap]}>
      <Text style={[styles.shelfHeading, { paddingLeft: 8 }]}>
        {heading}
        {withLocation && city ? ` in ${city}` : ""}
      </Text>
      <View style={styles.grid}>
        {products.map((p, i) => (
          <React.Fragment key={p.id}>
            {/* promo slot: row 2 right (grid index 3), same as secondhand */}
            {i === 3 ? promo : null}
            <MobileProductCard product={p} cardWidth={cardW} />
          </React.Fragment>
        ))}
      </View>
    </View>
  );
};

const ShelfSkeleton = ({ count = 4 }: { count?: number }) => {
  const { width } = useWindowDimensions();
  const cardW = (width - 8) / 2;
  return (
    <View style={styles.shelf}>
      <View style={[styles.skelLine, { width: 120, height: 20, marginBottom: 16 }]} />
      <View style={styles.grid}>
        {Array.from({ length: count }).map((_, i) => (
          <View key={i} style={{ width: cardW }}>
            <View style={[styles.skelLine, { aspectRatio: 3 / 4, borderRadius: 14 }]} />
            <View style={[styles.skelLine, { width: "70%", height: 14, marginTop: 10 }]} />
            <View style={[styles.skelLine, { width: "50%", height: 12, marginTop: 6 }]} />
            <View style={[styles.skelLine, { width: "85%", height: 13, marginTop: 6 }]} />
          </View>
        ))}
      </View>
    </View>
  );
};

export default function HomeScreen() {
  const router = useRouter();
  const t = useT();
  const { width } = useWindowDimensions();
  const [trending, setTrending] = useState<Product[]>([]);
  const trendingLenRef = useRef(0);
  // the infinite list: everything after the trending shelf, paginated
  // until the catalog is exhausted. `feedMode` locks which source pages
  // come from so ranked ids and plain offsets never mix
  const [feed, setFeed] = useState<Product[]>([]);
  const feedLenRef = useRef(0);
  const [feedOffset, setFeedOffset] = useState(SHELF_LIMIT);
  const [feedDone, setFeedDone] = useState(false);
  const [feedLoading, setFeedLoading] = useState(false);
  const feedLock = useRef(false);
  const feedMode = useRef<"ranked" | "fallback" | null>(null);
  // product-space offset for fallback pages — ranked ids and product
  // offsets are different namespaces and must never share a counter
  const fallbackOffset = useRef(SHELF_LIMIT);
  const feedTotal = useRef<number | null>(null);
  // every product id already on screen — append paths filter against this
  // so nothing can ever render twice, even across mode switches
  const seenIds = useRef<Set<string>>(new Set());
  const loadMoreRef = useRef<() => void>(() => {});
  const [homePromo, setHomePromo] = useState<HomePromo>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(false);
  const scrollY = useSharedValue(0);
  const [headerHeight, setHeaderHeight] = useState(210);
  const headerMeasured = useRef(false);
  const onHeaderHeight = useCallback((h: number) => {
    // capture the expanded height once - the header shrinks on scroll and
    // must not resize the spacer (web keeps it fixed too)
    if (h > 0 && !headerMeasured.current) {
      headerMeasured.current = true;
      setHeaderHeight(h + 12);
    }
  }, []);
  const onScroll = useAnimatedScrollHandler({
    onScroll: e => {
      scrollY.value = e.contentOffset.y;
    },
  });

  // fires when the user stops scrolling near the bottom — kicks the next
  // page of the personalized feed. both drag-end and momentum-end are
  // needed: iOS reports momentum separately, Android may not fire it
  const maybeLoadMore = (e: any) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    const remaining =
      contentSize.height - contentOffset.y - layoutMeasurement.height;
    if (remaining < 900) void loadMoreFeed();
  };

  // location: hydrate cached city, kick a background GPS fix, and
  // re-render when either resolves so the heading picks up the city
  const [, setCityTick] = useState(0);
  useEffect(() => {
    void initLocation().then(() => detectCityFromGps());
    return subscribeLocation(() => setCityTick(t => t + 1));
  }, []);

  const attachBest = useCallback(
    async (all: Product[], regionId: string) => {
      const bestIds = await getBestPriceProductIds({
        products: all,
        regionId,
      }).catch(() => new Set<string>());
      return all.map(p => ({
        ...p,
        ...(bestIds.has(p.id) ? { best_price: true } : {}),
      }));
    },
    [],
  );

  // next page of the infinite list. ranked feed first; if the ranking
  // service is unreachable or exhausted, seamlessly continue with plain
  // newest-first pages — products must always display
  const loadMoreFeed = useCallback(async () => {
    if (feedLock.current || feedDone || feedLoading) return;
    feedLock.current = true;
    setFeedLoading(true);
    try {
      const region = await getRegion();
      if (!region) return;

      if (feedMode.current !== "fallback") {
        const deviceId = await getDeviceId();
        const ranked = await getPersonalizedFeed({
          limit: SHELF_LIMIT * 2,
          offset: feedOffset,
          regionId: region.id,
          seed: SESSION_SEED,
          deviceId,
        });
        if (ranked?.ids.length) {
          const products = await listProductsByIds({
            ids: ranked.ids,
            regionId: region.id,
          });
          const withBest = await attachBest(products, region.id);
          const fresh = withBest.filter(p => !seenIds.current.has(p.id));
          if (fresh.length) {
            fresh.forEach(p => seenIds.current.add(p.id));
            await prefetchAll(productCardUrls(fresh), 1500);
            setFeed(prev => [...prev, ...fresh]);
          }
          // page boundary is the ranked ids, not what survived hydration
          setFeedOffset(o => o + ranked.ids.length);
          if (ranked.ids.length < SHELF_LIMIT * 2) setFeedDone(true);
          return;
        }
        // ranked feed empty/unreachable → lock into fallback pagination
        feedMode.current = "fallback";
      }

      const res = await listProducts({
        regionId: region.id,
        limit: SHELF_LIMIT * 2,
        offset: fallbackOffset.current,
      });
      const withBest = await attachBest(res.products, region.id);
      const fresh = withBest.filter(p => !seenIds.current.has(p.id));
      if (fresh.length) {
        fresh.forEach(p => seenIds.current.add(p.id));
        await prefetchAll(productCardUrls(fresh), 1500);
        setFeed(prev => [...prev, ...fresh]);
      }
      fallbackOffset.current += res.products.length;
      if (feedTotal.current == null) feedTotal.current = res.count;
      const total = feedTotal.current ?? res.count;
      if (!res.products.length || fallbackOffset.current >= total) {
        setFeedDone(true);
      }
    } catch {
      // transient failure — allow retry on next scroll
    } finally {
      feedLock.current = false;
      setFeedLoading(false);
    }
  }, [attachBest, feedDone, feedLoading, feedOffset]);

  loadMoreRef.current = loadMoreFeed;

  const load = useCallback(async () => {
    try {
      setError(false);
      const region = await getRegion();
      if (!region) throw new Error("No region");

      // --- stale paint: cached feed shows instantly, network catches up ---
      if (!trendingLenRef.current) {
        try {
          const raw = await AsyncStorage.getItem(FEED_CACHE_KEY);
          if (raw) {
            const cached = JSON.parse(raw) as {
              first?: Product[];
              second?: Product[];
              rest?: Product[];
            };
            const rest = cached.rest ?? cached.second ?? [];
            if (cached.first?.length) {
              seenIds.current = new Set([
                ...cached.first.map(p => p.id),
                ...rest.map(p => p.id),
              ]);
              setTrending(cached.first);
              setFeed(rest);
              setFeedOffset(SHELF_LIMIT * 2);
              setLoading(false);
            }
          }
        } catch {}
      }

      // --- revalidate: ranked ids (tiny payload) then hydrate ---
      const deviceId = await getDeviceId();
      const ranked = await getPersonalizedFeed({
        limit: SHELF_LIMIT * 2,
        regionId: region.id,
        seed: SESSION_SEED,
        deviceId,
      });

      let first: Product[];
      let rest: Product[];
      if (ranked && ranked.ids.length >= 4) {
        const hydrated = await listProductsByIds({
          ids: ranked.ids,
          regionId: region.id,
        });
        const withBest = await attachBest(hydrated, region.id);
        // ranked ids are unique by construction, but hydration can in
        // theory reorder — slice strictly, then dedup defensively
        first = withBest.slice(0, SHELF_LIMIT);
        rest = withBest.slice(SHELF_LIMIT, SHELF_LIMIT * 2);
        feedMode.current = "ranked";
        setFeedOffset(ranked.ids.length);
        setFeedDone(ranked.ids.length < SHELF_LIMIT * 2);
        feedTotal.current = null;
        fallbackOffset.current = SHELF_LIMIT;
      } else {
        // fallback: newest-first pages — exactly what home was before
        // personalization, and the safety net if ranking is down
        const res = await listProducts({
          regionId: region.id,
          limit: SHELF_LIMIT * 2,
        });
        const withBest = await attachBest(res.products, region.id);
        first = withBest.slice(0, SHELF_LIMIT);
        rest = withBest.slice(SHELF_LIMIT, SHELF_LIMIT * 2);
        feedMode.current = "fallback";
        setFeedOffset(SHELF_LIMIT * 2);
        feedTotal.current = res.count;
        setFeedDone(
          withBest.length < SHELF_LIMIT * 2 || res.count <= SHELF_LIMIT * 2,
        );
        fallbackOffset.current = SHELF_LIMIT * 2;
      }

      // final dedup across the whole visible set — nothing renders twice
      const dedup: Product[] = [];
      const seen = new Set<string>();
      for (const p of [...first, ...rest]) {
        if (!seen.has(p.id)) {
          seen.add(p.id);
          dedup.push(p);
        }
      }
      first = dedup.slice(0, SHELF_LIMIT);
      rest = dedup.slice(SHELF_LIMIT);
      seenIds.current = seen;

      // reveal together: warm the visible cards' photos in parallel first
      await prefetchAll(productCardUrls([...first, ...rest.slice(0, 4)]));

      setTrending(first);
      setFeed(rest);
      AsyncStorage.setItem(
        FEED_CACHE_KEY,
        JSON.stringify({ first, rest }),
      ).catch(() => {});

      // secondhand digest feeds the promo slot — the policy layer decides
      // buyer vs seller mode and whether the card shows at all this load
      setHomePromo(
        await resolveHomePromo(await getSecondhandDigest(region.id)),
      );
    } catch {
      // only an error when there's nothing cached to show either
      if (!trendingLenRef.current && !feedLenRef.current) setError(true);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [attachBest]);

  useEffect(() => {
    trendingLenRef.current = trending.length;
  }, [trending.length]);

  useEffect(() => {
    feedLenRef.current = feed.length;
  }, [feed.length]);

  // kick the next page once the visible content settles — covers both
  // the short-content case (no scroll possible) and priming the tail
  useEffect(() => {
    if (!loading && trending.length && !feedDone && !feedLoading) {
      loadMoreRef.current();
    }
  }, [loading, trending.length, feedDone, feedLoading]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const feedPromo = homePromo ? (
    homePromo.mode === "buyer" ? (
      <SellPromoCard
        width={(width - 8) / 2}
        title={t("home.promo_deals_title")}
        subtitle={
          homePromo.digest.medianPrice != null
            ? t("home.promo_items_each", { count: homePromo.digest.count, price: formatXaf(homePromo.digest.medianPrice) })
            : t("home.promo_items_waiting", { count: homePromo.digest.count })
        }
        cta={t("home.promo_browse")}
        onPress={() => {
          void markSecondhandTap();
          trackPromo("home", "buyer", "tap");
          router.push("/catalog/secondhand" as never);
        }}
      />
    ) : (
      <SellPromoCard
        width={(width - 8) / 2}
        title={t("home.promo_sell_title")}
        subtitle={t("home.promo_sell_sub")}
        onPress={() => {
          void markSecondhandTap();
          trackPromo("home", "seller", "tap");
          router.push("/catalog/secondhand/sell" as never);
        }}
      />
    )
  ) : null;

  const onRefresh = () => {
    setRefreshing(true);
    load();
  };

  return (
    <View style={styles.safe}>
      <AppHeader scrollY={scrollY} onExpandedHeight={onHeaderHeight} />
      <AnimatedScrollView
        contentContainerStyle={[styles.content, { paddingTop: headerHeight }]}
        scrollEventThrottle={16}
        onScroll={onScroll}
        onScrollEndDrag={maybeLoadMore}
        onMomentumScrollEnd={maybeLoadMore}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
            progressBackgroundColor="#FFFFFF"
            progressViewOffset={headerHeight}
          />
        }
      >
        <HeroCarousel />
        <CategoryTiles />
        <ActiveOrdersRow />

        {loading ? (
          <>
            <ShelfSkeleton />
            <ShelfSkeleton count={2} />
          </>
        ) : error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorTitle}>{t("home.error_title")}</Text>
            <Text style={styles.errorSub}>
              {t("home.error_sub")}
            </Text>
          </View>
        ) : (
          <>
            <ProductShelf heading={t("home.trending")} withLocation products={trending} />
            <ForYouShelf />
            <View style={{ marginTop: 32 }}>
              <HomeBanner />
            </View>
            {/* infinite list: the whole ranked tail under one heading.
                promo sits at grid index 3 once, skeletons while paging,
                stops when the feed is exhausted */}
            {(feed.length > 0 || feedLoading) && (
              <View style={[styles.shelf, styles.shelfOverlap]}>
                <Text style={styles.shelfHeading}>{t("home.more_to_love")}</Text>
                <View style={styles.grid}>
                  {feed.map((p, i) => (
                    <React.Fragment key={p.id}>
                      {i === 3 ? feedPromo : null}
                      <MobileProductCard
                        product={p}
                        cardWidth={(width - 8) / 2}
                      />
                    </React.Fragment>
                  ))}
                </View>
                {feedLoading && <ShelfSkeleton count={2} />}
              </View>
            )}
          </>
        )}
      </AnimatedScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  content: { paddingBottom: 32 },
  // web: 32px section gap + hidden HomeCategories wrapper (0 height) = 64,
  // then -mt-14 (-56px) => net +8px before the first shelf
  shelf: { paddingHorizontal: 2, marginTop: 8 },
  // follows the banner with a normal section gap (no overlap on mobile)
  shelfOverlap: { marginTop: 24 },
  shelfHeading: {
    fontSize: 20,
    fontWeight: "600",
    color: "#090909",
    marginBottom: 16,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 4,
    rowGap: 16,
  },
  skelLine: {
    backgroundColor: theme.colors.neutral[100],
    borderRadius: 8,
  },
  errorBox: { alignItems: "center", paddingVertical: 64, gap: 8, paddingHorizontal: 32 },
  errorTitle: { fontSize: 16, fontWeight: "700", color: theme.colors.text },
  errorSub: { fontSize: 13, color: theme.colors.textSecondary, textAlign: "center" },
});
