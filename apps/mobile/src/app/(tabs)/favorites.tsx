import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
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
  FadeIn,
  FadeOut,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Line, Path, Polyline } from "react-native-svg";
import { FavoriteCard, favStyles } from "../../components/FavoriteProductCard";
import { SkeletonBox } from "../../components/Skeleton";
import { WhatsAppGate } from "../../components/WhatsAppGate";
import { useT, type TranslationKey } from "../../lib/i18n";
import {
  invalidateWishlistCache,
  wishlistRemoveLocal,
} from "../../lib/wishlist";
import {
  getVariantPrice,
  getWishlistIds,
  listWishlistProducts,
  removeFromWishlist,
  type Product,
} from "../../lib/data";
import {
  getFavoriteLists,
  saveFavoriteLists,
} from "../../lib/favorite-lists";
import { shortProductName } from "../../lib/product-name";

const selectIcon = require("../../../assets/img/favorites-select.png");
const filterIcon = require("../../../assets/img/favorites-filter.png");
const listIcon = require("../../../assets/img/favorites-list.png");
const emptyListImg = require("../../../assets/img/list-empty.png");


const SORT_OPTIONS: { key: string; label: TranslationKey }[] = [
  { key: "recent", label: "fav.sort.recent" },
  { key: "price_asc", label: "fav.sort.price_asc" },
  { key: "price_desc", label: "fav.sort.price_desc" },
  { key: "stock_first", label: "fav.sort.stock_first" },
  { key: "oos_first", label: "fav.sort.oos_first" },
];
type SortKey = string;

const SheetPanel = createAnimatedComponent(View as any);
const AnimView = createAnimatedComponent(View as any);

/** Static-then-fading backdrop for the create-list sheet. */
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

/** App convention: static backdrop, panel slides up on mount,
 *  slides back down when `closing`. */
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

const num = (n: number) =>
  Math.round(n).toLocaleString("fr-FR").replace(/[   ]/g, " ");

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

const EmptyHeart = () => (
  <Svg width={72} height={72} viewBox="0 0 24 24" fill="none">
    <Path
      d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"
      stroke="#D9D9DE"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

/** Skeleton mirroring the FavoriteCard layout while the wishlist loads. */
const FavoriteCardSkeleton = () => {
  const { width } = useWindowDimensions();
  const tile = (width - 24) / 6.5;
  return (
    <View style={favStyles.card}>
      <View style={favStyles.cardMain}>
        <SkeletonBox style={{ width: 96, height: 120, borderRadius: 14 }} />
        <View style={favStyles.cardBody}>
          <SkeletonBox style={{ height: 16, width: "45%" }} />
          <SkeletonBox style={{ height: 12, width: "30%", marginTop: 8 }} />
          <SkeletonBox style={{ height: 14, width: "85%", marginTop: 10 }} />
          <SkeletonBox style={{ height: 14, width: "65%", marginTop: 6 }} />
          <SkeletonBox
            style={{ height: 12, width: "25%", borderRadius: 999, marginTop: 8 }}
          />
          <SkeletonBox
            style={{
              height: 40,
              width: 110,
              borderRadius: 13,
              marginTop: 12,
            }}
          />
        </View>
      </View>
      <SkeletonBox
        style={{ height: 15, width: "30%", borderRadius: 999, marginTop: 16 }}
      />
      <View
        style={{
          flexDirection: "row",
          gap: 8,
          marginTop: 10,
          paddingRight: 4,
        }}
      >
        {[0, 1, 2, 3, 4].map(i => (
          <SkeletonBox
            key={i}
            style={{ width: tile, height: tile * 1.4, borderRadius: 12 }}
          />
        ))}
      </View>
    </View>
  );
};

const SortDot = ({ on }: { on: boolean }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Circle
      cx={12}
      cy={12}
      r={9}
      stroke={on ? "#2563EB" : "#C9C9D1"}
      strokeWidth={2}
    />
    {on && <Circle cx={12} cy={12} r={5} fill="#2563EB" />}
  </Svg>
);

const XIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
    <Line
      x1={6}
      y1={6}
      x2={18}
      y2={18}
      stroke="#1F1F23"
      strokeWidth={2.2}
      strokeLinecap="round"
    />
    <Line
      x1={18}
      y1={6}
      x2={6}
      y2={18}
      stroke="#1F1F23"
      strokeWidth={2.2}
      strokeLinecap="round"
    />
  </Svg>
);

