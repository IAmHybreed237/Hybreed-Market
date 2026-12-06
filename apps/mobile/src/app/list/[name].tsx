import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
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
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Line, Path, Polyline } from "react-native-svg";
import { FavoriteCard } from "../../components/FavoriteProductCard";
import {
  getFavoriteListItems,
  saveFavoriteListItems,
} from "../../lib/favorite-lists";
import { StackTabBar } from "../../components/WebTabBar";
import {
  getProductById,
  getRegion,
  getVariantPrice,
  type Product,
} from "../../lib/data";
import { shortProductName } from "../../lib/product-name";
import { useT } from "../../lib/i18n";

const SheetPanel = createAnimatedComponent(View as any);

const num = (n: number) =>
  Math.round(n).toLocaleString("fr-FR").replace(/[   ]/g, " ");

const emptyImg = require("../../../assets/img/list-empty.png");

const BackIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="15 18 9 12 15 6"
      stroke="#1F1F23"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const SearchGlyph = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
    <Circle cx={11} cy={11} r={7} stroke="#8A8A96" strokeWidth={1.8} />
    <Line x1={16.5} y1={16.5} x2={21} y2={21} stroke="#8A8A96" strokeWidth={1.8} strokeLinecap="round" />
  </Svg>
);

const SheetScrim = ({
  closing,
  onPress,
}: {
  closing?: boolean;
  onPress?: () => void;
}) => {
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (closing) opacity.value = withTiming(0, { duration: 220 });
  }, [closing, opacity]);
  const anim = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <SheetPanel
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: "rgba(0,0,0,0.4)" },
        anim,
      ]}
    >
      <Pressable style={StyleSheet.absoluteFill} onPress={onPress} />
    </SheetPanel>
  );
};

const SlideUpPanel = ({
  style,
  children,
  closing,
}: {
  style?: object;
  children: React.ReactNode;
  closing?: boolean;
}) => {
  const { height } = useWindowDimensions();
  const slideY = useSharedValue(height);
  useEffect(() => {
    slideY.value = withTiming(closing ? height : 0, {
      duration: closing ? 240 : 280,
      easing: closing
        ? Easing.bezier(0.5, 0, 0.75, 0)
        : Easing.bezier(0.32, 0.72, 0, 1),
    });
  }, [closing, slideY, height]);
  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: slideY.value }],
  }));
  return <SheetPanel style={[style, anim]}>{children}</SheetPanel>;
};

