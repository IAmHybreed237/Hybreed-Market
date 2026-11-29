import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { Image } from "expo-image";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Line, Path, Polyline, Rect } from "react-native-svg";
import { CssGradient } from "../components/CssGradient";
import { SkeletonBox } from "../components/Skeleton";
import { ICONS as TAB_ICONS } from "../components/WebTabBar";
import { useCart } from "../lib/cart";
import { getAuthToken } from "../lib/api";
import { WhatsAppGate } from "../components/WhatsAppGate";
import {
  cancelInstallmentPlan,
  confirmInstallmentMomo,
  createInstallmentMomoCharge,
  getWalletStatement,
  InstallmentPayment,
  InstallmentPlan,
  listInstallmentPlans,
  installmentNum as num,
  pauseInstallmentPlan,
  payInstallmentWithWallet,
  mediaAsset,
} from "../lib/data";

/* ---------- tokens ---------- */
const BRAND = "#2563EB";
const INSET = "#F0F0F3";
const TEXT = "#1F1F23";
const MUTED = "#6B6B76";
const MUTED2 = "#8A8A96";
const LINE = "#E4E4EA";
const GREEN = "#16A34A";
const AMBER = "#F59E0B";
const DANGER = "#DC2626";
const HERO_FROM = "#2563EB";
const HERO_TO = "#1D4ED8";

// Enforced backend caps (packages/api/src/lib/layaway-fees.ts)
const MAX_OUTSTANDING_XAF = 150_000;

const thin = (n: number) =>
  `${Math.round(n).toLocaleString("en-US").replace(/,/g, " ")}`;

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

const fmtShort = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  });

const planItems = (p: InstallmentPlan) =>
  Array.isArray(p.items) ? (p.items as any[]) : [];

const isOverdue = (p: InstallmentPayment) =>
  (p.status === "pending" || p.status === "failed") &&
  new Date(p.due_at).getTime() < Date.now();

/* ---------- icons ---------- */
const strokeIcon = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const Chevron = ({ size = 20, color = MUTED2 }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...strokeIcon}>
    <Polyline
      points="9 18 15 12 9 6"
      stroke={color}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);

const BackIcon = ({ color = TEXT }: { color?: string }) => (
  <Svg width={28} height={28} viewBox="0 0 24 24">
    <Polyline
      points="15 18 9 12 15 6"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);

const Badge = ({
  kind,
  size = 22,
}: {
  kind: "check" | "clock" | "alert" | "info";
  size?: number;
}) => {
  const color =
    kind === "check" ? GREEN : kind === "clock" ? AMBER : kind === "alert" ? DANGER : BRAND;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={11} fill={color} />
      {kind === "check" && (
        <Polyline
          points="7 12.5 10.5 16 17 9"
          stroke="#fff"
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      )}
      {kind === "clock" && (
        <>
          <Circle cx={12} cy={12} r={8.2} stroke="#fff" strokeWidth={1.6} opacity={0.55} fill="none" />
          <Polyline
            points="12 7.5 12 12 15.5 14"
            stroke="#fff"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </>
      )}
      {kind === "alert" && (
        <>
          <Line x1={12} y1={7.5} x2={12} y2={13} stroke="#fff" strokeWidth={2.2} strokeLinecap="round" />
          <Circle cx={12} cy={16.8} r={1.3} fill="#fff" />
        </>
      )}
      {kind === "info" && (
        <>
          <Rect x={11} y={10.5} width={2} height={6.5} rx={1} fill="#fff" />
          <Circle cx={12} cy={7.6} r={1.3} fill="#fff" />
        </>
      )}
    </Svg>
  );
};

const OutlineIcon = ({ d, size = 26 }: { d: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...strokeIcon}>
    <Path d={d} stroke={MUTED2} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" fill="none" />
  </Svg>
);

const iconPaths = {
  faq: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.5 9.5a2.5 2.5 0 0 1 4.6 1.3c0 1.7-2.1 2.2-2.1 3.7M12 17.5h.01",
  support: "M4 13a8 8 0 0 1 16 0v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 13l2-3h12l2 3M12 8V5M9 5h6",
  docs: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4",
};

/* History empty-state artwork */

/* ---------- bottom sheet ---------- */
const AnimatedScrollView = Animated.createAnimatedComponent(
  ScrollView as any,
) as any;
const AnimatedSlide = Animated.createAnimatedComponent(View as any) as any;

type SheetProps = {
  visible: boolean;
  onClose: () => void;
  title?: string;
  bare?: boolean;
  footer?: React.ReactNode;
  children: React.ReactNode;
};

// Mounts only while visible so gesture shared values reset on every open.
const Sheet = (props: SheetProps) =>
  props.visible ? <SheetInner {...props} /> : null;

