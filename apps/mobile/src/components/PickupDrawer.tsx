import * as Brightness from "expo-brightness";
import { Image } from "expo-image";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useState } from "react";
import {
  BackHandler,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import {
  createAnimatedComponent,
  interpolate,
  makeMutable,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import QRCode from "react-native-qrcode-svg";
import Svg, { Path } from "react-native-svg";
import { apiFetch } from "../lib/api";
import {
  formatXaf,
  getPersonalizedFeed,
  getPickupCode,
  getRegion,
  getSimilarItemsById,
  getVariantPrice,
  listProductsByIds,
  type Product,
  mediaAsset,
} from "../lib/data";
import { useRouter } from "expo-router";
import { shortProductName } from "../lib/product-name";
import { CssGradient } from "./CssGradient";
import { gt, useT } from "../lib/i18n";

/**
 * Pickup QR drawer — a full-screen panel that lives above the whole app and
 * is pulled out of the left edge by the QR tile on the home ActiveOrdersRow.
 * `pickupP` (0 = closed, 1 = open) is driven directly by the finger, so the
 * panel tracks the drag from the first pixel and springs open/closed on
 * release. It only ever animates a transform — the content is laid out once
 * at full size and revealed, never resized.
 */

export const pickupP = makeMutable(0);

const SPRING = {
  damping: 44,
  stiffness: 320,
  mass: 1,
  overshootClamping: true,
};

/** Spring to open/closed, carrying the finger's velocity (in screens/sec). */
export const settlePickup = (open: boolean, velocity = 0) => {
  "worklet";
  pickupP.value = withSpring(open ? 1 : 0, { ...SPRING, velocity });
};

let loader: (() => void) | null = null;
let lastLoad = 0;

/** Fetch the code + items ahead of time so the drawer opens fully drawn. */
export const preloadPickup = () => {
  if (!loader || Date.now() - lastLoad < 20_000) return;
  lastLoad = Date.now();
  loader();
};

export const openPickupDrawer = () => {
  preloadPickup();
  pickupP.value = withSpring(1, SPRING);
};

export const closePickupDrawer = () => {
  pickupP.value = withSpring(0, SPRING);
};

const AnimatedView = createAnimatedComponent(View as any);

const TERMINAL = new Set([
  "delivered",
  "returned",
  "partially_returned",
  "canceled",
]);
const ShareIcon = () => (
  <Svg width={29} height={29} viewBox="0 0 24 24">
    <Path
      d="M12 15V4M8.5 7.5L12 4l3.5 3.5"
      stroke="#FFFFFF"
      strokeWidth={1.9}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M6 11v6.5A2.5 2.5 0 0 0 8.5 20h7a2.5 2.5 0 0 0 2.5-2.5V11"
      stroke="#FFFFFF"
      strokeWidth={1.9}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const GiftIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24">
    <Path
      d="M4 9.5h16V14H4zM12 9.5V21M4 14v4.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V14"
      stroke="#FFFFFF"
      strokeWidth={1.8}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M12 9.5s-4.5.3-4.5-2.2c0-1.4 1.2-2.3 2.4-2.3 1.9 0 2.1 2.7 2.1 4.5zm0 0s4.5.3 4.5-2.2c0-1.4-1.2-2.3-2.4-2.3-1.9 0-2.1 2.7-2.1 4.5z"
      stroke="#FFFFFF"
      strokeWidth={1.8}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const ChevronRight = () => (
  <Svg width={15} height={15} viewBox="0 0 24 24">
    <Path
      d="M9 5l7 7-7 7"
      stroke="#FFFFFF"
      strokeWidth={2.2}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const CloseIcon = () => (
  <Svg width={29} height={29} viewBox="0 0 24 24">
    <Path
      d="M6.5 6.5l11 11M17.5 6.5l-11 11"
      stroke="#FFFFFF"
      strokeWidth={2}
      fill="none"
      strokeLinecap="round"
    />
  </Svg>
);

// same gradient as the home header
const HERO_GRADIENT = {
  angle: 97.26,
  stops: [
    { offset: 0, color: "#2563eb" },
    { offset: 0.35, color: "#1d4ed8" },
    { offset: 0.75, color: "#6d28d9" },
    { offset: 1, color: "#8b33ef" },
  ],
};

export const PickupDrawerHost = () => {
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: W } = useWindowDimensions();

  const [armed, setArmed] = useState(false);
  const [visible, setVisible] = useState(false);
  const [full, setFull] = useState(false);
  const [items, setItems] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<Product[]>([]);
  const [qr, setQr] = useState<string | null>(null);
  const [pickupCode, setPickupCode] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { orders } = await apiFetch<{ orders?: any[] }>("/store/orders", {
        auth: true,
        query: {
          limit: 20,
          order: "-created_at",
          fields:
            "+status,+canceled_at,+fulfillment_status,+created_at,*items,+shipping_address,+total,+currency_code",
        },
      });
      const active = (orders ?? []).filter(
        o =>
          o.status !== "canceled" &&
          !o.canceled_at &&
          !TERMINAL.has(o.fulfillment_status ?? ""),
      );
      setItems(active.flatMap(o => o.items ?? []));

      // suggested products: similar to what they bought, else the
      // personalized feed — browsable while they wait for pickup
      const region = await getRegion();
      const firstPid = active
        .flatMap(o => o.items ?? [])
        .map(i => i.product_id)
        .find(Boolean);
      let products: Product[] = [];
      if (firstPid) {
        products = await getSimilarItemsById(firstPid, region?.id ?? "", 6);
      }
      if (!products.length) {
        const feed = await getPersonalizedFeed({
          limit: 6,
          regionId: region?.id,
        });
        if (feed?.ids?.length) {
          products = await listProductsByIds({
            ids: feed.ids,
            regionId: region?.id,
          });
        }
      }
      setSuggestions(products.slice(0, 6));

      // one QR + spoken code per customer per day — covers every package
      const cred = await getPickupCode();
      if (cred) {
        setQr(cred.token);
        setPickupCode(cred.code);
      }
    } catch {
      /* signed out or offline — the drawer just shows placeholders */
    }
  }, []);

  useEffect(() => {
    loader = () => {
      setArmed(true);
      void load();
    };
    return () => {
      loader = null;
    };
  }, [load]);

  // mirror the shared value into JS only at the edges (shown / fully open)
  useAnimatedReaction(
    () => [pickupP.value > 0.002, pickupP.value > 0.995] as const,
    (now, prev) => {
      if (!prev || now[0] !== prev[0]) runOnJS(setVisible)(now[0]);
      if (!prev || now[1] !== prev[1]) runOnJS(setFull)(now[1]);
    },
  );

  // max out screen brightness while the code is up (scanners read it
  // better) — ramped, not snapped: a gradual rise reads as the screen
  // "warming up" for scanning instead of a harsh flash
  useEffect(() => {
    if (!full) return;
    let restore: number | null = null;
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const ramp = (from: number, to: number, ms: number) => {
      const steps = 12;
      let i = 0;
      timer = setInterval(() => {
        i += 1;
        const v = from + ((to - from) * i) / steps;
        void Brightness.setBrightnessAsync(Math.min(1, Math.max(0, v))).catch(
          () => {},
        );
        if (i >= steps && timer) {
          clearInterval(timer);
          timer = null;
        }
      }, ms / steps);
    };

    void Brightness.getBrightnessAsync()
      .then(v => {
        restore = v;
        if (!cancelled) ramp(v, 1, 700);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      if (restore != null) {
        const target = restore;
        void Brightness.getBrightnessAsync()
          .then(cur => {
            const steps = 6;
            let i = 0;
            const t = setInterval(() => {
              i += 1;
              const v = cur + ((target - cur) * i) / steps;
              void Brightness.setBrightnessAsync(v).catch(() => {});
              if (i >= steps) clearInterval(t);
            }, 40);
          })
          .catch(() => {});
      }
    };
  }, [full]);

  // Android back closes the drawer instead of leaving the screen under it
  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      closePickupDrawer();
      return true;
    });
    return () => sub.remove();
  }, [visible]);

  // swipe left anywhere on the panel to push it back into the edge
  const closePan = Gesture.Pan()
    .activeOffsetX(-14)
    .failOffsetY([-14, 14])
    .onUpdate(e => {
      pickupP.value = Math.min(1, Math.max(0, 1 + e.translationX / W));
    })
    .onEnd(e => {
      settlePickup(
        !(e.translationX < -W * 0.3 || e.velocityX < -700),
        e.velocityX / W,
      );
    });

  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (pickupP.value - 1) * W }],
    borderTopRightRadius: interpolate(pickupP.value, [0, 0.92, 1], [28, 28, 0]),
    borderBottomRightRadius: interpolate(
      pickupP.value,
      [0, 0.92, 1],
      [28, 28, 0],
    ),
  }));
  // content stays pinned to the left while the window slides over it
  const innerStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: (1 - pickupP.value) * W }],
  }));
  const scrimStyle = useAnimatedStyle(() => ({
    opacity: pickupP.value * 0.4,
  }));

  if (!armed && !visible) return null;

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents={visible ? "auto" : "none"}
    >
      {visible && <StatusBar style="light" />}
      <AnimatedView style={[styles.scrim, scrimStyle]} />
      <GestureDetector gesture={closePan}>
        <AnimatedView style={[styles.panel, { width: W }, panelStyle]}>
          <AnimatedView style={[styles.inner, { width: W }, innerStyle]}>
          <ScrollView
            contentContainerStyle={[
              styles.body,
              { paddingBottom: insets.bottom + 24 },
            ]}
            showsVerticalScrollIndicator={false}
            bounces={false}
            overScrollMode="never"
          >
            {/* hero — site gradient */}
            <View style={[styles.hero, { paddingTop: insets.top + 48 }]}>
              <CssGradient
                angle={HERO_GRADIENT.angle}
                stops={HERO_GRADIENT.stops}
              />
              <View style={styles.qrBox}>
                {qr ? (
                  <QRCode value={qr} size={280} />
                ) : (
                  <View style={styles.qrEmpty} />
                )}
              </View>
              <View style={styles.heroLabelRow}>
                <GiftIcon />
                <Text style={styles.heroLabel}>{t("pkd.gift_qr")}</Text>
                <ChevronRight />
              </View>
              <View style={styles.codeRow}>
                <Pressable
                  style={styles.iconBtn}
                  disabled={!pickupCode}
                  onPress={() =>
                    Share.share({
                      message: t("pkd.share", { code: pickupCode ?? "" }),
                    })
                  }
                  hitSlop={6}
                >
                  <ShareIcon />
                </Pressable>
                <Text style={styles.heroCode}>
                  {pickupCode
                    ? pickupCode.replace(/(\d{3})(\d{3})/, "$1 $2")
                    : "··· ···"}
                </Text>
                <Pressable
                  style={styles.iconBtn}
                  onPress={closePickupDrawer}
                  hitSlop={6}
                >
                  <CloseIcon />
                </Pressable>
              </View>
              <Text style={styles.heroNote}>{t("pck.code_note")}</Text>
            </View>

            {/* suggested products */}
            {suggestions.length > 0 && (
              <View style={styles.card}>
                <Text style={styles.cardHead}>{t("pck.suggested")}</Text>
                <View style={styles.grid}>
                  {suggestions.map(p => {
                    const price = getVariantPrice(p.variants?.[0]).amount;
                    return (
                      <Pressable
                        key={p.id}
                        style={styles.gridItem}
                        onPress={() => {
                          closePickupDrawer();
                          router.push(`/product/${p.handle}` as never);
                        }}
                      >
                        <Image
                          source={{ uri: mediaAsset(p.thumbnail, "thumb") }}
                          style={styles.gridThumb}
                          contentFit="cover"
                        />
                        <Text numberOfLines={2} style={styles.gridTitle}>
                          {shortProductName(p.title)}
                        </Text>
                        {price != null && (
                          <Text style={styles.gridPrice}>
                            {formatXaf(price)}
                          </Text>
                        )}
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}

            {/* products */}
            {items.length > 0 && (
              <View style={styles.card}>
                {items.map((it, idx) => (
                  <View
                    key={it.id}
                    style={[styles.itemRow, idx > 0 && styles.itemRowBorder]}
                  >
                    <Image
                      source={{ uri: mediaAsset(it.thumbnail ?? it.product?.thumbnail, "thumb") }}
                      style={styles.itemThumb}
                      contentFit="cover"
                      transition={150}
                    />
                    <View style={styles.itemText}>
                      <Text style={styles.itemTitle} numberOfLines={2}>
                        {shortProductName(it.title)}
                      </Text>
                      {!!it.variant_title && (
                        <Text style={styles.itemVariant}>
                          {it.variant_title}
                        </Text>
                      )}
                      <Text style={styles.itemMeta}>
                        {it.quantity ?? 1} × {formatXaf(it.unit_price ?? 0)}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            )}
          </ScrollView>
          </AnimatedView>
        </AnimatedView>
      </GestureDetector>
    </View>
  );
};

const styles = StyleSheet.create({
  scrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#000000",
  },
  panel: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  inner: { flex: 1 },
  body: { paddingHorizontal: 16 },
  hero: {
    marginHorizontal: -16,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
    paddingBottom: 22,
    marginBottom: 6,
  },
  qrBox: {
    alignSelf: "center",
    backgroundColor: "#FFFFFF",
    padding: 16,
    borderRadius: 16,
    marginTop: 8,
  },
  qrEmpty: { width: 280, height: 280, backgroundColor: "#F0F0F4" },
  heroLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    marginTop: 22,
  },
  heroLabel: {
    fontSize: 17,
    fontWeight: "600",
    color: "#FFFFFF",
    textAlign: "center",
  },
  codeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 40,
    marginTop: 20,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: "rgba(0,0,0,0.18)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  heroCode: {
    fontSize: 34,
    fontWeight: "600",
    color: "#FFFFFF",
    textAlign: "center",
    letterSpacing: 2,
  },
  heroNote: {
    fontSize: 14,
    color: "rgba(255,255,255,0.75)",
    textAlign: "center",
    marginTop: -2,
  },
  card: {
    backgroundColor: "#F0F0F4",
    borderRadius: 14,
    padding: 14,
    marginTop: 14,
  },
  cardHead: { fontSize: 17, fontWeight: "800", color: "#1F1F23" },
  cardSub: { fontSize: 13, color: "#8A8A96", marginTop: 5 },
  itemRow: { flexDirection: "row", gap: 10, paddingVertical: 10 },
  itemRowBorder: { borderTopWidth: 1, borderTopColor: "#E4E4EB" },
  itemThumb: {
    width: 44,
    height: 54,
    borderRadius: 8,
    backgroundColor: "#E4E4EB",
  },
  itemText: { flex: 1, minWidth: 0, justifyContent: "center" },
  itemTitle: { fontSize: 14, fontWeight: "600", color: "#1F1F23" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 10 },
  gridItem: { width: "48.5%" },
  gridThumb: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 10,
    backgroundColor: "#E4E4EB",
  },
  gridTitle: { fontSize: 13, fontWeight: "600", color: "#1F1F23", marginTop: 6 },
  gridPrice: { fontSize: 13, fontWeight: "700", color: "#1F1F23", marginTop: 2 },
  itemVariant: { fontSize: 12, color: "#8A8A96", marginTop: 2 },
  itemMeta: { fontSize: 13, color: "#1F1F23", marginTop: 3 },
});
