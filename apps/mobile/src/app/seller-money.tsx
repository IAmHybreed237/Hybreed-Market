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
  getSellerMoney,
  type SellerMoney,
  type SellerMoneyHeld,
} from "../lib/data";

/**
 * The seller's money page. Two numbers that must never blend:
 *   available   — released earnings, theirs to withdraw today
 *   on the way  — buyer money still in escrow, order by order, each row
 *                 saying in plain language what releases it
 * The per-order list is the trust product: a faceless lump sum reads as
 * "the platform is eating my money"; named orders read as patience.
 */

const dateOf = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString(languageTag(), { day: "numeric", month: "short", year: "numeric" });
};

const STATE_COPY: Record<
  SellerMoneyHeld["state"],
  { label: string; color: string }
> = {
  waiting_on_you: {
    label: "sm.waiting_on_you_prepare_thi",
    color: "#DC2626",
  },
  waiting_for_buyer: {
    label: "sm.waiting_for_buyer_to_colle",
    color: "#B45309",
  },
  on_the_way: {
    label: "sm.on_the_way_to_the_buyer",
    color: "#2563EB",
  },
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

const WalletIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24">
    <Path
      d="M21 12V7H5a2 2 0 0 1 0-4h14v4M3 5v14a2 2 0 0 0 2 2h16v-5"
      stroke="#16A34A"
      strokeWidth={1.8}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M18 12a2 2 0 0 0 0 4h4v-4h-4z"
      stroke="#16A34A"
      strokeWidth={1.8}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

export default function SellerMoney() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [money, setMoney] = useState<SellerMoney | null>(null);

  useEffect(() => {
    let alive = true;
    getSellerMoney().then(m => {
      if (!alive) return;
      setLoading(false);
      setMoney(m);
    });
    return () => {
      alive = false;
    };
  }, []);

  const held = money?.held ?? [];
  const payouts = money?.payouts ?? [];

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
        <Pressable
          style={styles.backBtn}
          onPress={() =>
            router.canGoBack()
              ? router.back()
              : router.replace("/(tabs)/profile")
          }
          hitSlop={8}
          accessibilityLabel={t("sm.back")}
        >
          <BackIcon />
        </Pressable>
        <Text style={styles.headerTitle}>{t("sm.money")}</Text>
        <View style={styles.backBtn} />
      </View>

      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* two numbers that must never blend into one "balance" */}
        <View style={styles.hero}>
          <View style={styles.heroIcon}>
            <WalletIcon />
          </View>
          {loading ? (
            <ActivityIndicator color="#16A34A" />
          ) : (
            <>
              <Text style={styles.availableAmount}>
                {formatXaf(money?.available ?? 0)}
              </Text>
              <Text style={styles.availableLabel}>{t("sm.available_to_you")}</Text>
              <View style={styles.heroDivider} />
              <View style={styles.onTheWayRow}>
                <View style={styles.onTheWayDot} />
                <Text style={styles.onTheWayAmount}>
                  {formatXaf(money?.escrow_total ?? 0)}
                </Text>
                <Text style={styles.onTheWayLabel}>{t("sm.on_the_way_to_you")}</Text>
              </View>
            </>
          )}
          <Text style={styles.heroSub}>
            When a buyer pays, Hybreed holds the money until they collect
            their order — then it becomes available to you.
          </Text>
        </View>

        {/* escrow, order by order */}
        {!loading && held.length > 0 && (
          <Text style={styles.sectionTitle}>{t("sm.on_the_way_order_by_order")}</Text>
        )}
        {held.map(h => {
          const state = STATE_COPY[h.state] ?? STATE_COPY.on_the_way;
          return (
            <Pressable
              key={h.order_id}
              style={styles.card}
              onPress={() => router.push(`/order/${h.order_id}` as never)}
            >
              <View style={styles.rowTop}>
                <Text style={styles.cardTitle}>
                  Order #{h.display_id ?? "—"}
                </Text>
                <Text style={styles.amount}>{formatXaf(h.amount)}</Text>
              </View>
              <Text style={styles.cardSub}>From {dateOf(h.created_at)}</Text>
              <Text style={[styles.stateLabel, { color: state.color }]}>
                {state.label}
              </Text>
            </Pressable>
          );
        })}

        {!loading && held.length === 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t("sm.nothing_on_the_way")}</Text>
            <Text style={styles.cardSub}>
              When a buyer pays for one of your products, the amount appears
              here until they collect it.
            </Text>
          </View>
        )}

        {/* payout history */}
        {payouts.length > 0 && (
          <>
            <Text style={styles.sectionTitle}>{t("sm.already_paid_to_you")}</Text>
            {payouts.map(p => (
              <View key={p.id} style={styles.card}>
                <View style={styles.rowTop}>
                  <Text style={styles.cardTitle}>{t("sm.payout")}</Text>
                  <Text style={styles.amount}>{formatXaf(p.amount)}</Text>
                </View>
                <Text style={styles.cardSub}>{dateOf(p.created_at)}</Text>
              </View>
            ))}
          </>
        )}

        {/* how withdrawal works — no self-serve payouts yet, so say it */}
        {!loading && (money?.available ?? 0) > 0 && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>{t("sm.how_you_receive_it")}</Text>
            <Text style={styles.cardSub}>
              Hybreed pays sellers by mobile money. When your available money
              is ready, we contact you on WhatsApp to send it.
            </Text>
          </View>
        )}
      </ScrollView>

      <StackTabBar active="profile" />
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
    backgroundColor: "#F0FDF4",
    alignItems: "center",
    justifyContent: "center",
  },
  availableAmount: { fontSize: 30, fontWeight: "700", color: "#16A34A" },
  availableLabel: { fontSize: 13, fontWeight: "600", color: "#1F1F23" },
  heroDivider: {
    height: 1,
    alignSelf: "stretch",
    backgroundColor: "#F0F0F3",
    marginVertical: 6,
  },
  onTheWayRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  onTheWayDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#F59E0B",
  },
  onTheWayAmount: { fontSize: 17, fontWeight: "700", color: "#B45309" },
  onTheWayLabel: { fontSize: 13, color: "#8A8A96" },
  heroSub: {
    fontSize: 13,
    lineHeight: 18,
    color: "#8A8A96",
    textAlign: "center",
    marginTop: 6,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#8A8A96",
    marginTop: 12,
    marginBottom: 2,
    marginLeft: 4,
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
  stateLabel: { fontSize: 12, fontWeight: "600", marginTop: 2 },
});
