import { Ionicons } from "@expo/vector-icons";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  createAnimatedComponent,
  interpolate,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Polyline } from "react-native-svg";
import { MobileProductCard } from "../../../../components/MobileProductCard";
import { useT } from "../../../../lib/i18n";
import { SellPromoCard } from "../../../../components/SellPromoCard";
import { SkeletonBox } from "../../../../components/Skeleton";

import {
  getRegion,
  listSecondhandProducts,
  type Product,
} from "../../../../lib/data";
import { demoSecondhand } from "../../../../lib/demo";
import { theme } from "../../../../theme";

// same workaround as the product page: reanimated 4.x + RN 0.88 types
// drop children from Animated.View's props without the cast
const AnimatedView = createAnimatedComponent(View as any);
const AnimatedScroll = createAnimatedComponent(ScrollView as any);

const BackIcon = () => (
  <Svg width={32} height={32} viewBox="0 0 24 24" stroke={theme.colors.primary}>
    <Polyline
      points="15 18 9 12 15 6"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default function SecondhandScreen() {
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cardW = (width - 24 - 4) / 2;

  // deep links: promo cards across the app forward their context —
  // ?q= pre-fills the search box, ?cat= pre-selects a category pill,
  // ?from= remembers which tab pushed here so Back returns to it (a
  // cross-tab push leaves no profile screen in this stack to pop to)
  const params = useLocalSearchParams<{
    q?: string;
    cat?: string;
    from?: string;
  }>();
  const initialQ = typeof params.q === "string" ? params.q : "";
  const initialCat = typeof params.cat === "string" ? params.cat : null;
  const goBack = () => {
    if (params.from === "profile") router.dismissTo("/(tabs)/profile" as never);
    else router.back();
  };

  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState(initialQ);
  const [catId, setCatId] = useState<string | null>(initialCat);

  // collapsing header: search bar slides up beside the back button,
  // heading fades — driven by the vertical scroll offset
  const COLLAPSE = 70;
  const scrollY = useSharedValue(0);
  // floating sell CTA: appears on downward scroll, hides scrolling back up
  const ctaShown = useSharedValue(0);
  const [ctaVisible, setCtaVisible] = useState(false);
  const onScroll = useAnimatedScrollHandler({
    onScroll: e => {
      const y = e.contentOffset.y;
      const dy = y - scrollY.value;
      scrollY.value = y;
      // once revealed it stays — hiding it during upward scroll would drop
      // the sell action exactly when a user reconsiders
      if (y > 40 && dy > 2 && ctaShown.value !== 1) {
        ctaShown.value = 1;
        runOnJS(setCtaVisible)(true);
      }
    },
  });
  const ctaAnim = useAnimatedStyle(() => ({
    opacity: withTiming(ctaShown.value, { duration: 220 }),
    transform: [
      { translateY: withTiming(ctaShown.value ? 0 : 24, { duration: 240 }) },
    ],
  }));
  const headerAnim = useAnimatedStyle(() => ({
    height: interpolate(
      scrollY.value,
      [0, COLLAPSE],
      [insets.top + 118, insets.top + 68],
      "clamp",
    ),
  }));
  const titleAnim = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [0, COLLAPSE * 0.6], [1, 0], "clamp"),
    transform: [
      { translateY: interpolate(scrollY.value, [0, COLLAPSE], [0, -8], "clamp") },
    ],
  }));
  const searchAnim = useAnimatedStyle(() => ({
    top: interpolate(
      scrollY.value,
      [0, COLLAPSE],
      [insets.top + 54, insets.top + 4],
      "clamp",
    ),
    left: interpolate(scrollY.value, [0, COLLAPSE], [16, 52], "clamp"),
  }));

  useEffect(() => {
    let alive = true;
    (async () => {
      const region = await getRegion();
      const found = region
        ? await listSecondhandProducts(region.id).catch(() => [])
        : [];
      if (!alive) return;
      // dev builds get fixture listings until real secondhand stock exists
      setItems(found.length > 0 ? found : __DEV__ ? demoSecondhand : []);
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  const cats = useMemo(() => {
    const seen = new Map<string, string>();
    for (const p of items) {
      for (const c of p.categories ?? []) {
        if (!seen.has(c.id)) seen.set(c.id, c.name);
      }
    }
    return [...seen.entries()].map(([id, name]) => ({ id, name }));
  }, [items]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter(p => {
      if (catId && !(p.categories ?? []).some(c => c.id === catId)) return false;
      if (!q) return true;
      const hay = `${p.title} ${p.subtitle ?? ""} ${p.seller?.name ?? ""} ${
        p.metadata?.brand ?? ""
      }`.toLowerCase();
      return hay.includes(q);
    });
  }, [items, query, catId]);

  // constant advert card pinned at row 2, right column (grid index 3)
  // — whole card is the tap target, not just the Sell button
  const sellCard = (
    <SellPromoCard
      key="sell-ad"
      width={cardW}
      title={t("sh.sell_ad_title")}
      subtitle={t("sh.sell_ad_sub")}
      onPress={() => router.push("/catalog/secondhand/sell" as never)}
    />
  );

  return (
    <View style={styles.safe}>
      {/* header — collapses as the page scrolls */}
      <AnimatedView style={[styles.header, headerAnim]}>
        <Pressable
          style={[styles.backBtn, { top: insets.top + 5 }]}
          onPress={goBack}
        >
          <BackIcon />
        </Pressable>

        <AnimatedView
          style={[styles.titleRow, { top: insets.top + 4 }, titleAnim]}
          pointerEvents="none"
        >
          <Text style={styles.headerTitle}>{t("sh.header")}</Text>
        </AnimatedView>

        <AnimatedView style={[styles.searchPos, searchAnim]}>
          <View style={styles.searchWrap}>
            <Ionicons
              name="search"
              size={21}
              color={theme.colors.textTertiary}
              style={styles.searchIcon}
            />
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder={t("sh.search_placeholder")}
              placeholderTextColor={theme.colors.textTertiary}
              autoCapitalize="none"
              returnKeyType="search"
            />
            {query.length > 0 && (
              <Pressable onPress={() => setQuery("")} hitSlop={8}>
                <Ionicons
                  name="close-circle"
                  size={21}
                  color={theme.colors.textTertiary}
                />
              </Pressable>
            )}
          </View>
        </AnimatedView>
      </AnimatedView>

      <AnimatedScroll
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* category pills — scrolls with the page */}
        {cats.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pillRow}
          >
            <Pressable
              style={[styles.catPill, catId == null && styles.catPillActive]}
              onPress={() => setCatId(null)}
            >
              <Text
                style={[
                  styles.catPillText,
                  catId == null && styles.catPillTextActive,
                ]}
              >
                {t("cart.all")}
              </Text>
            </Pressable>
            {cats.map(c => {
              const active = catId === c.id;
              return (
                <Pressable
                  key={c.id}
                  style={[styles.catPill, active && styles.catPillActive]}
                  onPress={() => setCatId(active ? null : c.id)}
                >
                  <Text
                    style={[
                      styles.catPillText,
                      active && styles.catPillTextActive,
                    ]}
                  >
                    {c.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        <Text style={styles.heading}>{t("sh.selected_for_you")}</Text>
        {loading ? (
          <View style={styles.grid}>
            {[0, 1, 2, 3].map(i => (
              <View key={i} style={{ width: cardW }}>
                <SkeletonBox
                  style={{ aspectRatio: 3 / 4, borderRadius: 14 }}
                />
                <SkeletonBox
                  style={{ width: "70%", height: 14, marginTop: 10 }}
                />
                <SkeletonBox
                  style={{ width: "50%", height: 12, marginTop: 6 }}
                />
                <SkeletonBox
                  style={{ width: "85%", height: 13, marginTop: 6 }}
                />
              </View>
            ))}
          </View>
        ) : shown.length === 0 ? (
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>
              {items.length === 0
                ? t("sh.empty_none")
                : t("sh.empty_search")}
            </Text>
            <Text style={styles.emptySub}>
              {items.length === 0
                ? t("sh.empty_none_sub")
                : t("sh.empty_search_sub")}
            </Text>
          </View>
        ) : (
          <View style={styles.grid}>
            {(() => {
              const cells = shown.map(p => (
                <MobileProductCard key={p.id} product={p} href={`/catalog/secondhand/${p.handle}`} similarSearch showWallet={false} />
              ));
              cells.splice(Math.min(3, cells.length), 0, sellCard);
              return cells;
            })()}
          </View>
        )}
      </AnimatedScroll>

      {/* floating CTA — appears while scrolling down */}
      <AnimatedView
        style={[
          styles.ctaWrap,
          { bottom: 14 },
          ctaAnim,
        ]}
        pointerEvents={ctaVisible ? "auto" : "none"}
      >
        <View style={styles.sellCtaSlot}>
          <Pressable
            style={styles.sellCta}
            onPress={() => router.push("/catalog/secondhand/sell" as never)}
          >
            <Text style={styles.sellCtaText}>{t("sh.sell_cta")}</Text>
          </Pressable>
        </View>
        <Pressable
          style={styles.chatCta}
          accessibilityLabel="Support"
          onPress={() =>
            Linking.openURL(
              `https://wa.me/237654146237?text=${encodeURIComponent(
                t("sh.wa_support"),
              )}`,
            )
          }
        >
          <Ionicons
            name="chatbubble-ellipses"
            size={22}
            color="#1F1F23"
          />
        </Pressable>
      </AnimatedView>


    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.backgroundSecondary },
  header: {
    backgroundColor: "#DDF0E2",
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    overflow: "hidden",
  },
  backBtn: {
    position: "absolute",
    left: 6,
    zIndex: 2,
    width: 44,
    height: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  titleRow: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    textAlign: "center",
    fontSize: 20,
    fontWeight: "600",
    color: theme.colors.text,
  },
  searchPos: {
    position: "absolute",
    right: 16,
    height: 52,
  },
  searchWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    paddingHorizontal: 12,
    height: 52,
  },
  searchIcon: { marginRight: 8 },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: theme.colors.text,
    paddingVertical: 0,
  },

  pillRow: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  catPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: theme.colors.surface,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
  },
  catPillActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.brand[50],
  },
  catPillText: {
    fontSize: 13,
    fontWeight: "600",
    color: theme.colors.textSecondary,
  },
  catPillTextActive: { color: theme.colors.primary },

  scroll: { flex: 1 },
  content: { paddingHorizontal: 12, paddingBottom: 32 },
  heading: {
    fontSize: 18,
    fontWeight: "600",
    color: theme.colors.text,
    marginTop: 4,
    marginBottom: 12,
    marginLeft: 4,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
  },

  empty: { alignItems: "center", paddingVertical: 48, gap: 6 },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: theme.colors.text,
  },
  ctaWrap: {
    position: "absolute",
    left: 16,
    right: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    zIndex: 5,
  },
  sellCtaSlot: { flex: 1, alignItems: "flex-start" },
  sellCta: {
    height: 50,
    paddingHorizontal: 36,
    borderRadius: 25,
    backgroundColor: "#57F9D1",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  sellCtaText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F1F23",
  },
  chatCta: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#57F9D1",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
  emptySub: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    textAlign: "center",
    paddingHorizontal: 32,
  },
});
