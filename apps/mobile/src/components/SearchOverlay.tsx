import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useT } from "../lib/i18n";
import Svg, { Circle, Line } from "react-native-svg";
import {
  createAnimatedComponent,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withTiming,
} from "react-native-reanimated";
import {
  getRecentProducts,
  getSearches,
  removeSearch,
  trackSearch,
  type ViewInfo,
} from "../lib/behavior";
import { mediaAsset, searchSuggest, type SearchSuggestion } from "../lib/data";
import { startImageSearch } from "../lib/imageSearch";
import { shortProductName } from "../lib/product-name";

const cameraImg = require("../../assets/img/icons/camera-search.png");
const AnimatedView = createAnimatedComponent(View as any);

const SearchGlyph = ({ color = "#8A8A96", size = 20 }: { color?: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Circle cx={11} cy={11} r={7} stroke={color} strokeWidth={1.9} />
    <Line
      x1={21}
      y1={21}
      x2={16.5}
      y2={16.5}
      stroke={color}
      strokeWidth={1.9}
      strokeLinecap="round"
    />
  </Svg>
);

const ClearGlyph = () => (
  <Svg width={10} height={10} viewBox="0 0 24 24" fill="none">
    <Line x1={6} y1={6} x2={18} y2={18} stroke="#1F1F23" strokeWidth={3} strokeLinecap="round" />
    <Line x1={18} y1={6} x2={6} y2={18} stroke="#1F1F23" strokeWidth={3} strokeLinecap="round" />
  </Svg>
);

const num = (n: number) =>
  `${Math.round(n).toLocaleString("fr-FR").replace(/ /g, " ")} XAF`;

/**
 * Full-screen search overlay — port of storefront MobileSearch.
 * Tapping the header/catalog search field opens this; submitting a query
 * navigates to /search?q=...
 */
export const SearchOverlay = ({ onClose }: { onClose: () => void }) => {
  const insets = useSafeAreaInsets();
  const t = useT();
  const inputRef = useRef<any>(null);

  const [query, setQuery] = useState("");
  const [searches, setSearches] = useState<string[]>([]);
  const [recents, setRecents] = useState<ViewInfo[]>([]);
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);

  // web: field slides in from right, cancel delayed, content fades in late
  const fieldX = useSharedValue(30);
  const fieldO = useSharedValue(0);
  const cancelX = useSharedValue(52);
  const cancelO = useSharedValue(0);
  const bodyO = useSharedValue(0);

  useEffect(() => {
    const ease = Easing.bezier(0.2, 0.8, 0.2, 1);
    fieldX.value = withTiming(0, { duration: 340, easing: ease });
    fieldO.value = withTiming(1, { duration: 340, easing: ease });
    cancelX.value = withDelay(100, withTiming(0, { duration: 320, easing: ease }));
    cancelO.value = withDelay(100, withTiming(1, { duration: 320, easing: ease }));
    bodyO.value = withDelay(140, withTiming(1, { duration: 220, easing: Easing.out(Easing.ease) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const fieldAnim = useAnimatedStyle(() => ({
    opacity: fieldO.value,
    transform: [{ translateX: fieldX.value }],
  }));
  const cancelAnim = useAnimatedStyle(() => ({
    opacity: cancelO.value,
    transform: [{ translateX: cancelX.value }],
  }));
  const bodyAnim = useAnimatedStyle(() => ({ opacity: bodyO.value }));

  const refreshLists = async () => {
    setSearches(await getSearches(10));
    setRecents(await getRecentProducts(10));
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setQuery("");
      setSuggestions([]);
      refreshLists();
      inputRef.current?.focus();
    }, 60);
    return () => clearTimeout(t);
  }, []);

  // debounced suggestions while typing (web: 250ms, min 2 chars)
  useEffect(() => {
    const q = query.trim();
    const t = setTimeout(() => {
      if (q.length < 2) {
        setSuggestions([]);
        return;
      }
      searchSuggest(q)
        .then(setSuggestions)
        .catch(() => setSuggestions([]));
    }, q.length >= 2 ? 250 : 0);
    return () => clearTimeout(t);
  }, [query]);

  const close = () => {
    Keyboard.dismiss();
    onClose();
  };

  const go = (term?: string) => {
    const q = (term ?? query).trim();
    if (!q) return;
    void trackSearch(q);
    Keyboard.dismiss();
    router.push({ pathname: "/search", params: { q } });
  };

  const openProduct = (handle: string, term?: string) => {
    if (term) void trackSearch(term);
    Keyboard.dismiss();
    router.push(`/product/${handle}`);
  };

  const searching = query.trim().length >= 2;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
        {/* header row */}
        <View style={styles.headerRow}>
          <AnimatedView style={[styles.fieldWrap, fieldAnim]}>
            <SearchGlyph color="#8A8A96" size={20} />
            <TextInput
              ref={inputRef}
              style={styles.input}
              placeholder={t("search.title")}
              placeholderTextColor="#8A8A96"
              value={query}
              onChangeText={setQuery}
              onSubmitEditing={() => go()}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
            />
            <Pressable
              style={styles.cameraBtn}
              onPress={startImageSearch}
              accessibilityLabel={t("hdr.search_img")}
              hitSlop={6}
            >
              <Image source={cameraImg} style={styles.cameraImg} contentFit="contain" />
            </Pressable>
          </AnimatedView>
          <AnimatedView style={cancelAnim}>
            <Pressable onPress={close} hitSlop={8} style={styles.cancelBtn}>
              <Text style={styles.cancelText}>{t("shared.cancel")}</Text>
            </Pressable>
          </AnimatedView>
        </View>

        <AnimatedView style={[styles.body, bodyAnim]}>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {searching ? (
              <View>
                {suggestions.length === 0 && (
                  <Pressable style={styles.seeAll} onPress={() => go()}>
                    <Text style={styles.seeAllText}>
                      See all results for &quot;{query.trim()}&quot;
                    </Text>
                  </Pressable>
                )}
                {suggestions.map(s => (
                  <Pressable
                    key={s.handle}
                    style={styles.suggestionRow}
                    onPress={() => openProduct(s.handle, query.trim())}
                  >
                    {s.image ? (
                      <Image
                        source={{ uri: mediaAsset(s.image, "thumb") }}
                        style={styles.suggestionThumb}
                        contentFit="cover"
                      />
                    ) : (
                      <View style={[styles.suggestionThumb, styles.suggestionThumbEmpty]} />
                    )}
                    <View style={styles.suggestionText}>
                      <Text style={styles.suggestionTitle} numberOfLines={1}>
                        {shortProductName(s.title)}
                      </Text>
                      {s.price != null && (
                        <Text style={styles.suggestionPrice}>{num(s.price)}</Text>
                      )}
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : (
              <View>
                {searches.length > 0 && (
                  <View style={styles.historyBlock}>
                    <Text style={styles.sectionLabel}>{t("search.history")}</Text>
                    <View style={styles.chipsWrap}>
                      {searches.map(s => (
                        <View key={s} style={styles.historyChip}>
                          <Pressable
                            style={styles.historyChipTextWrap}
                            onPress={() => go(s)}
                          >
                            <Text style={styles.historyChipText} numberOfLines={1}>
                              {s}
                            </Text>
                          </Pressable>
                          <Pressable
                            style={styles.historyChipRemove}
                            onPress={async () => {
                              await removeSearch(s);
                              refreshLists();
                            }}
                            hitSlop={6}
                          >
                            <ClearGlyph />
                          </Pressable>
                        </View>
                      ))}
                    </View>
                  </View>
                )}

                {recents.length > 0 && (
                  <View style={styles.recentsBlock}>
                    <Text style={styles.sectionLabel}>{t("search.recently_viewed")}</Text>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.recentsRow}
                    >
                      {recents.map(p => (
                        <Pressable
                          key={p.handle}
                          style={styles.recentCard}
                          onPress={() => openProduct(p.handle)}
                        >
                          {p.image ? (
                            <Image
                              source={{ uri: mediaAsset(p.image, "card") }}
                              style={styles.recentImage}
                              contentFit="cover"
                            />
                          ) : (
                            <View style={[styles.recentImage, styles.recentImageEmpty]} />
                          )}
                          <Text style={styles.recentTitle} numberOfLines={2}>
                            {shortProductName(p.title)}
                          </Text>
                          {p.price != null && (
                            <Text style={styles.recentPrice}>{num(p.price)}</Text>
                          )}
                        </Pressable>
                      ))}
                    </ScrollView>
                  </View>
                )}
              </View>
            )}
          </ScrollView>
        </AnimatedView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#fff" },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 10,
    backgroundColor: "#fff",
  },
  fieldWrap: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#F0F0F3",
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 14,
    paddingRight: 8,
  },
  input: {
    flex: 1,
    height: "100%",
    fontSize: 15,
    color: "#1F1F23",
    paddingVertical: 0,
  },
  cameraBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  cameraImg: { height: 24, width: 31 },
  cancelBtn: { paddingHorizontal: 4 },
  cancelText: { fontSize: 15, fontWeight: "600", color: "#2563EB" },
  body: { flex: 1 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingBottom: 32 },
  seeAll: {
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#F0F0F3",
  },
  seeAllText: { fontSize: 15, fontWeight: "500", color: "#2563EB" },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  suggestionThumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#F0F0F3",
  },
  suggestionThumbEmpty: {},
  suggestionText: { flex: 1, minWidth: 0 },
  suggestionTitle: {
    fontSize: 14,
    fontWeight: "500",
    color: "#1F1F23",
  },
  suggestionPrice: { fontSize: 13, color: "#8A8A96", marginTop: 2 },
  historyBlock: { paddingTop: 8, paddingBottom: 20 },
  recentsBlock: { paddingTop: 4 },
  sectionLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: "#8A8A96",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  chipsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  historyChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#F0F0F3",
    borderRadius: 999,
    paddingLeft: 14,
    paddingRight: 4,
    paddingVertical: 6,
    maxWidth: 240,
  },
  historyChipTextWrap: { flexShrink: 1 },
  historyChipText: { fontSize: 14, color: "#1F1F23" },
  historyChipRemove: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#D9D9E0",
    alignItems: "center",
    justifyContent: "center",
  },
  recentsRow: { gap: 12, paddingBottom: 4 },
  recentCard: { width: 104 },
  recentImage: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 12,
    backgroundColor: "#F0F0F3",
  },
  recentImageEmpty: {},
  recentTitle: {
    marginTop: 6,
    fontSize: 12,
    fontWeight: "500",
    color: "#1F1F23",
    lineHeight: 15,
  },
  recentPrice: { fontSize: 12, color: "#8A8A96", marginTop: 2 },
});
