import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  createAnimatedComponent,
  Easing,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SkeletonBox } from "../components/Skeleton";
import { StackTabBar } from "../components/WebTabBar";
import {
  formatPrice,
  listHistoryItems,
  mediaAsset,
  type HistoryItem,
  type HistoryStatus,
} from "../lib/data";
import { shortProductName } from "../lib/product-name";
import { gt, languageTag, useLanguage, useT, type TranslationKey } from "../lib/i18n";

const AnimatedView = createAnimatedComponent(View as any);
const AnimatedFlatList = createAnimatedComponent(FlatList as any);

const C = {
  bg: "#F7F7F7",
  card: "#FFFFFF",
  text: "#1F1F23",
  muted: "#8A8A96",
  faint: "#B5B5C0",
  border: "#E4E4EA",
  input: "#F1F1F4",
  blue: "#2563EB",
  blueBg: "#EFF6FF",
  green: "#16A34A",
  red: "#DC2626",
  amber: "#F59E0B",
};

const FILTER_ROW_H = 48;

const setShared = (sv: SharedValue<number>, v: number) => {
  sv.value = v;
};
const FILTER_OVERLAP = 20;

const STATUS_META: Record<
  HistoryStatus,
  { label: TranslationKey; hasDate?: boolean; color: string }
> = {
  delivered: { label: "hist.st.delivered_on", hasDate: true, color: C.green },
  cancelled: { label: "hist.st.cancelled_on", hasDate: true, color: C.red },
  cancelled_by_seller: {
    label: "hist.st.cancelled_by_seller",
    hasDate: true,
    color: C.red,
  },
  returned: { label: "hist.st.returned_on", hasDate: true, color: C.muted },
  processing_return: { label: "hist.st.processing_return", color: C.amber },
  under_review: { label: "hist.st.under_review", color: C.muted },
};

const STATUS_OPTIONS: { value: HistoryStatus | "all"; label: TranslationKey }[] = [
  { value: "all", label: "hist.opt.all_statuses" },
  { value: "delivered", label: "hist.opt.delivered" },
  { value: "cancelled", label: "hist.opt.cancelled" },
  { value: "cancelled_by_seller", label: "hist.opt.cancelled_by_seller" },
  { value: "returned", label: "hist.opt.returned" },
  { value: "processing_return", label: "hist.opt.processing_return" },
  { value: "under_review", label: "hist.opt.under_review" },
];

const monthName = (d: Date, style: "long" | "short" = "long") =>
  new Intl.DateTimeFormat(languageTag(), { month: style }).format(d);

type SortBy = "newest" | "oldest" | "price_desc" | "price_asc";

const SORT_OPTIONS: { value: SortBy; label: TranslationKey }[] = [
  { value: "newest", label: "hist.sort.newest" },
  { value: "oldest", label: "hist.sort.oldest" },
  { value: "price_desc", label: "hist.sort.price_desc" },
  { value: "price_asc", label: "hist.sort.price_asc" },
];

const HistoryCard = ({ item }: { item: HistoryItem }) => {
  const t = useT();
  const meta = STATUS_META[item.status];
  const currency = (item.currency ?? "xaf").toUpperCase();
  return (
    <View style={styles.cardItem}>
      {item.image ? (
        <Image
          source={{ uri: mediaAsset(item.image, "thumb") }}
          style={styles.cardImg}
          contentFit="cover"
        />
      ) : (
        <View style={[styles.cardImg, { backgroundColor: "#F0F0F4" }]} />
      )}
      <View style={styles.cardBody}>
        {item.price != null ? (
          <Text style={styles.price}>{formatPrice(item.price, currency)}</Text>
        ) : null}
        <Text style={styles.name} numberOfLines={2}>
          {shortProductName(item.title)}
        </Text>
        <Text style={[styles.status, { color: meta.color }]} numberOfLines={1}>
          {t(meta.label)}
        </Text>
        {meta.hasDate && item.dateLabel ? (
          <Text style={[styles.statusDate, { color: meta.color }]}>
            {item.dateLabel}
          </Text>
        ) : null}
        <Pressable
          style={styles.similarBtn}
          onPress={() =>
            item.productId
              ? router.push({
                  pathname: "/search",
                  params: { similar: item.productId },
                })
              : router.push({
                  pathname: "/search",
                  params: { q: item.title },
                })
          }
        >
          <View style={styles.similarIcon}>
            <View style={styles.similarIconBack} />
            <View style={styles.similarIconFront}>
              <Ionicons name="add" size={10} color={C.blue} />
            </View>
          </View>
          <Text style={styles.similarText}>{t("hist.similar")}</Text>
        </Pressable>
      </View>
    </View>
  );
};

