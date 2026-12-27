import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  Linking,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { openPickupDrawer } from "../../components/PickupDrawer";
import { gt, languageTag, useT } from "../../lib/i18n";
import { StackTabBar } from "../../components/WebTabBar";
import { ApiError, apiFetch } from "../../lib/api";
import { useCart } from "../../lib/cart";
import {
  escrowEligible,
  formatXaf,
  listOffers,
  listOrderGroups,
  mediaAsset,
} from "../../lib/data";

/**
 * The receiving hub — every active order, grouped under its checkout's
 * order number (the order group, Ozon-style). Sections are sorted by how
 * far along they are; tapping a card on the home row opens this page
 * already scrolled to that order's section.
 */

const AnimatedView = Animated.View as any;

const SUPPORT_WA = "https://wa.me/237654146237";
const PICKUP_HOURS = "08:00 – 21:00";

const TERMINAL = new Set([
  "delivered",
  "returned",
  "partially_returned",
  "canceled",
]);
const READY = new Set([
  "fulfilled",
  "shipped",
  "partially_shipped",
  "out_for_delivery",
  "partially_delivered",
]);

const orderDateOf = (iso?: string | null) => {
  const d = new Date(iso ?? Date.now());
  return new Intl.DateTimeFormat(languageTag(), {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(d);
};

const deadlineOf = (iso?: string | null) => {
  const d = new Date(iso ?? Date.now());
  d.setDate(d.getDate() + 7);
  return new Intl.DateTimeFormat(languageTag(), {
    day: "numeric",
    month: "short",
  }).format(d);
};

const placeOf = (o: any) => {
  const a = o?.shipping_address ?? {};
  const bits = [a.city, a.address_1 ?? a.province]
    .map((s: any) => String(s ?? "").trim())
    .filter(Boolean);
  return bits.length ? bits.join(" · ") : gt("order.pickup_point_fallback");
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

const RepeatIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24">
    <Path
      d="M17 2l4 4-4 4M7 22l-4-4 4-4M21 6H8a5 5 0 0 0-5 5M3 18h13a5 5 0 0 0 5-5"
      stroke="#1F1F23"
      strokeWidth={1.8}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const QuestionsIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24">
    <Path
      d="M21 12a8 8 0 0 1-8 8H4l2-3.5A8 8 0 1 1 21 12z"
      stroke="#1F1F23"
      strokeWidth={1.8}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const CancelIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24">
    <Path
      d="M6 6l12 12M18 6L6 18"
      stroke="#DC2626"
      strokeWidth={1.8}
      fill="none"
      strokeLinecap="round"
    />
  </Svg>
);

type OrderSection = {
  order: any;
  ready: boolean;
  canceled: boolean;
};

type GroupSection = {
  key: string;
  displayId: string | number | null;
  createdAt?: string | null;
  orders: OrderSection[];
  escrow: number;
};

const rankOf = (o: OrderSection) =>
  o.canceled ? 0 : o.ready ? 2 : 1;

export default function OrderHubScreen() {
  const t = useT();
  const params = useLocalSearchParams();
  const targetOrderId = String(params.id ?? "");
  const insets = useSafeAreaInsets();
  const { addItem } = useCart();
  const scrollRef = useRef<any>(null);
  const sectionYs = useRef(new Map<string, number>());
  const didScroll = useRef(false);

  const [groups, setGroups] = useState<GroupSection[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [infoOpen, setInfoOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { orders } = await apiFetch<{ orders?: any[] }>(
        "/store/orders",
        {
          auth: true,
          query: {
            limit: 20,
            order: "-created_at",
            fields:
              "*items,+fulfillment_status,+display_id,+total,+created_at,+status,+canceled_at,+payment_status,+shipping_address,+currency_code",
          },
        },
      );
      const live = (orders ?? []).filter(
        o => o.status !== "canceled" && !o.canceled_at,
      );
      if (!live.length) {
        setGroups([]);
        setNotFound(true);
        return;
      }

      const ogroups = (await listOrderGroups()) ?? [];
      const groupOf = (orderId: string) =>
        ogroups.find(g => (g.orders ?? []).some(o => o.id === orderId));

      // bucket live orders under their checkout group; a stray order with
      // no group still renders under its own number
      const buckets = new Map<string, GroupSection>();
      for (const o of live) {
        const g = groupOf(o.id);
        const key = g?.id ?? `solo:${o.id}`;
        if (!buckets.has(key)) {
          buckets.set(key, {
            key,
            displayId: g?.display_id ?? o.display_id ?? null,
            createdAt: g?.created_at ?? o.created_at ?? null,
            orders: [],
            escrow: 0,
          });
        }
        const b = buckets.get(key)!;
        b.orders.push({
          order: o,
          ready: READY.has(o.fulfillment_status ?? ""),
          canceled:
            o.status === "canceled" || !!o.canceled_at,
        });
        if (escrowEligible(o)) b.escrow += Number(o.total ?? 0);
      }

      const sections = [...buckets.values()].map(b => ({
        ...b,
        orders: [...b.orders].sort((a, z) => rankOf(z) - rankOf(a)),
      }));
      sections.sort(
        (a, z) =>
          Math.max(...z.orders.map(rankOf)) -
          Math.max(...a.orders.map(rankOf)),
      );
      setGroups(sections);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) setNotFound(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const scrollY = useRef(new Animated.Value(0)).current;
  const onScroll = useRef(
    Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
      useNativeDriver: false,
    }),
  ).current;
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = () => {
    setRefreshing(true);
    void load().finally(() => setRefreshing(false));
  };

  // once the target section reports its layout, scroll it into view
  const onSectionLayout = useCallback(
    (orderId: string) => (e: any) => {
      sectionYs.current.set(orderId, e.nativeEvent.layout.y);
      if (orderId === targetOrderId && !didScroll.current) {
        didScroll.current = true;
        setTimeout(
          () =>
            scrollRef.current?.scrollTo({
              y: Math.max(0, e.nativeEvent.layout.y - 12),
              animated: true,
            }),
          60,
        );
      }
    },
    [targetOrderId],
  );

  // ---- actions ----
  const repeat = async (order: any) => {
    if (busy) return;
    setBusy(`repeat:${order.id}`);
    try {
      for (const it of order.items ?? []) {
        try {
          const { offers } = await listOffers({ productId: it.product_id });
          const offer =
            offers.find(o => o.variant_id === it.variant_id) ?? offers[0];
          if (offer) await addItem(offer.id, it.quantity ?? 1);
        } catch {
          /* item unavailable — skip */
        }
      }
      router.push("/(tabs)/cart" as never);
    } finally {
      setBusy(null);
    }
  };

  const doCancel = async (order: any) => {
    if (busy) return;
    setBusy(`cancel:${order.id}`);
    try {
      await apiFetch(`/store/orders/${order.id}/cancel`, {
        method: "POST",
        auth: true,
      });
      setGroups(gs =>
        gs.map(g => ({
          ...g,
          orders: g.orders.map(s =>
            s.order.id === order.id
              ? { ...s, order: { ...s.order, status: "canceled" }, canceled: true }
              : s,
          ),
        })),
      );
    } catch (e) {
      Alert.alert(
        t("order.cancel_error_title"),
        e instanceof ApiError ? e.message : t("order.try_again"),
      );
    } finally {
      setBusy(null);
    }
  };

  const cancel = (order: any) => {
    Alert.alert(
      t("order.cancel_confirm_title"),
      t("order.cancel_confirm_body"),
      [
        { text: t("order.keep_order"), style: "cancel" },
        {
          text: t("order.cancel_order"),
          style: "destructive",
          onPress: () => void doCancel(order),
        },
      ],
    );
  };

  const questions = (order: any) => {
    const ref = order?.display_id ? t("order.order_hash", { ref: order.display_id }) : t("order.my_order");
    Linking.openURL(
      `${SUPPORT_WA}?text=${encodeURIComponent(
        t("order.wa_question", { ref }),
      )}`,
    );
  };

  const close = useCallback(() => router.back(), []);

  const single = groups.length === 1 ? groups[0] : null;
  const headerTitle = single
    ? t("order.order_no_title", { ref: single.displayId ?? "…" })
    : t("order.your_orders");
  const activeCount = groups.reduce(
    (s, g) => s + g.orders.filter(o => !o.canceled).length,
    0,
  );

  return (
    <View style={styles.page}>
      {/* header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable style={styles.backBtn} onPress={close} hitSlop={8}>
          <BackIcon />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.orderNo}>{headerTitle}</Text>
          {single ? (
            <Text style={styles.orderDate}>
              {t("order.from_date", { date: orderDateOf(single.createdAt) })}
            </Text>
          ) : (
            <Text style={styles.orderDate}>{t("order.active_count", { count: activeCount })}</Text>
          )}
        </View>
        <View style={styles.backBtn} />
      </View>

      {loading ? (
        <View style={styles.fill}>
          <ActivityIndicator style={{ marginTop: 60 }} color="#1F1F23" />
        </View>
      ) : notFound || !groups.length ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>{t("order.no_active")}</Text>
          <Text style={styles.emptySub}>
            {t("order.empty_sub")}
          </Text>
        </View>
      ) : (
        <View style={styles.scrollWrap}>
        <AnimatedView
          pointerEvents="none"
          style={[
            styles.overscrollFill,
            {
              transform: [
                {
                  translateY: scrollY.interpolate({
                    inputRange: [-760, 0, 40],
                    outputRange: [0, -760, -800],
                    extrapolate: "clamp",
                  }),
                },
              ],
            },
          ]}
        />
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={onScroll}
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
          {groups.map((g, gi) => (
            <View key={g.key}>
              {g.orders.map(({ order, ready, canceled }, idx) => {
                const fulfillment = order.fulfillment_status ?? "not_fulfilled";
                const headline = canceled
                  ? t("order.hero_canceled")
                  : ready
                    ? t("order.hero_ready")
                    : t("order.hero_preparing");
                const statusLabel = canceled
                  ? t("order.chip_canceled")
                  : ready
                    ? t("order.chip_ready")
                    : t("order.chip_getting_ready");
                const statusColor = canceled
                  ? "#DC2626"
                  : ready
                    ? "#16A34A"
                    : "#D97706";
                const cancellable =
                  !canceled && fulfillment === "not_fulfilled";
                const multi = g.orders.length > 1;

                return (
                  <View
                    key={order.id}
                    style={styles.section}
                    onLayout={onSectionLayout(order.id)}
                  >
                    <View
                      style={[
                        styles.topCard,
                        gi === 0 && idx === 0 && styles.topCardJoined,
                      ]}
                    >
                    {/* group label */}
                    {idx === 0 && (!single || multi) && (
                      <View style={styles.groupHeader}>
                        <Text style={styles.groupLabel}>
                          {t("order.order_hash", { ref: g.displayId ?? "…" })}
                        </Text>
                        <Text style={styles.groupDate}>
                          {t("order.from_date", { date: orderDateOf(g.createdAt) })}
                        </Text>
                      </View>
                    )}
                    {multi && (
                      <Text style={styles.shipmentLabel}>
                        {t("order.shipment_x_of_y", { n: idx + 1, total: g.orders.length })}
                      </Text>
                    )}

                    {/* actions */}
                    <View style={styles.actions}>
                      <Pressable
                        style={styles.actionBtn}
                        onPress={() => void repeat(order)}
                        disabled={busy !== null}
                      >
                        <RepeatIcon />
                        <Text style={styles.actionText}>
                          {busy === `repeat:${order.id}` ? t("order.adding") : t("order.repeat")}
                        </Text>
                      </Pressable>
                      <Pressable
                        style={styles.actionBtn}
                        onPress={() => questions(order)}
                      >
                        <QuestionsIcon />
                        <Text style={styles.actionText}>{t("order.questions")}</Text>
                      </Pressable>
                      {cancellable && (
                        <Pressable
                          style={styles.actionBtn}
                          onPress={() => cancel(order)}
                          disabled={busy !== null}
                        >
                          <CancelIcon />
                          <Text style={[styles.actionText, styles.cancelText]}>
                            {busy === `cancel:${order.id}`
                              ? t("order.cancelling")
                              : t("order.cancel")}
                          </Text>
                        </Pressable>
                      )}
                    </View>

                    {/* status */}
                    <Text style={styles.headline}>{headline}</Text>
                    <Text style={styles.place}>{placeOf(order)}</Text>
                    <View style={styles.hoursRow}>
                      <Text style={styles.hours}>
                        {t("order.today_until")}
                      </Text>
                      <Pressable onPress={() => setInfoOpen(true)} hitSlop={6}>
                        <Text style={styles.infoLink}>
                          {t("order.pickup_info")}
                        </Text>
                      </Pressable>
                    </View>
                    </View>

                    {/* status card — full-bleed */}
                    <View style={[styles.card, styles.cardFull]}>
                      <Text style={[styles.statusLine, { color: statusColor }]}>
                        {statusLabel}
                      </Text>
                      <Text style={styles.cardSub}>
                        {t("order.from_pickup_point")}
                      </Text>
                      {!canceled && (
                        <Text style={styles.cardSub}>
                          {t("order.up_to_including", { date: deadlineOf(order.created_at) })}
                        </Text>
                      )}
                      <View style={styles.thumbs}>
                        {(order.items ?? []).map((it: any) => (
                          <Image
                            key={it.id}
                            source={{
                              uri: mediaAsset(it.thumbnail ?? it.product?.thumbnail, "thumb"),
                            }}
                            style={styles.thumbImg}
                            contentFit="cover"
                            transition={150}
                          />
                        ))}
                      </View>
                    </View>
                  </View>
                );
              })}

              {/* group escrow — only when money is actually held */}
              {g.escrow > 0 && (
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>
                    {t("order.held_escrow", { amount: formatXaf(g.escrow) })}
                  </Text>
                  <Text style={styles.cardSub}>
                    {t("order.escrow_sub")}
                  </Text>
                </View>
              )}
            </View>
          ))}

          {/* one code covers everything waiting — opens the QR page */}
          <Pressable
            style={styles.card}
            onPress={openPickupDrawer}
          >
            <Text style={styles.cardTitle}>{t("order.show_pickup_code")}</Text>
            <Text style={styles.cardSub}>
              {t("order.pickup_code_sub")}
            </Text>
          </Pressable>
        </ScrollView>
        </View>
      )}

      <StackTabBar />

      {/* pickup point info sheet */}
      <Modal
        visible={infoOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setInfoOpen(false)}
      >
        <Pressable
          style={styles.infoScrim}
          onPress={() => setInfoOpen(false)}
        >
          <Pressable style={styles.infoCard} onPress={() => {}}>
            <Text style={styles.infoTitle}>{t("order.pickup_point_fallback")}</Text>
            <Text style={styles.infoLine}>{t("order.open_daily", { hours: PICKUP_HOURS })}</Text>
            <Text style={styles.infoSub}>
              {t("order.pickup_info_sub")}
            </Text>
          </Pressable>
        </Pressable>
      </Modal>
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
  topCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    marginHorizontal: -16,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    marginTop: 5,
  },
  scrollWrap: { flex: 1, overflow: "hidden" },
  overscrollFill: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 800,
    backgroundColor: "#FFFFFF",
  },
  topCardJoined: {
    marginTop: 0,
    paddingTop: 0,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  headerText: { flex: 1, alignItems: "center" },
  orderNo: { fontSize: 18, fontWeight: "700", color: "#1F1F23" },
  orderDate: { fontSize: 13, color: "#8A8A96", marginTop: 1 },
  body: { paddingHorizontal: 16, paddingBottom: 24 },
  groupHeader: { marginTop: 8, marginBottom: 2 },
  groupLabel: {
    fontSize: 15,
    fontWeight: "800",
    color: "#1F1F23",
  },
  groupDate: { fontSize: 13, color: "#8A8A96", marginTop: 1 },
  shipmentLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#8A8A96",
    marginBottom: 6,
  },
  section: {},
  actions: { flexDirection: "row", gap: 8, marginTop: 8 },
  actionBtn: {
    flex: 1,
    height: 58,
    borderRadius: 12,
    backgroundColor: "#F0F0F4",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  actionText: { fontSize: 13, fontWeight: "600", color: "#1F1F23" },
  cancelText: { color: "#DC2626" },
  headline: {
    fontSize: 20,
    fontWeight: "500",
    color: "#1F1F23",
    marginTop: 20,
  },
  place: { fontSize: 15, color: "#1F1F23", marginTop: 6 },
  hoursRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  hours: { fontSize: 14, color: "#8A8A96" },
  infoLink: { fontSize: 14, fontWeight: "600", color: "#2563EB" },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 14,
    marginTop: 5,
  },
  cardFull: {
    marginHorizontal: -16,
    paddingHorizontal: 16,
  },
  cardTitle: { fontSize: 15, fontWeight: "700", color: "#1F1F23" },
  cardSub: { fontSize: 13, color: "#8A8A96", marginTop: 4 },
  statusLine: { fontSize: 19, fontWeight: "800" },
  thumbs: { flexDirection: "row", gap: 8, marginTop: 12 },
  thumbImg: {
    width: 48,
    height: 58,
    borderRadius: 8,
    backgroundColor: "#E4E4EB",
  },
  infoScrim: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "center",
    padding: 28,
  },
  infoCard: { backgroundColor: "#FFFFFF", borderRadius: 16, padding: 18 },
  infoTitle: { fontSize: 17, fontWeight: "800", color: "#1F1F23" },
  infoLine: { fontSize: 14, color: "#1F1F23", marginTop: 8 },
  infoSub: { fontSize: 13, color: "#8A8A96", marginTop: 10, lineHeight: 19 },
  emptyBox: { flex: 1, alignItems: "center", paddingTop: 80 },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: "#1F1F23" },
  emptySub: { fontSize: 14, color: "#8A8A96", marginTop: 6 },
});
