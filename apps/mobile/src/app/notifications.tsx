import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Polyline, Rect } from "react-native-svg";
import {
  getNotifications,
  markNotificationsRead,
  type AppNotification,
} from "../lib/data";
import { StackTabBar } from "../components/WebTabBar";
import { gt, useT } from "../lib/i18n";

const BLUE = "#2563EB";
const TEXT = "#1F1F23";
const MUTED = "#8A8A96";
const PAGE_BG = "#F5F5F7";

const BackIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="15 18 9 12 15 6"
      stroke={MUTED}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const PackageIcon = ({ color = BLUE }: { color?: string }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Path
      d="M21 8.5v7a2 2 0 0 1-1 1.73l-7 4a2 2 0 0 1-2 0l-7-4A2 2 0 0 1 3 15.5v-7a2 2 0 0 1 1-1.73l7-4a2 2 0 0 1 2 0l7 4a2 2 0 0 1 1 1.73z"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M3.3 7.5 12 12l8.7-4.5M12 12v9.5"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const TruckIcon = ({ color = BLUE }: { color?: string }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Path
      d="M1 4h13v12H1zM14 8h4l3 3v5h-7"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M5.5 18a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0M15.5 18a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0 -3 0"
      stroke={color}
      strokeWidth={1.8}
    />
  </Svg>
);

const WalletIcon = ({ color = BLUE }: { color?: string }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Rect
      x={2}
      y={6}
      width={20}
      height={14}
      rx={3}
      stroke={color}
      strokeWidth={1.8}
    />
    <Path
      d="M2 10h20M16 15h2"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
    />
  </Svg>
);

const StarIcon = ({ color = BLUE }: { color?: string }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24">
    <Path
      fill={color}
      d="M12 2.6l2.9 5.9 6.5.95-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.05 1.1-6.5-4.7-4.6 6.5-.95z"
    />
  </Svg>
);

const BellGlyph = ({ color = MUTED }: { color?: string }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Path
      d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M13.7 21a2 2 0 0 1-3.4 0"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const typeIcon = (type: string) => {
  switch (type) {
    case "shipping":
    case "delivery":
      return <TruckIcon />;
    case "wallet":
      return <WalletIcon />;
    case "review":
      return <StarIcon />;
    case "order":
      return <PackageIcon />;
    default:
      return <BellGlyph color={BLUE} />;
  }
};

const timeAgo = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return gt("orders.time_just_now");
  if (m < 60) return gt("orders.time_m", { count: m });
  const h = Math.floor(m / 60);
  if (h < 24) return gt("orders.time_h", { count: h });
  const d = Math.floor(h / 24);
  if (d < 7) return gt("orders.time_d", { count: d });
  const dt = new Date(iso);
  return `${dt.getDate()} ${[
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ][dt.getMonth()]}`;
};

const openLink = (n: AppNotification) => {
  if (!n.link) return;
  if (n.link.includes("/orders")) router.push("/(tabs)/profile");
  else if (n.link.includes("/wallet")) router.push("/(tabs)/wallet");
};

export default function NotificationsScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<AppNotification[]>([]);
  const [unread, setUnread] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      getNotifications().then((res) => {
        if (!alive) return;
        setItems(res.notifications);
        setUnread(res.unread_count);
      });
      return () => {
        alive = false;
      };
    }, [])
  );

  const markAll = async () => {
    setItems((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnread(0);
    await markNotificationsRead();
  };

  const open = async (n: AppNotification) => {
    if (!n.read) {
      setItems((prev) =>
        prev.map((x) => (x.id === n.id ? { ...x, read: true } : x))
      );
      setUnread((u) => Math.max(0, u - 1));
      markNotificationsRead([n.id]);
    }
    openLink(n);
  };

  return (
    <View style={styles.root}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerRow}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
            hitSlop={8}
            style={styles.headerBtn}
          >
            <BackIcon />
          </Pressable>
          <Text style={styles.headerTitle}>
            {t("notif.title")}{" "}
            {unread > 0 && <Text style={styles.headerCount}>{unread}</Text>}
          </Text>
          {unread > 0 ? (
            <Pressable onPress={markAll} hitSlop={8} style={styles.headerBtn}>
              <Text style={styles.markAll}>{t("notif.mark_all")}</Text>
            </Pressable>
          ) : (
            <View style={styles.headerBtn} />
          )}
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {items.length === 0 ? (
          <View style={styles.emptyCard}>
            <BellGlyph />
            <Text style={styles.emptyTitle}>{t("notif.empty_title")}</Text>
            <Text style={styles.emptySub}>
              {t("notif.empty_sub")}
            </Text>
          </View>
        ) : (
          items.map((n) => (
            <Pressable
              key={n.id}
              onPress={() => open(n)}
              style={[styles.card, !n.read && styles.cardUnread]}
            >
              <View style={styles.iconWrap}>{typeIcon(n.type)}</View>
              <View style={styles.cardBody}>
                <View style={styles.cardTitleRow}>
                  <Text
                    style={[styles.cardTitle, !n.read && styles.cardTitleBold]}
                    numberOfLines={1}
                  >
                    {n.title}
                  </Text>
                  {!n.read && <View style={styles.unreadDot} />}
                </View>
                <Text style={styles.cardText} numberOfLines={3}>
                  {n.body}
                </Text>
                <Text style={styles.cardTime}>{timeAgo(n.created_at)}</Text>
              </View>
            </Pressable>
          ))
        )}
      </ScrollView>
      <StackTabBar />
        </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: PAGE_BG },
  header: { backgroundColor: "#fff" },
  headerRow: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
  },
  headerBtn: {
    minWidth: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: "600",
    color: TEXT,
  },
  headerCount: { color: MUTED, fontWeight: "500" },
  markAll: { fontSize: 14, fontWeight: "600", color: BLUE },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, paddingTop: 12, gap: 8, paddingBottom: 110 },
  card: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 14,
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  cardUnread: { backgroundColor: "#F4F8FF" },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#EAF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  cardBody: { flex: 1, minWidth: 0 },
  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  cardTitle: { fontSize: 16, fontWeight: "500", color: TEXT, flexShrink: 1 },
  cardTitleBold: { fontWeight: "700" },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: BLUE,
  },
  cardText: { fontSize: 14, lineHeight: 20, color: MUTED, marginTop: 3 },
  cardTime: { fontSize: 12, color: MUTED, marginTop: 6 },
  emptyCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    paddingVertical: 48,
    paddingHorizontal: 24,
    alignItems: "center",
    gap: 10,
  },
  emptyTitle: { fontSize: 17, fontWeight: "600", color: TEXT },
  emptySub: {
    fontSize: 15,
    color: MUTED,
    textAlign: "center",
    lineHeight: 21,
  },
});
