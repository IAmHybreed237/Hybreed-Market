import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import { gt, useT, languageTag } from "../lib/i18n";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import {
  createAnimatedComponent,
  Easing,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { apiFetch } from "../lib/api";
import { mediaAsset } from "../lib/data";
import { getCustomer } from "../lib/data";
import {
  openPickupDrawer,
  pickupP,
  preloadPickup,
  settlePickup,
} from "./PickupDrawer";

const TILE_W = 52;

/**
 * Home strip shown under the categories row when the signed-in customer has
 * active (non-terminal) orders. First tile is the pickup-QR shortcut; each
 * following card is one ordered item with its status, destination and pickup
 * deadline.
 */

export type ActiveItem = {
  id: string;
  orderId: string;
  thumb?: string | null;
  status: "ready" | "preparing";
  place: string;
  deadline: string;
};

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

const WEEKDAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// pickup window = order date + 7 days, shown "Before 20 Dec., Saturday · incl."
// names come from Intl in the active Hybreed language, falling back to the
// English arrays if the runtime lacks Intl data
const deadlineOf = (iso?: string | null) => {
  const d = new Date(iso ?? Date.now());
  d.setDate(d.getDate() + 7);
  let month = MONTHS[d.getMonth()];
  let weekday = WEEKDAYS[d.getDay()];
  try {
    const tag = languageTag();
    month = new Intl.DateTimeFormat(tag, { month: "short" }).format(d).replace(/\.$/, "");
    weekday = new Intl.DateTimeFormat(tag, { weekday: "long" }).format(d);
  } catch {}
  return gt("orders.deadline", { day: d.getDate(), month, weekday });
};

const placeOf = (o: any) => {
  const a = o?.shipping_address ?? {};
  const bits = [a.city, a.address_1 ?? a.province]
    .map((s: any) => String(s ?? "").trim())
    .filter(Boolean);
  return bits.length ? bits.join(" · ") : gt("orders.pickup_fallback");
};

export const activeItems = (orders: any[]): ActiveItem[] =>
  (orders ?? []).flatMap((o) => {
    const terminal =
      o.status === "canceled" ||
      o.canceled_at ||
      TERMINAL.has(o.fulfillment_status ?? "");
    if (terminal) return [];
    const ready = READY.has(o.fulfillment_status ?? "");
    return (o.items ?? []).map((it: any) => ({
      id: `${o.id}:${it.id}`,
      orderId: o.id,
      thumb: it.thumbnail ?? it.product?.thumbnail ?? null,
      status: ready ? "ready" : "preparing",
      place: placeOf(o),
      deadline: deadlineOf(o.created_at),
    }));
  });

/** Shared loader — the profile orders card renders the same strip format. */
export const loadActiveItems = async (): Promise<ActiveItem[]> => {
  const customer = await getCustomer();
  if (!customer) return [];
  try {
    const { orders } = await apiFetch<{ orders?: any[] }>("/store/orders", {
      auth: true,
      query: {
        limit: 20,
        order: "-created_at",
        fields:
          "+status,+canceled_at,+fulfillment_status,+created_at,*items,+shipping_address",
      },
    });
    return activeItems(orders ?? []);
  } catch {
    return [];
  }
};

const AnimatedView = createAnimatedComponent(View as any);
const AnimatedScrollView = createAnimatedComponent(ScrollView as any);

const qrIcon = require("../../assets/img/qr-icon.png");

const QrGlyph = () => (
  <Image source={qrIcon} style={{ width: 26, height: 26 }} contentFit="contain" />
);

export const ActiveOrdersRow = () => {
  const t = useT();
  const [items, setItems] = useState<ActiveItem[]>([]);
  const [scrollEnabled, setScrollEnabled] = useState(true);
  const { width: screenW } = useWindowDimensions();

  const openOrder = useCallback(
    (it: ActiveItem) =>
      router.push(`/order/${it.orderId}` as never),
    [],
  );

  // ---- pull-out gesture: the finger drives the pickup drawer directly
  // (pickupP 0→1). The drawer's right edge sits on the tile's edge and
  // follows the finger, then springs open past ~30% of the screen or on a
  // flick; otherwise it springs back into the tile.
  const pull = Gesture.Pan()
    .activeOffsetX(8)
    .failOffsetY([-16, 16])
    .onBegin(() => {
      runOnJS(setScrollEnabled)(false);
      runOnJS(preloadPickup)();
    })
    .onUpdate(e => {
      const tx = Math.max(0, e.translationX);
      // ease the tile's own width into the offset so there is no jump
      pickupP.value = Math.min(
        1,
        (tx + TILE_W * Math.min(1, tx / 24)) / screenW,
      );
    })
    .onEnd(e => {
      settlePickup(
        pickupP.value > 0.3 || e.velocityX > 700,
        e.velocityX / screenW,
      );
    })
    .onFinalize(() => {
      runOnJS(setScrollEnabled)(true);
    });

  // periodic "pull me" hint — two quick pulses every ~4s until we wire the
  // swipe-to-expand gesture
  const peek = useSharedValue(0);
  useEffect(() => {
    peek.value = withRepeat(
      withSequence(
        withDelay(
          2600,
          withTiming(18, { duration: 300, easing: Easing.out(Easing.quad) }),
        ),
        withTiming(6, { duration: 220, easing: Easing.inOut(Easing.quad) }),
        withTiming(18, { duration: 280, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 500, easing: Easing.inOut(Easing.quad) }),
      ),
      -1,
      false,
    );
  }, [peek]);
  const peekStyle = useAnimatedStyle(() => ({
    width: TILE_W + peek.value,
  }));

  // bounce past the start: the cards slide right, so the tile grows a
  // stretch to its left to stay glued to the screen edge
  const scrollX = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(e => {
    scrollX.value = e.contentOffset.x;
  });
  const stretchStyle = useAnimatedStyle(() => {
    const over = Math.max(0, -scrollX.value);
    return { width: over, left: -over };
  });

  const load = useCallback(async () => {
    setItems(await loadActiveItems());
    preloadPickup();
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!items.length) return null;

  return (
    <View style={styles.wrap}>
      <AnimatedScrollView
        horizontal
        bounces
        scrollEnabled={scrollEnabled}
        scrollEventThrottle={16}
        onScroll={onScroll}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        <GestureDetector gesture={pull}>
          <AnimatedView style={[styles.qrTileWrap, peekStyle]}>
            <AnimatedView
              pointerEvents="none"
              style={[styles.qrStretch, stretchStyle]}
            />
            <Pressable style={styles.qrTile} onPress={openPickupDrawer}>
              <QrGlyph />
            </Pressable>
          </AnimatedView>
        </GestureDetector>
        {items.map(it => (
          <Pressable
            key={it.id}
            style={styles.card}
            onPress={() => openOrder(it)}
          >
            {it.thumb ? (
              <Image
                source={{ uri: mediaAsset(it.thumb, "thumb") }}
                style={styles.thumb}
                contentFit="cover"
                transition={150}
              />
            ) : (
              <View style={[styles.thumb, styles.thumbEmpty]} />
            )}
            <View style={styles.cardText}>
              <Text
                style={[
                  styles.status,
                  it.status === "ready" ? styles.statusReady : styles.statusPrep,
                ]}
                numberOfLines={1}
              >
                {it.status === "ready" ? t("orders.ready") : t("orders.preparing")}
              </Text>
              <Text style={styles.place} numberOfLines={1}>
                {it.place}
              </Text>
              <Text style={styles.deadline} numberOfLines={1}>
                {it.deadline}
              </Text>
            </View>
          </Pressable>
        ))}
      </AnimatedScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { marginTop: 14 },
  row: { paddingRight: 14, gap: 8, alignItems: "stretch" },
  qrTileWrap: { alignSelf: "stretch" },
  qrStretch: {
    position: "absolute",
    top: 0,
    bottom: 0,
    backgroundColor: "#E9E9EE",
  },
  qrTile: {
    flex: 1,
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    backgroundColor: "#E9E9EE",
    alignItems: "center",
    justifyContent: "center",
  },
  card: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#F0F0F4",
    borderRadius: 12,
    padding: 4,
    gap: 10,
    minWidth: 230,
    maxWidth: 280,
  },
  thumb: {
    width: 52,
    height: 64,
    borderRadius: 10,
    backgroundColor: "#E4E4EB",
  },
  thumbEmpty: { backgroundColor: "#E4E4EB" },
  cardText: { flex: 1, minWidth: 0, marginTop: 4 },
  status: { fontSize: 15, fontWeight: "700" },
  statusReady: { color: "#16A34A" },
  statusPrep: { color: "#D97706" },
  place: { fontSize: 15, color: "#1F1F23", marginTop: 4 },
  deadline: { fontSize: 14, color: "#8A8A96", marginTop: -1 },
});
