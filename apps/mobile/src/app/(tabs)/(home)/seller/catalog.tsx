import { useT } from "../../../../lib/i18n";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  BackHandler,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Polyline, Rect } from "react-native-svg";
import { SellerProductCard } from "../../../../components/SellerProductCard";
import { SkeletonBox } from "../../../../components/Skeleton";
import {
  categorySubtreeIds,
  getRegion,
  listCategories,
  listSellerProducts,
  type Category,
  type Offer,
} from "../../../../lib/data";
import { HEADER_COLORS, HEADER_DEFAULT } from "../../../category/[handle]";

const BackIcon = () => (
  <Svg width={28} height={28} viewBox="0 0 24 24" stroke="#1F1F23">
    <Polyline
      points="15 18 9 12 15 6"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const RowChevron = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24" stroke="#8A8A96">
    <Polyline
      points="9 18 15 12 9 6"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const GridIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24">
    <Rect x={3.25} y={3.25} width={7.5} height={7.5} rx={2} fill="#8A8A96" />
    <Rect x={13.25} y={3.25} width={7.5} height={7.5} rx={2} fill="#8A8A96" />
    <Rect x={3.25} y={13.25} width={7.5} height={7.5} rx={2} fill="#8A8A96" />
    <Rect x={13.25} y={13.25} width={7.5} height={7.5} rx={2} fill="#8A8A96" />
  </Svg>
);

export default function SellerCatalogScreen() {
  const t = useT();
  const { seller_id, seller_name } = useLocalSearchParams<{
    seller_id: string;
    seller_name?: string;
  }>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();

  const [offers, setOffers] = useState<Offer[] | null>(null);
  const [cats, setCats] = useState<Category[]>([]);
  const [stack, setStack] = useState<Category[]>([]);
  const [leaf, setLeaf] = useState<Category | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const region = await getRegion();
    const [list, categories] = await Promise.all([
      seller_id && region
        ? listSellerProducts(seller_id, region.id)
        : Promise.resolve([]),
      listCategories(),
    ]);
    setOffers(list);
    setCats(categories);
  }, [seller_id]);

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

  // Android hardware back: unwind the drill-down before leaving the screen.
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (leaf) {
        setLeaf(null);
        return true;
      }
      if (stack.length) {
        setStack((s) => s.slice(0, -1));
        return true;
      }
      return false;
    });
    return () => sub.remove();
  });

  const catById = useMemo(() => new Map(cats.map((c) => [c.id, c])), [cats]);

  // Seller's categories plus every ancestor, so the tree shows the full
  // path (e.g. Shoes > Sneakers) even when the parent has no direct products.
  const relevant = useMemo(() => {
    const set = new Set<string>();
    const addBranch = (id: string) => {
      let cur = catById.get(id);
      let guard = 0;
      while (cur && !set.has(cur.id) && guard++ < 50) {
        set.add(cur.id);
        cur = cur.parent_category_id
          ? catById.get(cur.parent_category_id)
          : undefined;
      }
    };
    for (const o of offers ?? [])
      for (const c of o.product?.categories ?? []) addBranch(c.id);
    return set;
  }, [offers, catById]);

  const childrenOf = (parentId: string | null) =>
    cats
      .filter(
        (c) =>
          relevant.has(c.id) &&
          (parentId
            ? c.parent_category_id === parentId
            : !c.parent_category_id ||
              !relevant.has(c.parent_category_id)),
      )
      .sort(
        (a, b) =>
          (a.rank ?? 0) - (b.rank ?? 0) || a.name.localeCompare(b.name),
      );

  const offersIn = (catId: string) => {
    const ids = new Set(categorySubtreeIds(cats, catId));
    return (offers ?? []).filter((o) =>
      (o.product?.categories ?? []).some((c) => ids.has(c.id)),
    );
  };

  const current = stack.length ? stack[stack.length - 1] : null;
  const nodes = childrenOf(current?.id ?? null);
  const leafOffers = leaf ? offersIn(leaf.id) : [];

  const openNode = (c: Category) => {
    if (childrenOf(c.id).length > 0) setStack((s) => [...s, c]);
    else setLeaf(c);
  };

  const onBack = () => {
    if (leaf) setLeaf(null);
    else if (stack.length) setStack((s) => s.slice(0, -1));
    else router.back();
  };

  const shown = leaf ?? current;
  const title = shown?.name ?? seller_name ?? t("sc.catalog");
  const headerBg =
    (shown?.handle && HEADER_COLORS[shown.handle]) || HEADER_DEFAULT;

  const cardW = (width - 8 - 4) / 2;
  const grid = (list: Offer[]) => (
    <View style={styles.grid}>
      {list.map((offer) => (
        <SellerProductCard key={offer.id} offer={offer} cardW={cardW} />
      ))}
    </View>
  );

  const showGrid = leaf != null || nodes.length === 0;
  const gridOffers = leaf ? leafOffers : offers ?? [];

  return (
    <View style={styles.safe}>
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 4, backgroundColor: headerBg },
        ]}
      >
        <Pressable style={styles.backBtn} onPress={onBack} hitSlop={8}>
          <BackIcon />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {offers == null ? (
        <View style={styles.content}>
          <SkeletonBox style={{ height: 52, borderRadius: 12, marginTop: 16 }} />
          <SkeletonBox style={{ height: 52, borderRadius: 12, marginTop: 10 }} />
          <SkeletonBox style={{ height: 52, borderRadius: 12, marginTop: 10 }} />
        </View>
      ) : showGrid ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.gridContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#2563EB"
              colors={["#2563EB"]}
            />
          }
        >
          {gridOffers.length === 0 ? (
            <Text style={styles.empty}>{t("sc.no_products_yet")}</Text>
          ) : (
            grid(gridOffers)
          )}
        </ScrollView>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#2563EB"
              colors={["#2563EB"]}
            />
          }
        >
          <View style={styles.subCard}>
            {nodes.map((c, i) => {
              const count = offersIn(c.id).length;
              return (
                <Pressable
                  key={c.id}
                  style={[
                    styles.subRow,
                    i < nodes.length - 1 && styles.subRowBorder,
                  ]}
                  onPress={() => openNode(c)}
                >
                  <View style={styles.subThumb}>
                    <GridIcon />
                  </View>
                  <Text style={styles.subRowText} numberOfLines={1}>
                    {c.name}
                  </Text>
                  {count > 0 && (
                    <Text style={styles.subCount}>{count}</Text>
                  )}
                  <RowChevron />
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  backBtn: {
    width: 44,
    height: 44,
    marginLeft: -10,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "600",
    color: "#1F1F23",
  },
  headerSpacer: { width: 44 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingVertical: 16, paddingBottom: 40 },
  gridContent: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 4,
    paddingHorizontal: 4,
    paddingVertical: 8,
    paddingBottom: 40,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  empty: {
    textAlign: "center",
    color: "#8A8A96",
    fontSize: 15,
    marginTop: 60,
  },
  subCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    overflow: "hidden",
    marginHorizontal: -16,
  },
  subThumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#F6F6F9",
    alignItems: "center",
    justifyContent: "center",
  },
  subRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  subRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#EEEEEE",
  },
  subRowText: { flex: 1, fontSize: 17, color: "#1F1F23" },
  subCount: { fontSize: 13, color: "#8A8A96" },
});