const SheetInner = ({
  onClose,
  title,
  bare,
  footer,
  children,
}: Omit<SheetProps, "visible">) => {
  const insets = useSafeAreaInsets();
  const openY = useSharedValue(900);
  const dragY = useSharedValue(0);
  const atTop = useSharedValue(true);

  // entrance slide, same feel as TopUpSheet
  useEffect(() => {
    openY.value = withTiming(0, {
      duration: 280,
      easing: Easing.bezier(0.32, 0.72, 0, 1),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (e) => {
      atTop.value = e.contentOffset.y <= 0;
    },
  });

  const pan = Gesture.Pan()
    .activeOffsetY(10)
    .onUpdate((e) => {
      "worklet";
      if (atTop.value && e.translationY > 0) dragY.value = e.translationY;
    })
    .onEnd(() => {
      "worklet";
      if (dragY.value > 120) {
        dragY.value = withTiming(1600, {}, () => runOnJS(onClose)());
      } else {
        dragY.value = withSpring(0);
      }
    });

  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: openY.value + dragY.value }],
  }));

  return (
    <Modal
      transparent
      visible
      animationType="none"
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.sheetRoot}>
        <Pressable style={styles.sheetScrim} onPress={onClose} />
        <GestureDetector gesture={Gesture.Simultaneous(pan, Gesture.Native())}>
          <AnimatedSlide
            style={[
              styles.sheetPanel,
              bare && {
                backgroundColor: INSET,
                height: "93%",
                maxHeight: "93%",
              },
              slideStyle,
            ]}
          >
            {bare ? (
              <View pointerEvents="none" style={styles.dragHandleStraddle}>
                <View
                  style={[
                    styles.sheetHandle,
                    { width: 44, height: 6, marginTop: 0, marginBottom: 0 },
                  ]}
                />
              </View>
            ) : null}
            {!bare ? <View style={styles.sheetHandle} /> : null}
            {title ? <Text style={styles.sheetTitle}>{title}</Text> : null}
            <AnimatedScrollView
              style={bare ? { flex: 1 } : { maxHeight: "78%" }}
              contentContainerStyle={
                bare
                  ? { flexGrow: 1, paddingBottom: 16 }
                  : { paddingBottom: insets.bottom + 16 }
              }
              showsVerticalScrollIndicator={false}
              onScroll={scrollHandler}
            >
              {children}
            </AnimatedScrollView>
            {footer ? (
              <View
                style={{
                  backgroundColor: "#fff",
                  paddingTop: 12,
                  paddingBottom: insets.bottom + 8,
                }}
              >
                {footer}
              </View>
            ) : null}
          </AnimatedSlide>
        </GestureDetector>
      </View>
    </Modal>
  );
};

