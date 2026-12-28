import AsyncStorage from "@react-native-async-storage/async-storage";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { SkeletonBox } from "../components/Skeleton";
import { StackTabBar } from "../components/WebTabBar";
import { gt, languageTag, useT, type TranslationKey } from "../lib/i18n";
import {
  formatXaf,
  getWalletStatement,
  type WalletEntry,
} from "../lib/data";

const HIDE_AMOUNTS_KEY = "hybreed_hide_amounts";

const TYPE_META: Record<
  WalletEntry["type"],
  { label: TranslationKey; icon: string; color: string; bg: string }
> = {
  topup: {
    label: "txn.topup",
    icon: "plus-circle-outline",
    color: "#059669",
    bg: "#ECFDF5",
  },
  purchase: {
    label: "txn.purchase",
    icon: "shopping-outline",
    color: "#2563EB",
    bg: "#EFF6FF",
  },
  refund: {
    label: "txn.refund",
    icon: "undo-variant",
    color: "#059669",
    bg: "#ECFDF5",
  },
  points_earn: {
    label: "txn.points_earn",
    icon: "star-outline",
    color: "#D97706",
    bg: "#FFFBEB",
  },
  points_redeem: {
    label: "txn.points_redeem",
    icon: "star-outline",
    color: "#7C3AED",
    bg: "#F3E8FF",
  },
  transfer: {
    label: "txn.transfer",
    icon: "swap-horizontal",
    color: "#2563EB",
    bg: "#EFF6FF",
  },
  adjustment: {
    label: "txn.adjustment",
    icon: "tune",
    color: "#6B7280",
    bg: "#F3F4F6",
  },
};

const dayKey = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
};

const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const now = new Date();
  const today = dayKey(now.toISOString());
  const yesterday = dayKey(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toISOString(),
  );
  if (dayKey(iso) === today) return gt("txn.today");
  if (dayKey(iso) === yesterday) return gt("txn.yesterday");
  // "28 DEC, Monday" — localized month + weekday names
  const month = new Intl.DateTimeFormat(languageTag(), { month: "short" })
    .format(d)
    .replace(/\.$/, "")
    .toUpperCase();
  const weekday = new Intl.DateTimeFormat(languageTag(), { weekday: "long" }).format(d);
  const day = weekday.charAt(0).toUpperCase() + weekday.slice(1);
  return `${d.getDate()} ${month}, ${day}`;
};