const ShareIcon = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 15V3m0 0L8 7m4-4l4 4"
      stroke="#2563EB"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"
      stroke="#2563EB"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const FolderIcon = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"
      stroke="#2563EB"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const TrashIcon = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14z"
      stroke="#EF4444"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default function ListDetailScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { name } = useLocalSearchParams<{ name: string }>();
  const listName = decodeURIComponent(name ?? "");
  const [items, setItems] = useState<Product[] | null>(null);
  const [query, setQuery] = useState("");
  const [cardSheet, setCardSheet] = useState<{
    p: Product;
    closing: boolean;
  } | null>(null);

  const closeCardSheet = (then?: () => void) => {
    setCardSheet(s => (s ? { ...s, closing: true } : s));
    setTimeout(() => {
      setCardSheet(null);
      then?.();
    }, 260);
  };

  const shareProduct = (p: Product) => {
    const price = getVariantPrice(p.variants?.[0]).amount;
    const url = `${process.env.EXPO_PUBLIC_STOREFRONT_URL ?? ""}/product/${p.handle}`;
    void Share.share({
      message: `${shortProductName(p.title)}${price != null ? ` — ${num(price)} XAF` : ""}\n${url}`,
    });
  };

  // remove the product from THIS list only — stays in favorites
  const removeFromThisList = async (id: string) => {
    try {
      const map = await getFavoriteListItems();
      map[listName] = (map[listName] ?? []).filter(x => x !== id);
      await saveFavoriteListItems(map);
      setItems(prev => prev?.filter(p => p.id !== id) ?? prev);
    } catch {}
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const map = await getFavoriteListItems();
        const ids: string[] = map[listName] ?? [];
        if (!ids.length) {
          if (alive) setItems([]);
          return;
        }
        // hydrate ids into products (region-scoped card fields)
        const region = await getRegion();
        if (!region || !alive) return;
        const hydrated = await Promise.all(
          ids.map(id => getProductById(id, region.id)),
        );
        if (alive)
          setItems(hydrated.filter(Boolean) as Product[]);
      } catch {
        if (alive) setItems([]);
      }
    })();
    return () => {
      alive = false;
    };
  }, [listName]);

  const visible = useMemo(
    () =>
      (items ?? []).filter(
        p =>
          !query.trim() ||
          p.title.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [items, query],
  );

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerRow}>
          <Pressable
            style={styles.headerBtn}
            onPress={() =>
              router.canGoBack() ? router.back() : router.push("/(tabs)/favorites" as never)
            }
            hitSlop={6}
          >
            <BackIcon />
          </Pressable>
          <View style={styles.headerTitleAbs} pointerEvents="none">
            <Text style={styles.title} numberOfLines={1}>
              {listName}
            </Text>
            {items != null && (
              <Text style={styles.count}>
                {items.length} {items.length === 1 ? t("li.item_one") : t("li.item_many")}
              </Text>
            )}
          </View>
          <View style={styles.headerSpacer} />
        </View>
        <View style={styles.searchBar}>
          <SearchGlyph />
          <TextInput
            style={styles.searchInput}
            placeholder={t("lid.search")}
            placeholderTextColor="#8A8A96"
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>
      </View>

      {items != null && visible.length === 0 ? (
        <View style={[styles.content, styles.emptyWrap]}>
          <View style={styles.center}>
            <Image
              source={emptyImg}
              style={styles.emptyImg}
              contentFit="contain"
            />
            <Text style={styles.emptyTitle}>{t("ld.nothing_here_yet")}</Text>
            <Text style={styles.emptySub}>
              {query.trim()
                ? t("lid.no_match", { query: query.trim() })
                : t("lid.empty")}
            </Text>
          </View>
          <View style={{ height: insets.bottom + 90 }} />
        </View>
      ) : (
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {items == null ? (
          <View style={styles.center}>
            <Text style={styles.emptyTitle}>{t("ld.loading")}</Text>
          </View>
        ) : (
          <View style={styles.items}>
            {visible.map(p => (
              <FavoriteCard
                key={p.id}
                product={p}
                onMenuPress={() => setCardSheet({ p, closing: false })}
              />
            ))}
          </View>
        )}
        <View style={{ height: insets.bottom + 90 }} />
      </ScrollView>
      )}

      {/* per-card "..." bottom sheet — actions are list-scoped */}
      <Modal
        visible={cardSheet != null}
        transparent
        animationType="none"
        onRequestClose={() => {
          if (cardSheet) closeCardSheet();
        }}
      >
        <KeyboardAvoidingView
          style={styles.sheetWrap}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <SheetScrim
            closing={cardSheet?.closing}
            onPress={() => {
              if (cardSheet) closeCardSheet();
            }}
          />
          <SlideUpPanel
            closing={cardSheet?.closing}
            style={[styles.cardSheet, { paddingBottom: insets.bottom + 8 }]}
          >
            <View style={styles.sheetHandleWrap}>
              <View style={styles.sheetHandle} />
            </View>
            {cardSheet ? (
              <>
                <Pressable
                  style={styles.cardSheetRow}
                  onPress={() => {
                    const p = cardSheet.p;
                    closeCardSheet(() => shareProduct(p));
                  }}
                >
                  <ShareIcon />
                  <Text style={styles.cardSheetRowText}>{t("ld.share")}</Text>
                </Pressable>
                <Pressable
                  style={styles.cardSheetRow}
                  onPress={() => {
                    const id = cardSheet.p.id;
                    closeCardSheet(() =>
                      router.push(`/add-to-list?product=${id}` as never),
                    );
                  }}
                >
                  <FolderIcon />
                  <Text style={styles.cardSheetRowText}>{t("ld.add_to_another_list")}</Text>
                </Pressable>
                <Pressable
                  style={styles.cardSheetRow}
                  onPress={() => {
                    const id = cardSheet.p.id;
                    closeCardSheet(() => void removeFromThisList(id));
                  }}
                >
                  <TrashIcon />
                  <Text style={[styles.cardSheetRowText, { color: "#EF4444" }]}>
                    {t("lid.remove")}
                  </Text>
                </Pressable>
              </>
            ) : null}
          </SlideUpPanel>
        </KeyboardAvoidingView>
      </Modal>

      <StackTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F5F5F7" },
  header: {
    paddingHorizontal: 12,
    paddingBottom: 14,
    backgroundColor: "#FFFFFF",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    gap: 12,
  },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  headerBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitleAbs: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  headerSpacer: { width: 40 },
  title: { fontSize: 20, fontWeight: "500", color: "#1F1F23" },
  count: { fontSize: 13, color: "#8A8A96", marginTop: 1 },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: "#F3F3F6",
    width: "100%",
  },
  searchInput: { flex: 1, fontSize: 16, color: "#1F1F23", padding: 0 },
  scroll: { flex: 1, backgroundColor: "#FFFFFF" },
  content: {
    flexGrow: 1,
    paddingTop: 8,
    paddingHorizontal: 12,
    backgroundColor: "#F5F5F7",
  },
  items: { gap: 4 },
  emptyWrap: { flex: 1 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingHorizontal: 32,
  },
  emptyImg: { width: 110, height: 90 },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: "#1F1F23" },
  emptySub: {
    fontSize: 14,
    color: "#8A8A96",
    textAlign: "center",
    lineHeight: 20,
  },
  sheetWrap: { flex: 1, justifyContent: "flex-end" },
  sheetHandleWrap: { alignItems: "center", paddingVertical: 8 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "#D4D4DB" },
  cardSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 14,
    paddingTop: 8,
  },
  cardSheetRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 13,
  },
  cardSheetRowText: { fontSize: 15, fontWeight: "500", color: "#1F1F23" },
});
