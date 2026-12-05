import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  FlatList,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Polyline } from "react-native-svg";
import { SkeletonBox } from "../components/Skeleton";
import { StackTabBar } from "../components/WebTabBar";
import {
  getSellerProducts,
  mediaAsset,
  type SellerProduct,
} from "../lib/data";
import { gt, useT, type TranslationKey } from "../lib/i18n";

const C = {
  bg: "#F5F5F7",
  card: "#FFFFFF",
  text: "#1F1F23",
  muted: "#8A8A96",
  tile: "#F0F0F3",
  blue: "#2563EB",
  green: "#16A34A",
  amber: "#B45309",
  red: "#DC2626",
};

const STATUS_META: Record<string, { label: TranslationKey; color: string }> = {
  published: { label: "mp.live", color: C.green },
  draft: { label: "mp.draft", color: C.muted },
  proposed: { label: "mp.under_review", color: C.amber },
  rejected: { label: "mp.rejected", color: C.red },
};

const BackIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="15 18 9 12 15 6"
      stroke={C.muted}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const Chevron = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24" stroke={C.muted}>
    <Polyline
      points="9 18 15 12 9 6"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const BoxIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" stroke={C.muted}>
    <Path
      d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.27 6.96L12 12.01l8.73-5.05M12 22.08V12"
      fill="none"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default function MyProducts() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [products, setProducts] = useState<SellerProduct[] | null>(null);
  const [query, setQuery] = useState("");

  const q = query.trim().toLowerCase();
  const visible =
    products == null
      ? null
      : q === ""
        ? products
        : products.filter(p => p.title.toLowerCase().includes(q));

  useEffect(() => {
    let alive = true;
    getSellerProducts().then(p => {
      if (alive) setProducts(p);
    });
    return () => {
      alive = false;
    };
  }, []);

  const renderItem = ({ item }: { item: SellerProduct }) => {
    const meta = STATUS_META[item.status] ?? {
      label: item.status as TranslationKey,
      color: C.muted,
    };
    return (
      <Pressable
        style={styles.row}
        onPress={() => router.push(`/my-product/${item.id}` as never)}
      >
        <View style={styles.thumbWrap}>
          {item.thumbnail ? (
            <Image
              source={{ uri: mediaAsset(item.thumbnail, "thumb") }}
              style={styles.thumb}
            />
          ) : (
            <BoxIcon />
          )}
        </View>
        <View style={styles.rowText}>
          <Text style={styles.title} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.sub}>
            {item.variants_count}{" "}
            {item.variants_count === 1 ? gt("mp.variant_one") : gt("mp.variant_many")}
          </Text>
          {item.stats && (item.stats.views > 0 || item.stats.purchases > 0) ? (
            <Text style={styles.statsLine}>
              {item.stats.views} viewed
              {item.stats.likes > 0 ? ` · ${item.stats.likes} liked` : ""}
              {item.stats.purchases > 0
                ? ` · ${item.stats.purchases} sold`
                : ""}
            </Text>
          ) : null}
        </View>
        <View style={styles.statusPill}>
          <View style={[styles.statusDot, { backgroundColor: meta.color }]} />
          <Text style={[styles.statusText, { color: meta.color }]}>
            {t(meta.label)}
          </Text>
        </View>
        <Chevron />
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={[styles.headerBar, { paddingTop: insets.top }]}>
        <View style={styles.topBar}>
          <Pressable
            style={styles.backBtn}
            onPress={() =>
              router.canGoBack() ? router.back() : router.push("/(tabs)" as never)
            }
            hitSlop={8}
          >
            <BackIcon />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {t("mp.title")}
          </Text>
          <View style={styles.backBtn} />
        </View>
        {products != null && products.length > 0 ? (
          <View style={styles.searchRow}>
            <Svg width={16} height={16} viewBox="0 0 24 24" stroke={C.muted}>
              <Path
                d="M21 21l-4.35-4.35M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0z"
                fill="none"
                strokeWidth={2}
                strokeLinecap="round"
              />
            </Svg>
            <TextInput
              style={styles.searchInput}
              value={query}
              onChangeText={setQuery}
              placeholder={t("mp.search")}
              placeholderTextColor={C.muted}
              autoCapitalize="none"
              autoCorrect={false}
              clearButtonMode="while-editing"
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery("")} hitSlop={8}>
                <Text style={styles.searchClear}>×</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>

      {products === null ? (
        <View style={styles.list}>
          {[0, 1, 2, 3].map(i => (
            <View key={i} style={styles.row}>
              <SkeletonBox style={{ width: 56, height: 56, borderRadius: 14 }} />
              <View style={styles.rowText}>
                <SkeletonBox style={{ width: 140, height: 15 }} />
                <SkeletonBox style={{ width: 70, height: 12, marginTop: 6 }} />
              </View>
            </View>
          ))}
        </View>
      ) : products.length === 0 ? (
        <View style={styles.empty}>
          <BoxIcon />
          <Text style={styles.emptyTitle}>{t("mp.empty_title")}</Text>
          <Text style={styles.emptySub}>
            {t("mp.empty_sub")}
          </Text>
        </View>
      ) : (
        <FlatList
          data={visible ?? []}
          keyExtractor={p => p.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>{t("mp.no_results")}</Text>
              <Text style={styles.emptySub}>
                {t("mp.no_results_sub", { query: query.trim() })}
              </Text>
            </View>
          }
        />
      )}
      <StackTabBar active="profile" />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  headerBar: {
    backgroundColor: C.card,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: C.tile,
    borderRadius: 12,
    marginHorizontal: 12,
    marginBottom: 12,
    paddingHorizontal: 12,
  },
  searchInput: {
    flex: 1,
    height: 40,
    fontSize: 15,
    color: C.text,
    paddingVertical: 0,
    letterSpacing: -0.2,
  },
  searchClear: { fontSize: 22, color: C.muted, paddingHorizontal: 2 },
  topBar: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "600",
    color: C.text,
  },
  list: { padding: 12, gap: 8 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.card,
    borderRadius: 18,
    padding: 10,
  },
  thumbWrap: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: C.tile,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumb: { width: 56, height: 56 },
  rowText: { flex: 1, minWidth: 0 },
  title: { fontSize: 15, fontWeight: "600", color: C.text },
  sub: { fontSize: 13, color: C.muted, marginTop: 2 },
  statsLine: { fontSize: 11, color: C.muted, marginTop: 2 },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 12, fontWeight: "600" },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 24,
  },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: C.text },
  emptySub: { fontSize: 14, color: C.muted, textAlign: "center" },
});