const OptionSheet = <T extends string>({
  visible,
  title,
  options,
  current,
  onPick,
  onClose,
  y,
}: {
  visible: boolean;
  title: string;
  options: { value: T; label: TranslationKey }[];
  current: T;
  onPick: (v: T) => void;
  onClose: () => void;
  y: SharedValue<number>;
}) => {
  const t = useT();
  const insets = useSafeAreaInsets();
  // scrim fades with the sheet's position so both animate together
  const scrimStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - y.value / 500),
  }));
  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <AnimatedView style={[styles.sortScrim, scrimStyle]}>
        <Pressable style={{ flex: 1 }} onPress={onClose} />
      </AnimatedView>
      <AnimatedView
        style={[
          styles.sortSheet,
          {
            paddingBottom: Math.max(insets.bottom, 10),
            transform: [{ translateY: y }],
          },
        ]}
      >
        <View style={styles.sortCard}>
          <Text style={styles.sortTitle}>{title}</Text>
          {options.map((o, i) => (
            <View key={o.value}>
              {i > 0 ? <View style={styles.sortDivider} /> : null}
              <Pressable
                style={styles.sortOption}
                onPress={() => onPick(o.value)}
              >
                <Text
                  style={[
                    styles.sortOptionText,
                    o.value === current && styles.sortOptionActive,
                  ]}
                >
                  {t(o.label)}
                </Text>
              </Pressable>
            </View>
          ))}
        </View>
        <Pressable style={styles.sortCancel} onPress={onClose}>
          <Text style={styles.sortCancelText}>{t("shared.cancel")}</Text>
        </Pressable>
      </AnimatedView>
    </Modal>
  );
};

