import { languageTag, useT } from "../lib/i18n";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { StackTabBar } from "../components/WebTabBar";
import {
  formatXaf,
  getEscrow,
  type EscrowGroup,
} from "../lib/data";

/**
 * What's currently held in escrow — money paid for orders that haven't
 * been collected yet. Display-level figure derived from order status;
 * it releases to the seller on pickup (or back to you on cancel).
 */

const dateOf = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString(languageTag(), { day: "numeric", month: "short", year: "numeric" });
};

const BackIcon = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24">
    <Path
      d="M15 5l-7 7 7 7"
      stroke="#1F1F23"
      strokeWidth={2}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const ShieldIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24">
    <Path
      d="M12 3l7 3v5c0 4.4-3 8.4-7 10-4-1.6-7-5.6-7-10V6l7-3z"
      stroke="#3B82F6"
      strokeWidth={1.8}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M9 12l2 2 4-4"
      stroke="#3B82F6"
      strokeWidth={1.8}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default function EscrowScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [groups, setGroups] = useState<EscrowGroup[]>([]);

  useEffect(() => {
    let alive = true;
    getEscrow().then(e => {
      if (!alive) return;
      setLoading(false);
      if (!e) return;
      setTotal(e.total);
      setGroups(e.groups);
    });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
        <Pressable
          style={styles.backBtn}
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace("/(tabs)/wallet")
          }
          hitSlop={8}
          accessibilityLabel={t("es.back")}
        >
          <BackIcon />
        </Pressable>
        <Text style={styles.headerTitle}>{t("es.in_escrow")}</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <ShieldIcon />
          </View>
          {loading ? (
            <ActivityIndicator color="#3B82F6" />
          ) : (
            <Text style={styles.heroAmount}>{formatXaf(total)}</Text>
          )}
          <Text style={styles.heroSub}>
            Money you've paid that Hybreed is holding until your orders are
            collected — then it goes to the seller. Cancel an order and it
            comes straight back to your wallet.
          </Text>
        </View>

        {!loading && groups.length === 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t("es.nothing_held_right_now")}</Text>
            <Text style={styles.cardSub}>
              When you pay for an order, the amount shows up here until you
              pick it up.
            </Text>
          </View>
        )}

        {groups.map(g => (
          <Pressable
            key={g.id}
            style={styles.card}
            onPress={() =>
              g.first_order_id && router.push(`/order/${g.first_order_id}`)
            }
          >
            <View style={styles.rowTop}>
              <Text style={styles.cardTitle}>
                Order #{g.display_id ?? "—"}
              </Text>
              <Text style={styles.amount}>{formatXaf(g.amount)}</Text>
            </View>
            <Text style={styles.cardSub}>
              From {dateOf(g.created_at)}
              {g.order_count > 1
                ? ` · ${t("es.shipments", { count: g.order_count })}`
                : ""}
            </Text>
            <Text style={styles.release}>{t("es.releases_when_you_collect_")}</Text>
          </Pressable>
        ))}
      </ScrollView>

      <StackTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F7F7F7" },
  fill: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    paddingBottom: 10,
    gap: 4,
    backgroundColor: "#FFFFFF",
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "600",
    color: "#1F1F23",
  },
  content: { padding: 16, gap: 5, paddingBottom: 110 },
  hero: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 20,
    alignItems: "center",
    gap: 8,
  },
  heroIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },
  heroAmount: { fontSize: 28, fontWeight: "600", color: "#1F1F23" },
  heroSub: {
    fontSize: 13,
    lineHeight: 18,
    color: "#8A8A96",
    textAlign: "center",
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 16,
    gap: 4,
  },
  rowTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  cardTitle: { fontSize: 15, fontWeight: "600", color: "#1F1F23" },
  amount: { fontSize: 15, fontWeight: "600", color: "#1F1F23" },
  cardSub: { fontSize: 13, color: "#8A8A96" },
  release: { fontSize: 12, color: "#3B82F6", marginTop: 2 },
});