/* ---------- plan detail sheet ---------- */
const PlanSheet = ({
  plan,
  onClose,
  onChanged,
  walletBalance,
}: {
  plan: InstallmentPlan | null;
  onClose: () => void;
  onChanged: () => void;
  walletBalance: number | null;
}) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  if (!plan) return null;

  const total = num(plan.total_amount);
  const paid = num(plan.amount_paid);
  const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0;
  const payments = (plan.payments ?? [])
    .slice()
    .sort((a, b) => a.part_number - b.part_number);
  const next = payments.find(
    (p) => p.status === "pending" || p.status === "failed",
  );
  const items = planItems(plan);
  const paused =
    plan.paused_until != null &&
    // eslint-disable-next-line react-hooks/purity
    new Date(plan.paused_until).getTime() > Date.now();

  const showToast = (t: string) => {
    setToast(t);
    setTimeout(() => setToast(null), 3500);
  };

  const payWallet = async () => {
    if (!next) return;
    setBusy("wallet");
    const res = await payInstallmentWithWallet(plan.id, next.part_number);
    setBusy(null);
    if (!res.ok) return showToast(res.message || "Wallet payment failed");
    showToast("Installment paid");
    onChanged();
  };

  const payMomo = async () => {
    if (!next) return;
    setBusy("momo");
    const res = await createInstallmentMomoCharge(plan.id, next.part_number);
    setBusy(null);
    if (!res.ok || !res.authorization_url) {
      return showToast(res.message || "Could not start MoMo payment");
    }
    Linking.openURL(res.authorization_url);
  };

  const doPause = async () => {
    setBusy("pause");
    const res = await pauseInstallmentPlan(plan.id);
    setBusy(null);
    if (!res.ok) return showToast(res.message || "Pause failed");
    showToast("Plan paused for 14 days");
    onChanged();
  };

  const doCancel = async () => {
    setBusy("cancel");
    const res = await cancelInstallmentPlan(plan.id);
    setBusy(null);
    if (!res.ok) return showToast(res.message || "Cancel failed");
    showToast(
      res.refund
        ? `Cancelled - ${thin(res.refund)} XAF refunded to your wallet`
        : "Plan cancelled",
    );
    onChanged();
    onClose();
  };

  return (
    <Sheet visible onClose={onClose} title="Plan details">
      <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
        {toast ? (
          <View style={styles.toastBox}>
            <Text style={{ color: "#fff", fontSize: 14 }}>{toast}</Text>
          </View>
        ) : null}

        {/* item */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          {items[0]?.image_url ? (
            <Image
              source={{ uri: mediaAsset(items[0].image_url!, "thumb") }}
              style={styles.planThumb}
              contentFit="cover"
            />
          ) : (
            <View style={[styles.planThumb, { backgroundColor: INSET }]} />
          )}
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={styles.planTitle} numberOfLines={1}>
              {items[0]?.title ?? "Pay Small Small plan"}
              {items.length > 1 ? ` +${items.length - 1} more` : ""}
            </Text>
            <Text style={styles.planSub}>
              {plan.parts_count} parts · every {plan.interval_days} days
              {paused ? " · paused" : ""}
            </Text>
          </View>
        </View>

        {/* progress */}
        <View style={{ marginTop: 16 }}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${pct}%` }]} />
          </View>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              marginTop: 6,
            }}
          >
            <Text style={{ fontSize: 13, color: MUTED2 }}>{pct}% paid</Text>
            <Text style={{ fontSize: 13, fontWeight: "500", color: TEXT }}>
              {thin(paid)} / {thin(total)} XAF
            </Text>
          </View>
        </View>

        {/* next payment */}
        {next ? (
          <View style={[styles.nextBox, { backgroundColor: INSET }]}>
            <Text style={{ fontSize: 15, fontWeight: "500", color: TEXT }}>
              Part {next.part_number} of {plan.parts_count}
            </Text>
            <Text style={{ fontSize: 13, color: MUTED2, marginTop: 2 }}>
              {thin(num(next.amount))} XAF · due {fmtShort(next.due_at)}
              {isOverdue(next) ? " (overdue)" : ""}
            </Text>
            <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
              <Pressable
                disabled={
                  !!busy ||
                  walletBalance == null ||
                  walletBalance < num(next.amount)
                }
                onPress={payWallet}
                style={({ pressed }) => [
                  styles.payBtn,
                  { backgroundColor: BRAND, opacity: pressed ? 0.85 : 1 },
                  (!!busy ||
                    walletBalance == null ||
                    walletBalance < num(next.amount)) && { opacity: 0.4 },
                ]}
              >
                {busy === "wallet" ? (
                  <ActivityIndicator color="#fff" size="small" />
                ) : (
                  <Text style={{ color: "#fff", fontSize: 14, fontWeight: "600" }}>
                    Pay with Wallet
                  </Text>
                )}
              </Pressable>
              <Pressable
                disabled={!!busy}
                onPress={payMomo}
                style={({ pressed }) => [
                  styles.payBtn,
                  {
                    backgroundColor: "#fff",
                    opacity: pressed ? 0.85 : busy ? 0.5 : 1,
                  },
                ]}
              >
                {busy === "momo" ? (
                  <ActivityIndicator color={BRAND} size="small" />
                ) : (
                  <Text style={{ color: TEXT, fontSize: 14, fontWeight: "600" }}>
                    Pay with MoMo
                  </Text>
                )}
              </Pressable>
            </View>
            {walletBalance != null && walletBalance < num(next.amount) ? (
              <Text style={{ fontSize: 12, color: "#B45309", marginTop: 8 }}>
                Wallet balance too low - top up or pay via MoMo.
              </Text>
            ) : null}
          </View>
        ) : null}

        {/* schedule */}
        <View style={{ marginTop: 16 }}>
          <Text style={{ fontSize: 14, fontWeight: "600", color: TEXT, marginBottom: 4 }}>
            Schedule
          </Text>
          {payments.map((p) => (
            <View
              key={p.id}
              style={[styles.schedRow, { borderBottomColor: LINE }]}
            >
              <Text style={{ fontSize: 14, color: TEXT }}>
                Part {p.part_number} · {thin(num(p.amount))} XAF
              </Text>
              <Text
                style={{
                  fontSize: 13,
                  color:
                    p.status === "paid"
                      ? GREEN
                      : isOverdue(p)
                        ? DANGER
                        : MUTED2,
                }}
              >
                {p.status === "paid"
                  ? "Paid"
                  : p.status === "void"
                    ? "Cancelled"
                    : p.status === "failed"
                      ? "Failed"
                      : isOverdue(p)
                        ? "Overdue"
                        : "Pending"}
                {p.method === "notchpay"
                  ? " · MoMo"
                  : p.method
                    ? ` · ${p.method}`
                    : ""}
              </Text>
            </View>
          ))}
        </View>

        {/* actions */}
        <View style={{ flexDirection: "row", gap: 8, marginTop: 16 }}>
          {!paused && plan.status === "active" ? (
            <Pressable
              disabled={!!busy}
              onPress={doPause}
              style={({ pressed }) => [
                styles.actionBtn,
                { backgroundColor: INSET, opacity: pressed ? 0.7 : busy ? 0.4 : 1 },
              ]}
            >
              <Text style={{ fontSize: 13, fontWeight: "600", color: TEXT }}>
                Pause 14 days
              </Text>
            </Pressable>
          ) : null}
          {plan.status === "active" ? (
            <Pressable
              disabled={!!busy}
              onPress={doCancel}
              style={({ pressed }) => [
                styles.actionBtn,
                {
                  backgroundColor: "#FEE2E2",
                  marginLeft: "auto",
                  opacity: pressed ? 0.7 : busy ? 0.4 : 1,
                },
              ]}
            >
              <Text style={{ fontSize: 13, fontWeight: "600", color: "#B91C1C" }}>
                Cancel plan
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Sheet>
  );
};

/* ---------- simple list sheet ---------- */
const PlanListSheet = ({
  visible,
  onClose,
  title,
  plans,
  emptyText,
  onOpenPlan,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  plans: InstallmentPlan[];
  emptyText: string;
  onOpenPlan: (p: InstallmentPlan) => void;
}) => (
  <Sheet visible={visible} onClose={onClose} title={title}>
    <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
      {plans.length === 0 ? (
        <Text style={{ textAlign: "center", fontSize: 14, color: MUTED2, paddingVertical: 32 }}>
          {emptyText}
        </Text>
      ) : (
        plans.map((p) => {
          const items = planItems(p);
          const total = num(p.total_amount);
          const paid = num(p.amount_paid);
          return (
            <Pressable
              key={p.id}
              onPress={() => onOpenPlan(p)}
              style={({ pressed }) => [
                styles.listRow,
                { backgroundColor: pressed ? "rgba(240,240,243,0.5)" : "transparent" },
              ]}
            >
              {items[0]?.image_url ? (
                <Image
                  source={{ uri: mediaAsset(items[0].image_url!, "thumb") }}
                  style={styles.listThumb}
                  contentFit="cover"
                />
              ) : (
                <View style={[styles.listThumb, { backgroundColor: INSET }]} />
              )}
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={styles.listTitle} numberOfLines={1}>
                  {items[0]?.title ?? "Plan"}
                  {items.length > 1 ? ` +${items.length - 1}` : ""}
                </Text>
                <Text style={{ fontSize: 13, color: MUTED2 }}>
                  {thin(total)} XAF · {p.parts_count} parts
                </Text>
              </View>
              <Text
                style={{
                  fontSize: 13,
                  fontWeight: "500",
                  color:
                    p.status === "active"
                      ? BRAND
                      : p.status === "completed"
                        ? GREEN
                        : MUTED2,
                }}
              >
                {p.status === "active"
                  ? `${Math.round((paid / (total || 1)) * 100)}%`
                  : p.status === "completed"
                    ? "Done"
                    : p.status === "cancelled"
                      ? "Cancelled"
                      : "Expired"}
              </Text>
              <Chevron size={18} />
            </Pressable>
          );
        })
      )}
    </View>
  </Sheet>
);

/* ---------- FAQ / docs ---------- */
const FAQS: { q: string; a: string }[] = [
  {
    q: "How does Pay Small Small work?",
    a: "At checkout, choose Pay Small Small on an eligible item and pick how many parts to split it into. You pay the first part right away and the item is reserved for you. It ships once every part is paid.",
  },
  {
    q: "How do I pay each part?",
    a: "Each installment can be paid with your Hybreed Wallet or Mobile Money (MoMo) - you choose each time. We remind you before every due date.",
  },
  {
    q: "What are the limits?",
    a: `You can have up to 3 active plans and ${thin(MAX_OUTSTANDING_XAF)} XAF total outstanding at a time.`,
  },
  {
    q: "What happens if I cancel?",
    a: "You get back everything you paid minus a cancellation fee that covers the seller's costs and platform processing. The fee grows slightly the more parts you have already paid, and you have a 3-day grace period on overdue payments before a plan can expire.",
  },
  {
    q: "Can I pause a plan?",
    a: "Yes - you can pause an active plan for 14 days from its detail sheet. Payments resume after the pause.",
  },
];

const TextSheet = ({
  visible,
  onClose,
  title,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) => (
  <Sheet visible={visible} onClose={onClose} title={title}>
    <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>{children}</View>
  </Sheet>
);

/* ---------- FAQ sheet ---------- */
const FAQ_POINTS: { icon: "split" | "pay" | "ship"; text: string }[] = [
  {
    icon: "split",
    text: "Split the price of eligible items into small parts instead of paying everything at once.",
  },
  {
    icon: "pay",
    text: "Pay each part with your Hybreed Wallet or Mobile Money - you choose every time.",
  },
  {
    icon: "ship",
    text: "Your item stays reserved for you and ships once the final part is paid.",
  },
];

const pointIconPaths: Record<string, string> = {
  split: "M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5M3 17.5l9 5 9-5",
  pay: "M20 7H4a2 2 0 0 1 0-4h13a2 2 0 0 1 2 2v2M4 5v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2M16 13h.01",
  ship: "M21 8l-9-5-9 5v8l9 5 9-5V8zM3 8l9 5 9-5M12 13v8",
};

const PointIcon = ({ kind }: { kind: string }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" {...strokeIcon}>
    <Path
      d={pointIconPaths[kind]}
      stroke={BRAND}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);

const FaqSheet = ({
  visible,
  onClose,
}: {
  visible: boolean;
  onClose: () => void;
}) => {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      bare
      footer={
        <Pressable
          onPress={onClose}
          style={({ pressed }) => [
            faq.gotIt,
            { opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <Text style={faq.gotItText}>Got It</Text>
        </Pressable>
      }
    >
      {/* card 1 - hero image + intro */}
      <View style={faq.cardTop}>
        <Image
          source={require("../../assets/img/faq-header.jpg")}
          style={faq.cardImage}
          contentFit="cover"
        />
        <Pressable
          onPress={onClose}
          hitSlop={8}
          style={faq.closeBtn}
          accessibilityLabel="Close"
        >
          <Svg width={14} height={14} viewBox="0 0 24 24">
            <Path
              d="M6 6l12 12M18 6L6 18"
              stroke={TEXT}
              strokeWidth={2.6}
              strokeLinecap="round"
              fill="none"
            />
          </Svg>
        </Pressable>
        <View style={faq.cardBody}>
          <Text style={faq.heading}>
            What does it mean to Pay In Installments
          </Text>
          {FAQ_POINTS.map((p) => (
            <View key={p.icon} style={faq.pointRow}>
              <PointIcon kind={p.icon} />
              <Text style={faq.pointText}>{p.text}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* card 2 - FAQ accordions */}
      <View style={faq.cardFaq}>
        <Text style={faq.faqTitle}>FAQ</Text>
        {FAQS.map((f, i) => {
          const isOpen = open === i;
          return (
            <View key={f.q}>
              <Pressable
                onPress={() => setOpen(isOpen ? null : i)}
                style={({ pressed }) => [
                  faq.accordionRow,
                  pressed && { backgroundColor: "rgba(255,255,255,0.5)" },
                ]}
              >
                <Text style={faq.accordionQ}>{f.q}</Text>
                <View
                  style={[
                    faq.chevronWrap,
                    isOpen && { transform: [{ rotate: "90deg" }] },
                  ]}
                >
                  <Chevron size={18} />
                </View>
              </Pressable>
              {isOpen ? <Text style={faq.accordionA}>{f.a}</Text> : null}
            </View>
          );
        })}
      </View>
    </Sheet>
  );
};

const faq = StyleSheet.create({
  cardTop: {
    backgroundColor: INSET,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
  },
  cardImage: { width: "100%", height: 150 },
  cardBody: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 20 },
  heading: {
    fontSize: 18,
    fontWeight: "600",
    color: TEXT,
    lineHeight: 24,
  },
  pointRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginTop: 14,
  },
  pointText: { flex: 1, fontSize: 14, lineHeight: 20, color: MUTED },
  cardFaq: {
    flexGrow: 1,
    marginTop: 12,
    backgroundColor: INSET,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  gotIt: {
    marginHorizontal: 16,
    marginTop: 12,
    height: 54,
    borderRadius: 14,
    backgroundColor: BRAND,
    alignItems: "center",
    justifyContent: "center",
  },
  gotItText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  closeBtn: {
    position: "absolute",
    top: 12,
    right: 12,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
    elevation: 2,
  },
  faqTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: TEXT,
    paddingVertical: 10,
  },
  accordionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    minHeight: 52,
    paddingVertical: 10,
  },
  accordionQ: { flex: 1, fontSize: 15, fontWeight: "500", color: TEXT },
  chevronWrap: { transform: [{ rotate: "0deg" }] },
  accordionA: {
    fontSize: 14,
    lineHeight: 20,
    color: MUTED,
    paddingBottom: 12,
    paddingRight: 28,
  },
});

const TAB_ITEMS = [
  { name: "index", route: "/(tabs)" },
  { name: "catalog", route: "/(tabs)/catalog" },
  { name: "wallet", route: "/(tabs)/wallet" },
  { name: "cart", route: "/(tabs)/cart" },
  { name: "profile", route: "/(tabs)/profile" },
] as const;

/* ---------- main screen ---------- */
export default function InstallmentsScreen() {
  const insets = useSafeAreaInsets();
  const { itemCount } = useCart();
  const [plans, setPlans] = useState<InstallmentPlan[] | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [planSheet, setPlanSheet] = useState<InstallmentPlan | null>(null);
  const [sheet, setSheet] = useState<"plans" | "history" | "faq" | "docs" | null>(null);
  const [viewportH, setViewportH] = useState(0);
  const [heroH, setHeroH] = useState(0);

  const [gateOpen, setGateOpen] = useState(false);

  const load = useCallback(async () => {
    if (!(await getAuthToken())) {
      setPlans([]);
      setGateOpen(true);
      return;
    }
    const [p, w] = await Promise.all([
      listInstallmentPlans(),
      getWalletStatement(),
    ]);
    setPlans(p);
    setWalletBalance(w?.balance ?? null);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      // confirm any pending NotchPay charges when returning from MoMo
      (async () => {
        const list = await listInstallmentPlans();
        for (const plan of list) {
          if (plan.status !== "active") continue;
          for (const p of plan.payments ?? []) {
            if (
              p.status === "pending" &&
              p.method === "notchpay" &&
              p.provider_reference
            ) {
              await confirmInstallmentMomo(plan.id, p.provider_reference);
            }
          }
        }
      })();
    }, [load])
  );

  const active = useMemo(
    () => (plans ?? []).filter((p) => p.status === "active"),
    [plans]
  );
  const history = useMemo(
    () =>
      (plans ?? [])
        .filter((p) => p.status !== "active")
        .sort(
          (a, b) =>
            new Date(b.started_at).getTime() - new Date(a.started_at).getTime()
        ),
    [plans]
  );

  const nextPay = useMemo(() => {
    let best: { plan: InstallmentPlan; pay: InstallmentPayment } | null = null;
    for (const plan of active) {
      for (const pay of plan.payments ?? []) {
        if (pay.status !== "pending" && pay.status !== "failed") continue;
        if (
          !best ||
          new Date(pay.due_at).getTime() < new Date(best.pay.due_at).getTime()
        ) {
          best = { plan, pay };
        }
      }
    }
    return best;
  }, [active]);
  const nextOverdue = nextPay ? isOverdue(nextPay.pay) : false;

  const openPlan = (p: InstallmentPlan) => {
    setSheet(null);
    setPlanSheet(p);
  };

  const statusCard = (() => {
    if (nextPay) {
      const amt = thin(num(nextPay.pay.amount));
      if (nextOverdue) {
        return {
          kind: "alert" as const,
          title: `Payment overdue: ${amt} XAF`,
          desc: "Pay now to keep your plan",
          btn: "Pay now",
          btnBg: DANGER,
          btnFg: "#fff",
          action: () => openPlan(nextPay.plan),
        };
      }
      return {
        kind: "clock" as const,
        title: `Next payment: ${amt} XAF`,
        desc: `Due on ${fmtDate(nextPay.pay.due_at)}`,
        btn: "Pay now",
        btnBg: BRAND,
        btnFg: "#fff",
        action: () => openPlan(nextPay.plan),
      };
    }
    if (active.length > 0) {
      return {
        kind: "check" as const,
        title: "No upcoming payments",
        desc: "Pay Small Small. Your upcoming payment will appear here",
        btn: "Shop Now",
        btnBg: INSET,
        btnFg: TEXT,
        action: () => router.push("/(tabs)"),
      };
    }
    return {
      kind: "info" as const,
      title: "Pay Small Small isn't active yet",
      desc: "Split eligible purchases into parts at checkout",
      btn: "Start shopping",
      btnBg: BRAND,
      btnFg: "#fff",
      action: () => router.push("/(tabs)/catalog"),
    };
  })();

  const historyStatus = (p: InstallmentPlan) => {
    if (p.status === "completed") return { label: "Completed", color: GREEN };
    if (p.status === "cancelled") return { label: "Cancelled", color: MUTED2 };
    return { label: "Expired", color: AMBER };
  };

  const renderHistoryRow = (p: InstallmentPlan) => {
    const items = planItems(p);
    const paidCount = (p.payments ?? []).filter((x) => x.status === "paid").length;
    const st = historyStatus(p);
    return (
      <Pressable
        key={p.id}
        onPress={() => openPlan(p)}
        style={({ pressed }) => [
          styles.historyRow,
          pressed && { opacity: 0.85 },
        ]}
      >
        {items[0]?.image_url ? (
          <Image
            source={{ uri: mediaAsset(items[0].image_url!, "thumb") }}
            style={styles.historyThumb}
            contentFit="cover"
          />
        ) : (
          <View style={[styles.historyThumb, { backgroundColor: INSET }]} />
        )}
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.historyTitle} numberOfLines={1}>
            {items[0]?.title ?? "Pay Small Small plan"}
          </Text>
          <Text style={{ fontSize: 14, color: MUTED, marginTop: 2 }}>
            {paidCount} of {p.parts_count} payments
          </Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={{ fontSize: 17, fontWeight: "600", color: TEXT }}>
            {thin(num(p.total_amount))} XAF
          </Text>
          <Text style={{ fontSize: 13, color: st.color, marginTop: 2 }}>
            {st.label}
          </Text>
        </View>
      </Pressable>
    );
  };

  const headerColor = scrolled ? TEXT : "#fff";

  return (
    <View style={{ flex: 1, backgroundColor: HERO_FROM }}>
      {/* white underlay so bottom overscroll shows sheet colour, not hero blue */}
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: Math.max(320, (viewportH || 700) * 0.65),
          backgroundColor: "#fff",
        }}
      />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
        onScroll={(e) => setScrolled(e.nativeEvent.contentOffset.y > 8)}
        scrollEventThrottle={16}
        onLayout={(e) => setViewportH(e.nativeEvent.layout.height)}
      >
        {/* B - hero */}
        <View
          style={styles.hero}
          onLayout={(e) => setHeroH(e.nativeEvent.layout.height)}
        >
          <CssGradient
            angle={180}
            stops={[
              { offset: 0, color: HERO_FROM },
              { offset: 1, color: HERO_TO },
            ]}
            style={StyleSheet.absoluteFill}
          />
          <View
            style={{
              paddingTop: insets.top + 44 + 61,
              alignItems: "center",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
              <Text style={styles.heroAmount}>{thin(MAX_OUTSTANDING_XAF)}</Text>
              <Text style={styles.heroCur}>XAF</Text>
            </View>
            <Text style={styles.heroCaption}>Maximum Pay Small Small limit</Text>
            <View style={{ height: 88 }} />
          </View>

          {/* C - status card */}
          <View style={styles.statusCard}>
            {plans === null ? (
              <View style={{ paddingHorizontal: 5, paddingTop: 5, gap: 10 }}>
                <SkeletonBox style={{ width: "60%", height: 18 }} />
                <SkeletonBox style={{ width: "85%", height: 13 }} />
                <SkeletonBox
                  style={{ width: "100%", height: 52, borderRadius: 14 }}
                />
              </View>
            ) : (
              <>
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 14, paddingHorizontal: 5, paddingTop: 5 }}>
                  <Badge kind={statusCard.kind} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.statusTitle}>{statusCard.title}</Text>
                    <Text style={styles.statusDesc} numberOfLines={2}>
                      {statusCard.desc}
                    </Text>
                  </View>
                </View>
                <Pressable
                  onPress={statusCard.action}
                  style={({ pressed }) => [
                    styles.statusBtn,
                    { backgroundColor: statusCard.btnBg, opacity: pressed ? 0.9 : 1 },
                  ]}
                >
                  <Text style={{ fontSize: 18, fontWeight: "500", color: statusCard.btnFg }}>
                    {statusCard.btn}
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        </View>

        {/* D - white sheet */}
        <View style={[styles.sheet, { minHeight: Math.max(0, viewportH - heroH) }]}>
          {/* D1 - action tiles */}
          <View style={{ flexDirection: "row", justifyContent: "center" }}>
            <Pressable
              onPress={() => setSheet("plans")}
              style={({ pressed }) => [
                styles.tile,
                pressed && { transform: [{ scale: 0.96 }] },
              ]}
            >
              <View style={styles.tileIcon}>
                <Image
                  source={require("../../assets/img/profile/pay-small-small.png")}
                  style={{ width: 30, height: 30 }}
                  contentFit="contain"
                />
              </View>
              <Text style={styles.tileLabel}>Active plans</Text>
            </Pressable>
          </View>

          {/* D3 - history */}
          <View style={{ marginTop: 21, paddingHorizontal: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Text style={styles.sectionTitle}>History</Text>
              {history.length > 0 ? (
                <Pressable onPress={() => setSheet("history")} hitSlop={8}>
                  <Text style={{ fontSize: 14, fontWeight: "500", color: BRAND }}>All</Text>
                </Pressable>
              ) : null}
            </View>
            {plans === null ? (
              <View style={{ marginTop: 12, gap: 4 }}>
                {[0, 1].map(i => (
                  <View
                    key={i}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 12,
                      paddingVertical: 10,
                    }}
                  >
                    <SkeletonBox
                      style={{ width: 48, height: 48, borderRadius: 10 }}
                    />
                    <View style={{ flex: 1, gap: 6 }}>
                      <SkeletonBox style={{ width: "70%", height: 14 }} />
                      <SkeletonBox style={{ width: "45%", height: 12 }} />
                    </View>
                  </View>
                ))}
              </View>
            ) : history.length === 0 ? (
              <View style={{ marginTop: 26, alignItems: "center" }}>
                <Image
                  source={require("../../assets/img/history-empty.png")}
                  style={{ width: 52, height: 52 }}
                  contentFit="contain"
                />
                <Text style={styles.historyEmptyText}>
                  Your Pay Small Small history will appear here
                </Text>
              </View>
            ) : (
              <View style={{ marginTop: 12, gap: 4 }}>
                {history.slice(0, 5).map(renderHistoryRow)}
              </View>
            )}
          </View>

          {/* D4 - more list */}
          <View style={{ marginTop: 21 }}>
            <Text style={[styles.sectionTitle, { paddingHorizontal: 16 }]}>
              More
            </Text>
            <View style={{ marginTop: 12 }}>
              {(
                [
                  { label: "FAQ", icon: iconPaths.faq, onPress: () => setSheet("faq") },
                  {
                    label: "Support",
                    icon: iconPaths.support,
                    onPress: () =>
                      Linking.openURL("https://wa.me/237654146237"),
                  },
                  { label: "Documents", icon: iconPaths.docs, onPress: () => setSheet("docs") },
                ] as const
              ).map((row, i) => (
                <View key={row.label}>
                  {i > 0 ? <View style={styles.moreDivider} /> : null}
                  <Pressable
                    onPress={row.onPress}
                    style={({ pressed }) => [
                      styles.moreRow,
                      pressed && { backgroundColor: "rgba(240,240,243,0.5)" },
                    ]}
                  >
                    <OutlineIcon d={row.icon} />
                    <Text style={styles.moreLabel}>{row.label}</Text>
                    <Chevron size={20} />
                  </Pressable>
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* E - bottom nav (same look as WebTabBar, Profile active) */}
      <View style={[styles.tabNav, { paddingBottom: insets.bottom }]}>
        <View style={styles.tabRow}>
          {TAB_ITEMS.map((item) => {
            const focused = item.name === "profile";
            const color = focused ? "#2563EB" : "#6B7280";
            const Icon = TAB_ICONS[item.name] ?? TAB_ICONS.profile;
            const badge = item.name === "cart" ? itemCount : item.name === "profile" ? 1 : 0;
            return (
              <Pressable
                key={item.name}
                onPress={() => router.push(item.route)}
                style={({ pressed }) => [
                  styles.tabItem,
                  pressed && { opacity: 0.8, transform: [{ scale: 0.92 }] },
                ]}
                accessibilityRole="button"
                accessibilityLabel={item.name}
              >
                <View style={styles.tabIconWrap}>
                  <Icon color={color} active={focused} />
                  {badge > 0 ? (
                    <View style={styles.tabBadge}>
                      <Text style={styles.tabBadgeText}>
                        {badge > 9 ? "9+" : badge}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* A - header overlay */}
      <View
        pointerEvents="box-none"
        style={[
          styles.header,
          { paddingTop: insets.top },
          scrolled && {
            backgroundColor: "#fff",
            borderBottomLeftRadius: 28,
            borderBottomRightRadius: 28,
          },
        ]}
      >
        <View style={styles.headerInner}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.push("/(tabs)/profile"))}
            hitSlop={8}
            style={[styles.headerBtn, styles.headerBack]}
          >
            <BackIcon color={headerColor} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: headerColor }]}>
            Pay Small Small
          </Text>
          <View style={[styles.headerBtn, styles.headerSpacer]} />
        </View>
      </View>

      {/* sheets */}
      <PlanSheet
        plan={planSheet}
        onClose={() => setPlanSheet(null)}
        onChanged={() => {
          load();
          setPlanSheet(null);
        }}
        walletBalance={walletBalance}
      />
      <PlanListSheet
        visible={sheet === "plans"}
        onClose={() => setSheet(null)}
        title="Active plans"
        plans={active}
        emptyText="No active plans - split an eligible purchase at checkout."
        onOpenPlan={openPlan}
      />
      <PlanListSheet
        visible={sheet === "history"}
        onClose={() => setSheet(null)}
        title="History"
        plans={history}
        emptyText="No history yet."
        onOpenPlan={openPlan}
      />
      <FaqSheet visible={sheet === "faq"} onClose={() => setSheet(null)} />
      <TextSheet visible={sheet === "docs"} onClose={() => setSheet(null)} title="Documents">
        <Text style={styles.faqA}>
          Pay Small Small is Hybreed’s installment plan. Items paid in parts stay
          reserved for you and ship after the final part is paid. You can cancel
          an active plan at any time - your refund is the total you paid minus a
          cancellation fee that covers seller compensation and platform
          processing. Overdue payments get a 3-day grace period before the plan
          can expire.
        </Text>
        <Text style={[styles.faqA, { marginTop: 12 }]}>
          Questions? Use Support to chat with our team on WhatsApp.
        </Text>
      </TextSheet>
      <WhatsAppGate
        visible={gateOpen}
        reason="Pay Small Small is credit - it needs your name and WhatsApp number to open a plan."
        onClose={() => setGateOpen(false)}
        onDone={() => {
          setGateOpen(false);
          load();
        }}
      />
    </View>
  );
}

/* ---------- styles ---------- */
const styles = StyleSheet.create({
  hero: {
    paddingBottom: 185,
  },
  heroAmount: {
    fontSize: 56,
    fontWeight: "400",
    lineHeight: 64,
    letterSpacing: -1,
    color: "#fff",
  },
  heroCur: {
    fontSize: 28,
    fontWeight: "400",
    color: "#fff",
  },
  heroCaption: {
    marginTop: 8,
    fontSize: 18,
    color: "#fff",
  },
  statusCard: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 17,
    backgroundColor: "#fff",
    borderRadius: 28,
    padding: 12,
  },
  statusTitle: { fontSize: 18, fontWeight: "500", color: TEXT },
  statusDesc: { fontSize: 15, lineHeight: 17, color: MUTED, marginTop: 4 },
  statusBtn: {
    marginTop: 10,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
  },
  sheet: {
    flexGrow: 1,
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingTop: 40,
    paddingBottom: 24,
  },
  tile: { alignItems: "center" },
  tileIcon: {
    width: 55,
    height: 55,
    borderRadius: 20,
    backgroundColor: INSET,
    alignItems: "center",
    justifyContent: "center",
  },
  tileLabel: {
    marginTop: 8,
    fontSize: 16,
    fontWeight: "500",
    lineHeight: 18,
    color: TEXT,
    maxWidth: 110,
    textAlign: "center",
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "600",
    lineHeight: 26,
    color: TEXT,
  },
  historyEmptyText: {
    marginTop: 11,
    fontSize: 17,
    lineHeight: 20,
    color: MUTED2,
    maxWidth: 240,
    textAlign: "center",
  },
  historyRow: {
    height: 64,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  historyThumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: INSET,
  },
  historyTitle: { fontSize: 17, fontWeight: "500", color: TEXT },
  moreDivider: {
    height: 1,
    backgroundColor: LINE,
    marginLeft: 56,
    marginRight: 16,
  },
  moreRow: {
    height: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 17,
    paddingHorizontal: 16,
  },
  moreLabel: { flex: 1, fontSize: 20, color: TEXT },
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 50,
  },
  headerInner: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  headerBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerBack: { position: "absolute", left: 0 },
  headerSpacer: { position: "absolute", right: 0 },
  headerTitle: {
    fontSize: 20,
    fontWeight: "500",
  },
  tabNav: {
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.08)",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: -2 },
    shadowRadius: 12,
    shadowOpacity: 0.06,
    elevation: 6,
  },
  tabRow: {
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "space-around",
    height: 56,
  },
  tabItem: {
    flex: 1,
    minWidth: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  tabIconWrap: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  tabBadge: {
    position: "absolute",
    top: 4,
    right: -8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#EF4444",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  tabBadgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
    lineHeight: 14,
  },
  sheetRoot: { flex: 1, justifyContent: "flex-end" },
  sheetScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheetPanel: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    maxHeight: "92%",
  },
  dragHandleStraddle: {
    position: "absolute",
    top: -11,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 5,
    elevation: 5,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 999,
    backgroundColor: "#D9D9E0",
    alignSelf: "center",
    marginTop: 10,
    marginBottom: 4,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "600",
    textAlign: "center",
    color: TEXT,
    paddingBottom: 12,
  },
  planThumb: { width: 56, height: 56, borderRadius: 12, backgroundColor: INSET },
  planTitle: { fontSize: 16, fontWeight: "600", color: TEXT },
  planSub: { fontSize: 13, color: MUTED2, marginTop: 2 },
  progressTrack: { height: 8, borderRadius: 999, backgroundColor: INSET, overflow: "hidden" },
  progressFill: { height: "100%", borderRadius: 999, backgroundColor: BRAND },
  nextBox: { marginTop: 16, borderRadius: 16, padding: 14 },
  payBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  schedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  actionBtn: {
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  listRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
  },
  listThumb: { width: 44, height: 44, borderRadius: 8, backgroundColor: INSET },
  listTitle: { fontSize: 15, fontWeight: "500", color: TEXT },
  faqItem: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: LINE },
  faqQ: { fontSize: 15, fontWeight: "500", color: TEXT },
  faqA: { fontSize: 14, lineHeight: 20, color: MUTED, marginTop: 4 },
  toastBox: {
    marginBottom: 12,
    borderRadius: 16,
    backgroundColor: "#1F1F23",
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
});