const SelCheck = ({ on, onPress }: { on: boolean; onPress?: () => void }) => (
  <Pressable
    onPress={onPress}
    style={[
      favStyles.selCheck,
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
  </Pressable>
);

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

export default function FavoritesScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [unauth, setUnauth] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [sortBy, setSortBy] = useState<SortKey>("recent");
  const [sortOpen, setSortOpen] = useState(false);
  const [sortClosing, setSortClosing] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [lists, setLists] = useState<string[]>([]);
  const [listSheetOpen, setListSheetOpen] = useState(false);
  const [listClosing, setListClosing] = useState(false);
  const [listName, setListName] = useState("");
  const [cardSheet, setCardSheet] = useState<{
    p: Product;
    closing: boolean;
  } | null>(null);

  const openListSheet = () => {
    setListSheetOpen(true);
  };

  // animate the panel back down + scrim out, then unmount the modal
  const closeListSheet = () => {
    setListClosing(true);
    setListName("");
    setTimeout(() => {
      setListSheetOpen(false);
      setListClosing(false);
    }, 260);
  };

  const saveLists = (next: string[]) => {
    setLists(next);
    void saveFavoriteLists(next);
  };

  const createList = () => {
    const name = listName.trim();
    if (!name) return;
    saveLists([...lists, name]);
    closeListSheet();
  };

  // ---- per-card "..." sheet ----
  const openCardMenu = (p: Product) =>
    setCardSheet({ p, closing: false });

  const closeCardSheet = (then?: () => void) => {
    setCardSheet(s => (s ? { ...s, closing: true } : s));
    setTimeout(() => {
      setCardSheet(null);
      then?.();
    }, 260);
  };

  const shareProduct = (p: Product) => {
    const v = p.variants?.[0];
    const price = getVariantPrice(v).amount;
    const url = `${process.env.EXPO_PUBLIC_STOREFRONT_URL ?? ""}/product/${p.handle}`;
    void Share.share({
      message: `${shortProductName(p.title)}${price != null ? ` — ${num(price)} XAF` : ""}\n${url}`,
    });
  };

  const load = useCallback(async () => {
    // lists are per-account — the tab stays mounted across sign-out/sign-in,
    // so they must be re-read on every focus, not once at mount
    void getFavoriteLists().then(setLists);
    const ids = await getWishlistIds();
    if (ids == null) {
      setUnauth(true);
      setProducts([]);
      return;
    }
    setUnauth(false);
    setProducts(await listWishlistProducts());
  }, []);

  // refetch whenever the tab is focused — likes can change anywhere
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = (products ?? []).filter(
      p => !q || p.title.toLowerCase().includes(q),
    );
    if (sortBy === "recent") return filtered;
    const priceOf = (p: Product) =>
      getVariantPrice(p.variants?.[0]).amount;
    const inStock = (p: Product) =>
      (p.variants?.[0]?.inventory_quantity ?? 0) > 0;
    const sorted = [...filtered];
    if (sortBy === "price_asc" || sortBy === "price_desc") {
      const dir = sortBy === "price_asc" ? 1 : -1;
      sorted.sort((a, b) => {
        const pa = priceOf(a);
        const pb = priceOf(b);
        if (pa == null && pb == null) return 0;
        if (pa == null) return 1;
        if (pb == null) return -1;
        return dir * (pa - pb);
      });
    } else if (sortBy === "stock_first") {
      sorted.sort((a, b) => Number(inStock(b)) - Number(inStock(a)));
    } else if (sortBy === "oos_first") {
      sorted.sort((a, b) => Number(inStock(a)) - Number(inStock(b)));
    }
    return sorted;
  }, [products, query, sortBy]);

  const openSortSheet = () => setSortOpen(true);
  const closeSortSheet = (then?: () => void) => {
    setSortClosing(true);
    setTimeout(() => {
      setSortOpen(false);
      setSortClosing(false);
      then?.();
    }, 260);
  };

  const togglePick = (id: string) =>
    setPicked(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const stopSelecting = () => {
    setSelecting(false);
    setPicked(new Set());
  };

  const removeIds = async (ids: string[]) => {
    if (!ids.length || removing) return;
    setRemoving(true);
    try {
      await Promise.all(ids.map(id => removeFromWishlist(id).catch(() => {})));
      ids.forEach(wishlistRemoveLocal);
      setProducts(prev => prev?.filter(p => !ids.includes(p.id)) ?? prev);
      stopSelecting();
      await load();
    } finally {
      setRemoving(false);
    }
  };

  const hasItems = (products?.length ?? 0) > 0;

  const allPicked =
    visible.length > 0 && picked.size === visible.length;
  const toggleAll = () =>
    setPicked(allPicked ? new Set() : new Set(visible.map(p => p.id)));

  const sharePicked = () => {
    const ps = visible.filter(p => picked.has(p.id));
    if (!ps.length) return;
    void Share.share({
      message: ps.map(p => shortProductName(p.title)).join("\n"),
    });
  };

  const addPickedToList = () => {
    const ids = [...picked];
    if (!ids.length) return;
    stopSelecting();
    router.push(`/add-to-list?products=${ids.join(",")}` as never);
  };

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        {selecting ? (
          <AnimView
            key="sel-top"
            entering={FadeIn.duration(160)}
            exiting={FadeOut.duration(140)}
            style={styles.headerRow}
          >
            <Text style={styles.selCount}>
              Selected: {picked.size}/{visible.length}
            </Text>
            <Pressable
              style={[styles.headerBtn, { marginLeft: "auto" }]}
              onPress={stopSelecting}
              hitSlop={6}
            >
              <XIcon />
            </Pressable>
          </AnimView>
        ) : (
          <AnimView
            key="norm-top"
            entering={FadeIn.duration(160)}
            exiting={FadeOut.duration(140)}
            style={styles.headerRow}
          >
            <Pressable
              style={styles.headerBtn}
              onPress={() =>
                router.canGoBack() ? router.back() : router.push("/(tabs)" as never)
              }
              hitSlop={6}
            >
              <BackIcon />
            </Pressable>
            <View style={styles.headerTitleAbs} pointerEvents="none">
              <Text style={styles.title}>{t("fav.title")}</Text>
              {products != null && (
                <Text style={styles.count}>
                  {products.length} item{products.length === 1 ? "" : "s"}
                </Text>
              )}
            </View>
            <View style={styles.headerRight}>
              <Pressable
                style={styles.headerBtn}
                onPress={() => hasItems && setSelecting(true)}
                hitSlop={6}
              >
                <Image
                  source={selectIcon}
                  style={favStyles.headerIconImg}
                  contentFit="contain"
                />
              </Pressable>
              <Pressable
                style={styles.headerBtn}
                onPress={openSortSheet}
                hitSlop={6}
              >
                <Image
                  source={filterIcon}
                  style={favStyles.headerIconImg}
                  contentFit="contain"
                />
              </Pressable>
            </View>
          </AnimView>
        )}
        {selecting ? (
          <AnimView
            key="sel-actions"
            entering={FadeIn.duration(160)}
            exiting={FadeOut.duration(140)}
            style={styles.selRow}
          >
            <View style={styles.selIcons}>
              <Pressable
                style={styles.selIconBtn}
                onPress={() => removeIds([...picked])}
                disabled={picked.size === 0 || removing}
                hitSlop={6}
              >
                <TrashIcon />
              </Pressable>
              <Pressable
                style={styles.selIconBtn}
                onPress={sharePicked}
                disabled={picked.size === 0}
                hitSlop={6}
              >
                <ShareIcon />
              </Pressable>
              <Pressable
                style={styles.selIconBtn}
                onPress={addPickedToList}
                disabled={picked.size === 0}
                hitSlop={6}
              >
                <Image
                  source={listIcon}
                  style={favStyles.selListIcon}
                  tintColor="#2563EB"
                  contentFit="contain"
                />
              </Pressable>
            </View>
            <Pressable style={styles.selAllWrap} onPress={toggleAll} hitSlop={6}>
              <Text style={styles.selAllText}>{t("fav.select_all")}</Text>
              <SelCheck on={allPicked} />
            </Pressable>
          </AnimView>
        ) : (
          <AnimView
            key="search"
            entering={FadeIn.duration(160)}
            exiting={FadeOut.duration(140)}
          >
            <View style={styles.searchBar}>
              <SearchGlyph />
              <TextInput
                style={styles.searchInput}
                placeholder={t("fav.search_placeholder")}
                placeholderTextColor="#8A8A96"
                value={query}
                onChangeText={setQuery}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>
          </AnimView>
        )}
      </View>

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
            progressBackgroundColor="#FFFFFF"
          />
        }
      >
        {/* Lists card */}
        <View style={styles.listsCard}>
          {lists.length === 0 ? (
            <>
              <Text style={styles.listsTitle}>{t("fav.lists")}</Text>
              <Pressable style={styles.listRow} onPress={openListSheet}>
                <Image
                  source={listIcon}
                  style={favStyles.listIconImg}
                  contentFit="contain"
                />
                <View style={styles.listText}>
                  <Text style={styles.listName}>{t("fav.create_list")}</Text>
                  <Text style={styles.listSub}>
                    To keep your favorites organised
                  </Text>
                </View>
                <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                  <Polyline
                    points="9 6 15 12 9 18"
                    stroke="#B9B9C2"
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </Pressable>
            </>
          ) : (
            <>
              <View style={styles.listsHead}>
                <Text style={styles.listsTitle}>{t("fav.lists")}</Text>
                <Pressable style={styles.listsAll} hitSlop={6} onPress={() => router.push("/lists" as never)}>
                  <Text style={styles.listsAllText}>{t("cart.all")}</Text>
                  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
                    <Polyline
                      points="9 6 15 12 9 18"
                      stroke="#2563EB"
                      strokeWidth={2.4}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </Pressable>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.listsRow}
              >
                <Pressable onPress={openListSheet} hitSlop={4}>
                  <Image
                    source={listIcon}
                    style={favStyles.listPillIcon}
                    contentFit="contain"
                  />
                </Pressable>
                {lists.map((name, i) => (
                  <Pressable
                    key={`${name}-${i}`}
                    style={styles.listPill}
                    onPress={() =>
                      router.push(
                        `/list/${encodeURIComponent(name)}` as never,
                      )
                    }
                  >
                    <Text style={styles.listPillText} numberOfLines={1}>
                      {name}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </>
          )}
        </View>

        {products == null ? (
          <View style={styles.list}>
            {[0, 1, 2].map(i => (
              <FavoriteCardSkeleton key={i} />
            ))}
          </View>
        ) : unauth ? (
          <View style={styles.center}>
            <EmptyHeart />
            <Text style={styles.emptyTitle}>{t("fav.signin_title")}</Text>
            <Text style={styles.emptySub}>
              Your liked items are saved to your account.
            </Text>
            <Pressable style={styles.ctaBtn} onPress={() => setGateOpen(true)}>
              <Text style={styles.ctaText}>{t("fav.signin_cta")}</Text>
            </Pressable>
          </View>
        ) : visible.length === 0 ? (
          <View style={styles.center}>
            <Image source={emptyListImg} style={{ width: 110, height: 90 }} contentFit="contain" />
            <Text style={styles.emptyTitle}>
              {query.trim() ? t("fav.empty_search") : t("fav.empty_none")}
            </Text>
            <Text style={styles.emptySub}>
              {query.trim()
                ? t("fav.empty_search_sub", { query: query.trim() })
                : t("fav.empty_none_sub")}
            </Text>
            {!query.trim() && (
              <Pressable
                style={styles.ctaBtn}
                onPress={() => router.push("/(tabs)" as never)}
              >
                <Text style={styles.ctaText}>{t("fav.start_browsing")}</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <View style={styles.list}>
            {visible.map(p => (
              <AnimView key={p.id} layout={LinearTransition.duration(200)}>
                <FavoriteCard
                  product={p}
                  selecting={selecting}
                  selected={picked.has(p.id)}
                  onToggleSelect={() => togglePick(p.id)}
                  onMenuPress={() => openCardMenu(p)}
                />
              </AnimView>
            ))}
          </View>
        )}
        <View style={{ height: insets.bottom + 40 }} />
      </ScrollView>

      {/* sort bottom sheet */}
      <Modal
        visible={sortOpen}
        transparent
        animationType="none"
        onRequestClose={() => closeSortSheet()}
      >
        <KeyboardAvoidingView
          style={styles.sheetWrap}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <SheetScrim closing={sortClosing} onPress={() => closeSortSheet()} />
          <SlideUpPanel
            closing={sortClosing}
            style={[styles.cardSheet, { paddingBottom: insets.bottom + 8 }]}
          >
            <View style={styles.sheetHandleWrap}>
              <View style={styles.sheetHandle} />
            </View>
            <Text style={styles.sortTitle}>{t("fav.sort_by")}</Text>
            {SORT_OPTIONS.map(o => (
              <Pressable
                key={o.key}
                style={styles.sortRow}
                onPress={() =>
                  closeSortSheet(() => setSortBy(o.key))
                }
              >
                <Text style={styles.sortRowText}>{t(o.label)}</Text>
                <SortDot on={sortBy === o.key} />
              </Pressable>
            ))}
          </SlideUpPanel>
        </KeyboardAvoidingView>
      </Modal>

      {/* create-list bottom sheet */}
      <Modal
        visible={listSheetOpen}
        transparent
        animationType="none"
        onRequestClose={closeListSheet}
      >
        <KeyboardAvoidingView
          style={styles.sheetWrap}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <SheetScrim closing={listClosing} onPress={closeListSheet} />
          <SlideUpPanel
            closing={listClosing}
            style={[styles.listSheet, { paddingBottom: insets.bottom + 2 }]}
          >
            <View style={styles.sheetHandleWrap}>
              <View style={styles.sheetHandle} />
            </View>
            <Text style={styles.listSheetTitle}>{t("fav.choose_name")}</Text>
            <TextInput
              style={styles.listInput}
              placeholder={t("fav.list_name_placeholder")}
              placeholderTextColor="#8A8A96"
              value={listName}
              onChangeText={setListName}
              autoFocus
              autoCapitalize="sentences"
              returnKeyType="done"
              onSubmitEditing={createList}
            />
            <Pressable
              style={[
                styles.createListBtn,
                !listName.trim() && { opacity: 0.45 },
              ]}
              disabled={!listName.trim()}
              onPress={createList}
            >
              <Text style={styles.createListText}>{t("fav.create_list_cta")}</Text>
            </Pressable>
          </SlideUpPanel>
        </KeyboardAvoidingView>
      </Modal>

      {/* per-card "..." bottom sheet */}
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
                  <Text style={styles.cardSheetRowText}>{t("fav.share")}</Text>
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
                  <Text style={styles.cardSheetRowText}>{t("fav.add_to_list")}</Text>
                </Pressable>
                <Pressable
                  style={styles.cardSheetRow}
                  onPress={() => {
                    const id = cardSheet.p.id;
                    closeCardSheet(() => void removeIds([id]));
                  }}
                >
                  <TrashIcon />
                  <Text style={[styles.cardSheetRowText, { color: "#EF4444" }]}>
                    Remove
                  </Text>
                </Pressable>
              </>
            ) : null}
          </SlideUpPanel>
        </KeyboardAvoidingView>
      </Modal>

      <WhatsAppGate
        visible={gateOpen}
        reason={t("fav.gate_reason")}
        onClose={() => setGateOpen(false)}
        onDone={() => {
          setGateOpen(false);
          invalidateWishlistCache();
          void load();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F5F5F7" },
  header: {
    paddingHorizontal: 12,
    paddingBottom: 22,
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
  headerRight: { flexDirection: "row", marginLeft: "auto" },
  title: { fontSize: 20, fontWeight: "500", color: "#1F1F23" },
  count: { fontSize: 13, color: "#8A8A96", marginTop: 1 },
  selCount: { fontSize: 17, fontWeight: "600", color: "#1F1F23" },
  selRow: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selIcons: { flexDirection: "row", alignItems: "center", gap: 12 },
  selIconBtn: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  selAllWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  selAllText: { fontSize: 15, fontWeight: "600", color: "#1F1F23" },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "#F3F3F6",
    alignSelf: "center",
    width: "100%",
  },
  searchInput: { flex: 1, fontSize: 16, color: "#1F1F23", padding: 0 },
  scroll: { flex: 1, backgroundColor: "#F5F5F7" },
  content: {
    paddingTop: 4,
    paddingHorizontal: 12,
    backgroundColor: "#F5F5F7",
  },
  listsCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingTop: 10,
    paddingBottom: 16,
    paddingHorizontal: 16,
    marginBottom: 4,
    marginHorizontal: -12,
  },
  listsTitle: { fontSize: 17, fontWeight: "700", color: "#1F1F23" },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 12,
  },
  listText: { flex: 1 },
  listName: { fontSize: 15, fontWeight: "600", color: "#1F1F23" },
  listSub: { fontSize: 13, color: "#8A8A96", marginTop: 2 },
  listsHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  listsAll: { flexDirection: "row", alignItems: "center", gap: 2 },
  listsAllText: { fontSize: 14, fontWeight: "600", color: "#2563EB" },
  listsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    paddingRight: 4,
  },
  listPill: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: "#F3F3F6",
    alignItems: "center",
    justifyContent: "center",
  },
  listPillText: { fontSize: 14, fontWeight: "500", color: "#1F1F23" },
  list: { gap: 4 },
  center: {
    alignItems: "center",
    paddingTop: 70,
    paddingHorizontal: 32,
    gap: 10,
  },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: "#1F1F23" },
  emptySub: {
    fontSize: 14,
    color: "#8A8A96",
    textAlign: "center",
    lineHeight: 20,
  },
  ctaBtn: {
    marginTop: 10,
    height: 44,
    paddingHorizontal: 28,
    borderRadius: 12,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: { fontSize: 15, fontWeight: "600", color: "#FFFFFF" },
  sortTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F1F23",
    marginTop: 6,
    marginBottom: 4,
  },
  sortRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
  },
  sortRowText: { fontSize: 15, fontWeight: "500", color: "#1F1F23" },
  sheetWrap: { flex: 1, justifyContent: "flex-end" },
  sheetHandleWrap: { alignItems: "center", paddingVertical: 8 },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: "#D4D4DB" },
  listSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 14,
    paddingTop: 8,
  },
  listSheetTitle: { fontSize: 18, fontWeight: "600", color: "#1F1F23" },
  listInput: {
    marginTop: 8,
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#2563EB",
    paddingHorizontal: 14,
    fontSize: 16,
    color: "#1F1F23",
  },
  createListBtn: {
    marginTop: 14,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  createListText: { fontSize: 16, fontWeight: "600", color: "#FFFFFF" },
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