export default function HistoryScreen() {
  const t = useT();
  const { language } = useLanguage();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<HistoryStatus | "all">("all");
  const [monthFilter, setMonthFilter] = useState<string[]>([]);
  const [draftMonths, setDraftMonths] = useState<string[]>([]);
  const [expressOnly, setExpressOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortBy>("newest");
  const [sortOpen, setSortOpen] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const [now] = useState(() => Date.now());
  const [headerH, setHeaderH] = useState(0);
  const scrollY = useSharedValue(0);
  const sortY = useSharedValue(500);
  const statusY = useSharedValue(500);
  const timeY = useSharedValue(500);
  const searchFocus = useSharedValue(0);
  const [searchFocused, setSearchFocused] = useState(false);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const openSheet = (
    setOpen: (v: boolean) => void,
    y: SharedValue<number>,
  ) => {
    setOpen(true);
    y.value = 500;
    y.value = withTiming(0, {
      duration: 260,
      easing: Easing.out(Easing.cubic),
    });
  };

  const closeSheet = (
    setOpen: (v: boolean) => void,
    y: SharedValue<number>,
  ) => {
    y.value = withTiming(
      500,
      { duration: 220, easing: Easing.in(Easing.cubic) },
      finished => {
        if (finished) runOnJS(setOpen)(false);
      },
    );
  };

  const openSort = () => openSheet(setSortOpen, sortY);
  const closeSort = () => closeSheet(setSortOpen, sortY);
  const openStatus = () => openSheet(setStatusOpen, statusY);
  const closeStatus = () => closeSheet(setStatusOpen, statusY);
  const openTime = () => {
    setDraftMonths([...monthFilter]);
    openSheet(setTimeOpen, timeY);
  };
  const closeTime = () => closeSheet(setTimeOpen, timeY);

  useEffect(() => {
    let cancelled = false;
    listHistoryItems().then(list => {
      if (!cancelled) setItems(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const onScroll = useAnimatedScrollHandler(e => {
    scrollY.value = e.contentOffset.y;
  });

  // Row floats below the header and slides up behind it, linked to the
  // user's scroll offset — the list's clip edge never moves, so card
  // tops are only cut once the row is fully retracted. While the search
  // keyboard is open we freeze it: window resize nudges scrollY, which
  // would otherwise jitter the whole header area.
  const frozenY = useSharedValue(0);
  const filterShift = useAnimatedStyle(() => {
    const t = -Math.min(Math.max(scrollY.value, 0), FILTER_ROW_H);
    if (searchFocus.value === 1) {
      return { transform: [{ translateY: frozenY.value }] };
    }
    frozenY.value = t;
    return { transform: [{ translateY: t }] };
  });

  const timeScrim = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - timeY.value / 500),
  }));

  // Cancel slides in from the right of the search bar on keyboard open
  const cancelAnim = useAnimatedStyle(() => ({
    width: withTiming(searchFocus.value ? 74 : 0, { duration: 200 }),
    opacity: withTiming(searchFocus.value ? 1 : 0, { duration: 160 }),
    transform: [
      { translateX: withTiming(searchFocus.value ? 0 : 20, { duration: 200 }) },
    ],
  }));

  const cancelSearch = () => {
    setQuery("");
    inputRef.current?.blur();
  };

  useEffect(() => {
    setShared(searchFocus, searchFocused ? 1 : 0);
  }, [searchFocused, searchFocus]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = (items ?? []).filter(i => {
      if (q && !i.title.toLowerCase().includes(q)) return false;
      if (statusFilter !== "all" && i.status !== statusFilter) return false;
      if (expressOnly && !i.express) return false;
      if (monthFilter.length) {
        const ts = i.timestamp ?? 0;
        const inAny = monthFilter.some(k => {
          const [y, mo] = k.split("-").map(Number);
          return (
            ts >= new Date(y, mo - 1, 1).getTime() &&
            ts < new Date(y, mo, 1).getTime()
          );
        });
        if (!inAny) return false;
      }
      return true;
    });
    const sorted = [...list];
    if (sortBy === "oldest") {
      sorted.sort((a, b) => (a.timestamp ?? 0) - (b.timestamp ?? 0));
    } else if (sortBy === "price_desc") {
      sorted.sort((a, b) => (b.price ?? 0) - (a.price ?? 0));
    } else if (sortBy === "price_asc") {
      sorted.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    } else {
      sorted.sort((a, b) => (b.timestamp ?? 0) - (a.timestamp ?? 0));
    }
    return sorted;
  }, [items, query, statusFilter, monthFilter, expressOnly, sortBy]);

  const { sections, monthIndex } = useMemo(() => {
    const d = new Date(now);
    const sections: {
      year: string;
      months: { key: string; name: string; short: string }[];
    }[] = [];
    const monthIndex: Record<string, string> = {};
    for (let k = 0; k < 12; k++) {
      const m = new Date(d.getFullYear(), d.getMonth() - k, 1);
      const year = String(m.getFullYear());
      const key = `${year}-${String(m.getMonth() + 1).padStart(2, "0")}`;
      const entry = {
        key,
        name: monthName(m),
        short: `${monthName(m, "short")} ${year}`,
      };
      monthIndex[key] = entry.short;
      const last = sections[sections.length - 1];
      if (last?.year === year) last.months.push(entry);
      else sections.push({ year, months: [entry] });
    }
    return { sections, monthIndex };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, language]);

  const statusLabel =
    t(STATUS_OPTIONS.find(o => o.value === statusFilter)?.label ?? "hist.opt.all_statuses");
  const timeLabel =
    monthFilter.length === 0
      ? t("hist.time")
      : monthFilter.length === 1
        ? (monthIndex[monthFilter[0]] ?? t("hist.time"))
        : t("hist.months_count", { count: monthFilter.length });

  return (
    <View style={styles.page}>
      <View
        style={[styles.headerBlock, { paddingTop: insets.top + 2 }]}
        onLayout={e => setHeaderH(e.nativeEvent.layout.height)}
      >
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            accessibilityLabel={t("shared.back")}
            style={styles.backBtn}
          >
            <Ionicons name="chevron-back" size={26} color={C.blue} />
          </Pressable>
          <View style={{ flex: 1, alignItems: "center" }}>
            <Text style={styles.headerTitle}>{t("hist.title")}</Text>
          </View>
          <View style={{ width: 40 }} />
        </View>
        <View style={styles.searchRow}>
          <View style={styles.searchWrap}>
            <Ionicons name="search" size={18} color={C.faint} />
            <TextInput
              ref={inputRef}
              value={query}
              onChangeText={setQuery}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setSearchFocused(false)}
              placeholder={t("hist.search_placeholder")}
              returnKeyType="search"
              onSubmitEditing={() => inputRef.current?.blur()}
              placeholderTextColor={C.faint}
              style={styles.searchInput}
            />
            {query.length > 0 ? (
              <Pressable onPress={() => setQuery("")} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={C.faint} />
              </Pressable>
            ) : null}
          </View>
          <AnimatedView style={[styles.cancelWrap, cancelAnim]}>
            <Pressable
              onPress={cancelSearch}
              hitSlop={6}
              style={styles.cancelBtn}
            >
              <Text style={styles.cancelText} numberOfLines={1}>
                {t("shared.cancel")}
              </Text>
            </Pressable>
          </AnimatedView>
        </View>

      </View>

      <AnimatedView
        style={[
          styles.filterFloat,
          { top: headerH - FILTER_OVERLAP },
          filterShift,
        ]}
      >
        <View style={styles.filterRow}>
            <Pressable
              hitSlop={8}
              style={styles.filterIcon}
              onPress={openSort}
            >
              <Ionicons name="swap-vertical" size={20} color={C.text} />
            </Pressable>

            <Pressable
              style={[styles.expressChip, expressOnly && styles.expressChipOn]}
              onPress={() => setExpressOnly(v => !v)}
            >
              <MaterialCommunityIcons
                name="truck-fast"
                size={16}
                color={expressOnly ? C.blue : C.text}
              />
              <Text
                style={[
                  styles.expressText,
                  expressOnly && styles.expressTextOn,
                ]}
              >
                {t("hist.express")}
              </Text>
            </Pressable>

            <View style={{ flex: 1 }}>
              <Pressable
                style={styles.dropdown}
                onPress={openStatus}
              >
                <Text
                  style={[
                    styles.dropdownText,
                    statusFilter !== "all" && styles.dropdownTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {statusFilter === "all" ? t("hist.status") : statusLabel}
                </Text>
                <Ionicons name="chevron-down" size={14} color={C.muted} />
              </Pressable>
            </View>

            <View style={{ flex: 1 }}>
              <Pressable
                style={styles.dropdown}
                onPress={openTime}
              >
                <Text
                  style={[
                    styles.dropdownText,
                    monthFilter.length > 0 && styles.dropdownTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {timeLabel}
                </Text>
                <Ionicons name="chevron-down" size={14} color={C.muted} />
              </Pressable>
            </View>
          </View>
        </AnimatedView>

      {items === null ? (
        <View style={styles.grid}>
          {[0, 1, 2, 3, 4, 5].map(i => (
            <SkeletonBox key={i} style={styles.skeletonCard} />
          ))}
        </View>
      ) : (
        <AnimatedFlatList
          data={filtered}
          keyExtractor={(i: HistoryItem) => i.id}
          numColumns={2}
          columnWrapperStyle={{ gap: 5, paddingHorizontal: 4 }}
          contentContainerStyle={{
            gap: 5,
            paddingTop: FILTER_ROW_H + 8,
            paddingBottom: 110,
          }}
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
          renderItem={({ item }: { item: HistoryItem }) => (
            <HistoryCard item={item} />
          )}
          ListEmptyComponent={
            <Text style={styles.emptyText}>{t("hist.nothing_found")}</Text>
          }
        />
      )}

      <OptionSheet
        visible={sortOpen}
        title={t("hist.sort_by")}
        options={SORT_OPTIONS}
        current={sortBy}
        onPick={v => {
          setSortBy(v);
          closeSort();
        }}
        onClose={closeSort}
        y={sortY}
      />
      <OptionSheet
        visible={statusOpen}
        title={t("hist.status")}
        options={STATUS_OPTIONS}
        current={statusFilter}
        onPick={v => {
          setStatusFilter(v);
          closeStatus();
        }}
        onClose={closeStatus}
        y={statusY}
      />

      <Modal
        visible={timeOpen}
        transparent
        animationType="none"
        onRequestClose={closeTime}
      >
        <AnimatedView style={[styles.sortScrim, timeScrim]}>
          <Pressable style={{ flex: 1 }} onPress={closeTime} />
        </AnimatedView>
        <AnimatedView
          style={[
            styles.sortSheet,
            {
              paddingBottom: Math.max(insets.bottom, 10),
              transform: [{ translateY: timeY }],
            },
          ]}
        >
          <View style={styles.sortCard}>
            <View style={styles.periodHeader}>
              <Pressable
                onPress={closeTime}
                hitSlop={10}
                style={styles.periodSide}
              >
                <Ionicons name="close" size={22} color={C.text} />
              </Pressable>
              <Text style={styles.periodTitle}>{t("hist.select_period")}</Text>
              <Pressable
                onPress={() => setDraftMonths([])}
                hitSlop={10}
                style={[styles.periodSide, { alignItems: "flex-end" }]}
              >
                <Text style={styles.periodReset}>{t("hist.reset")}</Text>
              </Pressable>
            </View>
            <View style={styles.sortDivider} />
            <ScrollView style={styles.periodScroll}>
              {sections.map(sec => (
                <View key={sec.year}>
                  <Text style={styles.yearText}>{t("hist.year", { year: sec.year })}</Text>
                  {sec.months.map((m, i) => {
                    const on = draftMonths.includes(m.key);
                    return (
                      <View key={m.key}>
                        {i > 0 ? (
                          <View style={styles.sortDivider} />
                        ) : null}
                        <Pressable
                          style={styles.monthRow}
                          onPress={() =>
                            setDraftMonths(d =>
                              d.includes(m.key)
                                ? d.filter(k => k !== m.key)
                                : [...d, m.key],
                            )
                          }
                        >
                          <Text
                            style={[
                              styles.monthText,
                              on && styles.monthTextOn,
                            ]}
                          >
                            {m.name}
                          </Text>
                          <View
                            style={[
                              styles.checkbox,
                              on && styles.checkboxOn,
                            ]}
                          >
                            {on ? (
                              <Ionicons
                                name="checkmark"
                                size={14}
                                color="#FFFFFF"
                              />
                            ) : null}
                          </View>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              ))}
            </ScrollView>
          </View>
          <Pressable
            style={styles.applyBtn}
            onPress={() => {
              setMonthFilter(draftMonths);
              closeTime();
            }}
          >
            <Text style={styles.applyText}>{t("hist.apply")}</Text>
          </Pressable>
        </AnimatedView>
      </Modal>
      <StackTabBar />
        </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  headerBlock: {
    backgroundColor: C.card,
    paddingHorizontal: 12,
    paddingBottom: 6,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    zIndex: 2,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: C.text,
    textAlign: "center",
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 4,
    height: 44,
  },
  searchWrap: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: C.input,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  cancelWrap: {
    height: 44,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "flex-start",
  },
  // fixed width so the label never wraps while the wrapper animates open
  cancelBtn: {
    width: 74,
    height: 44,
    paddingLeft: 10,
    justifyContent: "center",
  },
  cancelText: { fontSize: 15, fontWeight: "600", color: C.blue },
  searchInput: { flex: 1, height: "100%", fontSize: 15, color: C.text, paddingVertical: 0, letterSpacing: -0.2 },
  filterFloat: {
    position: "absolute",
    left: 0,
    right: 0,
    backgroundColor: C.card,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    paddingHorizontal: 12,
    // white extends up behind the header's rounded corners so the two
    // blocks read as one continuous shape
    paddingTop: FILTER_OVERLAP,
    zIndex: 1,
  },
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 2,
    height: FILTER_ROW_H,
  },
  filterIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: C.input,
    alignItems: "center",
    justifyContent: "center",
  },
  expressChip: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    height: 36,
    paddingHorizontal: 8,
    borderRadius: 10,
    backgroundColor: C.input,
  },
  expressChipOn: {
    backgroundColor: C.blueBg,
    borderWidth: 1,
    borderColor: C.blue,
  },
  expressText: { fontSize: 13, fontWeight: "600", color: C.text },
  expressTextOn: { color: C.blue },
  dropdown: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
    height: 36,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: C.input,
  },
  dropdownText: {
    fontSize: 13,
    fontWeight: "600",
    color: C.text,
    flexShrink: 1,
  },
  dropdownTextActive: { color: C.blue },
  periodHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  periodSide: { width: 52, justifyContent: "center" },
  periodTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "700",
    color: C.text,
    textAlign: "center",
  },
  periodReset: { fontSize: 15, fontWeight: "600", color: C.blue },
  periodScroll: { maxHeight: 440 },
  yearText: {
    fontSize: 15,
    fontWeight: "700",
    color: C.text,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 4,
  },
  monthRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  monthText: { fontSize: 15, fontWeight: "500", color: C.text },
  monthTextOn: { color: C.blue, fontWeight: "700" },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: C.faint,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxOn: { backgroundColor: C.blue, borderColor: C.blue },
  applyBtn: {
    marginTop: 8,
    backgroundColor: C.blue,
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: "center",
  },
  applyText: { fontSize: 17, fontWeight: "700", color: "#FFFFFF" },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    padding: 8,
    paddingTop: FILTER_ROW_H + 8,
  },
  skeletonCard: { width: "48%", height: 240, borderRadius: 14, flexGrow: 1 },
  cardItem: { flex: 1 },
  cardImg: { width: "100%", aspectRatio: 0.75, borderRadius: 12, backgroundColor: "#F0F0F4" },
  cardBody: { paddingTop: 8, paddingHorizontal: 2 },
  price: { fontSize: 16, fontWeight: "600", color: C.text },
  name: { fontSize: 13, color: C.text, marginTop: 2, minHeight: 32 },
  status: { fontSize: 13, fontWeight: "600", marginTop: 6 },
  statusDate: { fontSize: 13, fontWeight: "600", marginTop: 1 },
  similarBtn: {
    marginTop: 10,
    height: 36,
    borderRadius: 10,
    backgroundColor: C.blueBg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  similarIcon: { width: 17, height: 17 },
  similarIconBack: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 12,
    height: 12,
    borderRadius: 3.5,
    borderWidth: 1.4,
    borderColor: C.blue,
    opacity: 0.55,
  },
  similarIconFront: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 3.5,
    borderWidth: 1.4,
    borderColor: C.blue,
    backgroundColor: C.blueBg,
    alignItems: "center",
    justifyContent: "center",
  },
  similarText: { fontSize: 14, fontWeight: "600", color: C.blue },
  emptyText: {
    textAlign: "center",
    color: C.muted,
    fontSize: 14,
    marginTop: 40,
  },
  sortScrim: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "rgba(0,0,0,0.18)",
  },
  sortSheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    padding: 10,
    paddingBottom: 0,
  },
  sortCard: {
    backgroundColor: C.card,
    borderRadius: 16,
    paddingVertical: 6,
  },
  sortTitle: {
    fontSize: 13,
    fontWeight: "600",
    color: C.muted,
    textAlign: "center",
    paddingVertical: 10,
  },
  sortOption: { paddingVertical: 14, alignItems: "center" },
  sortOptionText: { fontSize: 17, fontWeight: "600", color: C.blue },
  sortOptionActive: { fontWeight: "800" },
  sortDivider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: C.border,
    marginHorizontal: 14,
  },
  sortCancel: {
    marginTop: 8,
    backgroundColor: C.card,
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: "center",
  },
  sortCancelText: { fontSize: 17, fontWeight: "700", color: C.blue },
});