const timeLabel = (iso: string) => {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const titleFor = (e: WalletEntry) =>
  e.description?.trim() || (TYPE_META[e.type] ? gt(TYPE_META[e.type].label) : null) || gt("txn.fallback");

const Row = ({ entry, hidden }: { entry: WalletEntry; hidden: boolean }) => {
  const meta = TYPE_META[entry.type] ?? TYPE_META.adjustment;
  const credit = entry.amount > 0;
  const inactive = entry.status === "failed" || entry.status === "cancelled";
  return (
    <View style={styles.row}>
      <View style={[styles.iconWrap, { backgroundColor: meta.bg }]}>
        <MaterialCommunityIcons
          name={meta.icon as never}
          size={20}
          color={meta.color}
        />
      </View>
      <View style={styles.rowBody}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {titleFor(entry)}
        </Text>
        <Text style={styles.rowSub}>
          {timeLabel(entry.created_at)}
          {entry.status !== "completed"
            ? ` · ${entry.status.charAt(0).toUpperCase()}${entry.status.slice(1)}`
            : ""}
        </Text>
      </View>
      <Text
        style={[
          styles.rowAmount,
          inactive && { color: "#9CA3AF" },
          !inactive && credit && { color: "#059669" },
        ]}
      >
        {hidden
          ? "•••"
          : `${credit ? "+" : "−"}${formatXaf(Math.abs(entry.amount))}`}
      </Text>
    </View>
  );
};

export default function TransactionsScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [entries, setEntries] = useState<WalletEntry[] | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [hideAmounts, setHideAmounts] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(HIDE_AMOUNTS_KEY).then(v => {
      if (v === "1") setHideAmounts(true);
    });
  }, []);

  const toggleHide = () => {
    setHideAmounts(h => {
      AsyncStorage.setItem(HIDE_AMOUNTS_KEY, h ? "0" : "1");
      return !h;
    });
  };

  const load = useCallback(async () => {
    const w = await getWalletStatement();
    if (!w) {
      setEntries([]);
      setSignedOut(true);
      return;
    }
    setSignedOut(false);
    setEntries(w.entries ?? []);
  }, []);

  useEffect(() => {
    getWalletStatement().then(w => {
      if (!w) {
        setEntries([]);
        setSignedOut(true);
        return;
      }
      setSignedOut(false);
      setEntries(w.entries ?? []);
    });
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    load().finally(() => setRefreshing(false));
  }, [load]);

  const sections = useMemo(() => {
    // points earn/redeem are a loyalty ledger, not money — they'd show
    // "+500 XAF" for 500 points. Keep this page to real XAF movement.
    const list = (entries ?? []).filter(
      e => e.type !== "points_earn" && e.type !== "points_redeem",
    );
    const byDay = new Map<string, WalletEntry[]>();
    for (const e of list) {
      const k = dayKey(e.created_at);
      const arr = byDay.get(k) ?? [];
      arr.push(e);
      byDay.set(k, arr);
    }
    return [...byDay.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([k, data]) => ({
        title: dayLabel(data[0].created_at),
        data: data.sort(
          (x, y) => +new Date(y.created_at) - +new Date(x.created_at),
        ),
      }));
  }, [entries]);

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: insets.top, height: insets.top + 56 }]}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/wallet"))}
          style={styles.headerBtn}
          accessibilityLabel={t("shared.back")}
        >
          <MaterialCommunityIcons name="chevron-left" size={30} color="#111" />
        </Pressable>
        <Text style={styles.headerTitle}>{t("txn.title")}</Text>
        <Pressable
          onPress={toggleHide}
          style={styles.headerBtn}
          accessibilityLabel={hideAmounts ? t("txn.show_amounts") : t("txn.hide_amounts")}
        >
          <MaterialCommunityIcons
            name={hideAmounts ? "eye-off-outline" : "eye-outline"}
            size={26}
            color="#111"
          />
        </Pressable>
      </View>

      {/* one full-width sheet holds everything below the header; its top
          corners are rounded and it stretches down into the footer bar */}
      <View style={styles.sheet}>
      {entries === null ? (
        <View style={[styles.body, { flex: 1, overflow: "hidden" }]}>
          {[0, 1, 2].map(d => (
            <View key={d}>
              <SkeletonBox style={{ height: 14, width: 90, marginBottom: 12 }} />
              {[0, 1, 2].map(i => (
                <View key={i} style={styles.skelRow}>
                  <SkeletonBox style={styles.skelIcon} />
                  <View style={{ flex: 1, gap: 8 }}>
                    <SkeletonBox style={{ height: 13, width: "55%" }} />
                    <SkeletonBox style={{ height: 11, width: "30%" }} />
                  </View>
                  <SkeletonBox style={{ height: 14, width: 70 }} />
                </View>
              ))}
            </View>
          ))}
        </View>
      ) : signedOut ? (
        <View style={styles.emptyWrap}>
          <MaterialCommunityIcons
            name="wallet-outline"
            size={44}
            color="#C7C7CC"
          />
          <Text style={styles.emptyTitle}>{t("txn.signin_title")}</Text>
          <Text style={styles.emptySub}>
            {t("txn.signin_sub")}
          </Text>
          <Pressable
            style={styles.signInBtn}
            onPress={() => router.push("/account" as never)}
          >
            <Text style={styles.signInBtnText}>{t("fav.signin_cta")}</Text>
          </Pressable>
        </View>
      ) : sections.length === 0 ? (
        <View style={styles.emptyWrap}>
          <MaterialCommunityIcons
            name="swap-horizontal"
            size={44}
            color="#C7C7CC"
          />
          <Text style={styles.emptyTitle}>{t("txn.empty_title")}</Text>
          <Text style={styles.emptySub}>
            {t("txn.empty_sub")}
          </Text>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={e => e.id}
          renderItem={({ item }) => <Row entry={item} hidden={hideAmounts} />}
          renderSectionHeader={({ section }) => (
            <View style={styles.dateHeader}>
              <Text style={styles.dateText}>{section.title}</Text>
            </View>
          )}
          stickySectionHeadersEnabled={false}
          style={{ flex: 1 }}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      )}
      </View>
      <StackTabBar active="wallet" />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F5F5F7" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingHorizontal: 8,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  headerBtn: {
    width: 38,
    height: 38,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
    color: "#111",
  },
  sheet: {
    flex: 1,
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    marginTop: 8,
    overflow: "hidden",
  },
  body: { paddingHorizontal: 16, paddingBottom: 40 },
  listContent: { paddingBottom: 32 },
  dateHeader: {
    marginTop: 18,
    marginBottom: 6,
    paddingHorizontal: 16,
  },
  dateText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#6B7280",
    letterSpacing: 0.3,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 16,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#EFEFF2",
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: "600", color: "#111" },
  rowSub: { fontSize: 12, color: "#8E8E93", marginTop: 2 },
  rowAmount: { fontSize: 14, fontWeight: "700", color: "#111" },
  skelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  skelIcon: { width: 40, height: 40, borderRadius: 20 },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#111",
    marginTop: 8,
  },
  emptySub: {
    fontSize: 13,
    color: "#8E8E93",
    textAlign: "center",
  },
  signInBtn: {
    marginTop: 14,
    backgroundColor: "#2563EB",
    paddingHorizontal: 26,
    paddingVertical: 11,
    borderRadius: 20,
  },
  signInBtnText: { color: "#fff", fontSize: 14, fontWeight: "700" },
});
