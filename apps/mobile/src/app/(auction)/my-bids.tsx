import { gt, useT, type TranslationKey } from "../../lib/i18n";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { SkeletonBox } from "../../components/Skeleton";
import { WhatsAppGate } from "../../components/WhatsAppGate";
import { getAuthToken } from "../../lib/api";
import {
  formatXaf,
  listMyBids,
  num,
  mediaAsset,
  type MyBid,
  type MyBidState,
} from "../../lib/data";
import { StackTabBar } from "../../components/WebTabBar";
import { theme } from "../../theme";

const STATE_META: Record<
  MyBidState,
  { label: TranslationKey; color: string; bg: string }
> = {
  winning: { label: "auc.state_winning" as const, color: "#16a34a", bg: "rgba(34,197,94,0.12)" },
  outbid: { label: "auc.state_outbid" as const, color: "#ef4444", bg: "rgba(239,68,68,0.10)" },
  won: { label: "auc.state_won" as const, color: "#2563EB", bg: "#EFF6FF" },
  lost: { label: "auc.state_lost" as const, color: "#6B7280", bg: "#F2F2F7" },
  cancelled: { label: "auc.state_cancelled" as const, color: "#6B7280", bg: "#F2F2F7" },
};

const FILTERS: { key: "all" | MyBidState; label: TranslationKey }[] = [
  { key: "all", label: "shared.all" as const },
  { key: "winning", label: "auc.state_winning" as const },
  { key: "outbid", label: "auc.state_outbid" as const },
  { key: "won", label: "auc.state_won" as const },
  { key: "lost", label: "auc.state_lost" as const },
];

const pad2 = (n: number) => String(n).padStart(2, "0");

const timeLeft = (endAt: string | undefined, now: number) => {
  if (!endAt) return "";
  const ms = new Date(endAt).getTime() - now;
  if (ms <= 0) return gt("auc.time_ended");
  const totalMin = Math.floor(ms / 60000);
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return gt("auc.time_dh", { d, h });
  if (h > 0) return gt("auc.time_hm", { h: pad2(h), m: pad2(m) });
  return gt("auc.time_m", { m });
};

const BidCard = ({ item, now }: { item: MyBid; now: number }) => {
  const t = useT();
  const a = item.auction;
  const meta = STATE_META[item.state];
  const img = a.product?.thumbnail ?? a.product?.images?.[0]?.url ?? null;
  const current = num(a.current_price) || num(a.starting_price);
  const live = a.status === "live" || a.status === "scheduled";

  return (
    <Pressable
      style={styles.card}
      onPress={() => router.push(`/auction/${a.id}`)}
    >
      <View style={styles.thumbWrap}>
        {img ? (
          <Image
            source={{ uri: mediaAsset(img, "card") }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
          />
        ) : (
          <View style={styles.thumbEmpty}>
            <MaterialCommunityIcons
              name="image-outline"
              size={24}
              color="#B4B4BE"
            />
          </View>
        )}
      </View>
      <View style={styles.cardBody}>
        <Text style={styles.cardTitle} numberOfLines={2}>
          {a.product?.title ?? a.title}
        </Text>
        <View style={styles.priceRow}>
          <View>
            <Text style={styles.label}>{t("auc.your_bid")}</Text>
            <Text style={styles.value}>{formatXaf(item.my_bid.amount)}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={styles.label}>{t("auc.current")}</Text>
            <Text style={styles.value}>{current ? formatXaf(current) : "—"}</Text>
          </View>
        </View>
        <View style={styles.footerRow}>
          <View style={[styles.pill, { backgroundColor: meta.bg }]}>
            <Text style={[styles.pillText, { color: meta.color }]}>
              {t(meta.label)}
            </Text>
          </View>
          <Text style={styles.time}>
            {live ? timeLeft(a.end_at, now) : ""}
          </Text>
        </View>
      </View>
    </Pressable>
  );
};

export default function MyBidsScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [bids, setBids] = useState<MyBid[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState<"all" | MyBidState>("all");
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const apply = useCallback((list: MyBid[] | null) => {
    setFailed(list === null);
    setBids(list ?? []);
  }, []);

  const [gateOpen, setGateOpen] = useState(false);

  useEffect(() => {
    (async () => {
      if (await getAuthToken()) listMyBids().then(apply);
      else {
        apply([]);
        setGateOpen(true);
      }
    })();
  }, [apply]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(t);
  }, []);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    listMyBids()
      .then(apply)
      .finally(() => setRefreshing(false));
  }, [apply]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const b of bids ?? []) c[b.state] = (c[b.state] ?? 0) + 1;
    return c;
  }, [bids]);

  const visible = useMemo(
    () => (bids ?? []).filter(b => filter === "all" || b.state === filter),
    [bids, filter],
  );


  return (
    <View style={styles.page}>
      <StatusBar style="dark" />

      <View style={[styles.header, { paddingTop: insets.top, height: insets.top + 56 }]}>
        <Pressable
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/auctions")
          }
          style={styles.headerBtn}
          accessibilityLabel={t("shared.back")}
        >
          <MaterialCommunityIcons
            name="chevron-left"
            size={30}
            color={theme.colors.text}
          />
        </Pressable>
        <Text style={styles.headerTitle}>My Bids</Text>
        <View style={styles.headerBtn} />
      </View>

      <View style={styles.filterWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {FILTERS.map(f => {
            const on = filter === f.key;
            const n =
              f.key === "all" ? (bids?.length ?? 0) : (counts[f.key] ?? 0);
            return (
              <Pressable
                key={f.key}
                onPress={() => setFilter(f.key)}
                style={[styles.chip, on && styles.chipOn]}
              >
                <Text style={[styles.chipText, on && styles.chipTextOn]}>
                  {t(f.label)}
                  {n > 0 ? ` ${n}` : ""}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {bids === null ? (
        <View style={styles.list}>
          {[0, 1, 2].map(i => (
            <View key={i} style={styles.card}>
              <SkeletonBox style={styles.thumbWrap} />
              <View style={{ flex: 1, gap: 10 }}>
                <SkeletonBox style={{ height: 14, width: "70%" }} />
                <SkeletonBox style={{ height: 12, width: "50%" }} />
                <SkeletonBox style={{ height: 22, width: 80, borderRadius: 999 }} />
              </View>
            </View>
          ))}
        </View>
      ) : failed ? (
        <View style={styles.emptyWrap}>
          <MaterialCommunityIcons
            name="account-circle-outline"
            size={44}
            color="#C7C7CC"
          />
          <Text style={styles.emptyTitle}>Sign in to see your bids</Text>
          <Text style={styles.emptySub}>
            Track auctions you&rsquo;re winning, outbid on or have won
          </Text>
          <Pressable
            style={styles.cta}
            onPress={() => router.push("/account" as never)}
          >
            <Text style={styles.ctaText}>Sign in</Text>
          </Pressable>
        </View>
      ) : visible.length === 0 ? (
        <View style={styles.emptyWrap}>
          <MaterialCommunityIcons
            name="hand-coin-outline"
            size={44}
            color="#C7C7CC"
          />
          <Text style={styles.emptyTitle}>
            {bids.length === 0 ? t("auc.bids_empty_none") : t("auc.bids_empty_filter")}
          </Text>
          <Text style={styles.emptySub}>
            {bids.length === 0
              ? t("auc.bids_sub_none")
              : t("auc.bids_sub_filter")}
          </Text>
          {bids.length === 0 && (
            <Pressable
              style={styles.cta}
              onPress={() => router.navigate("/auctions" as never)}
            >
              <Text style={styles.ctaText}>Browse auctions</Text>
            </Pressable>
          )}
        </View>
      ) : (
        <FlatList
          data={visible}
          keyExtractor={b => b.auction.id}
          renderItem={({ item }) => <BidCard item={item} now={now} />}
          style={{ flex: 1 }}
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
        />
      )}
      <WhatsAppGate
        visible={gateOpen}
        reason={t("auc.bids_gate_reason")}
        onClose={() => setGateOpen(false)}
        onDone={() => {
          setGateOpen(false);
          listMyBids().then(apply);
        }}
      />
      <StackTabBar />
        </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.colors.backgroundSecondary },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    backgroundColor: theme.colors.background,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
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
    fontSize: 17,
    fontWeight: "700",
    color: theme.colors.text,
  },
  filterWrap: { marginTop: 12 },
  filterRow: { gap: 8, paddingHorizontal: 16 },
  chip: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E5EA",
    alignItems: "center",
    justifyContent: "center",
  },
  chipOn: { backgroundColor: theme.colors.text, borderColor: theme.colors.text },
  chipText: { fontSize: 13, fontWeight: "600", color: theme.colors.textSecondary },
  chipTextOn: { color: "#fff" },
  list: { padding: 16, gap: 10, paddingBottom: 110 },
  card: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: "#fff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E5E5EA",
    padding: 10,
  },
  thumbWrap: {
    width: 88,
    height: 88,
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "#F0F0F3",
  },
  thumbEmpty: { flex: 1, alignItems: "center", justifyContent: "center" },
  cardBody: { flex: 1, justifyContent: "space-between" },
  cardTitle: { fontSize: 14, fontWeight: "600", color: theme.colors.text },
  priceRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },
  label: { fontSize: 11, color: "#8A8A96" },
  value: { fontSize: 14, fontWeight: "700", color: theme.colors.text },
  footerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 6,
  },
  pill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999 },
  pillText: { fontSize: 12, fontWeight: "600" },
  time: { fontSize: 12, color: "#8A8A96" },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 40,
  },
  emptyTitle: { fontSize: 16, fontWeight: "700", color: "#111", marginTop: 8 },
  emptySub: { fontSize: 13, color: "#8A8A96", textAlign: "center" },
  cta: {
    marginTop: 14,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 26,
    paddingVertical: 11,
    borderRadius: 20,
  },
  ctaText: { color: "#fff", fontSize: 14, fontWeight: "700" },
});
