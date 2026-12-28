import { useRouter } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  createAnimatedComponent,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, {
  Circle,
  Defs,
  G,
  Path,
  Pattern,
  Polyline,
  Rect,
} from "react-native-svg";
import { CssGradient } from "../../components/CssGradient";
import { SkeletonBox } from "../../components/Skeleton";
import { TopUpSheet } from "../../components/TopUpSheet";
import { languageTag, useT, type TranslationKey } from "../../lib/i18n";
import { RedeemSheet } from "../../components/RedeemSheet";
import { WhatsAppGate } from "../../components/WhatsAppGate";
import {
  formatXaf,
  getEscrow,
  getWalletStatement,
  listInstallmentPlans,
  num,
} from "../../lib/data";
import { getAuthToken } from "../../lib/api";

const shortDate = (iso: string) => {
  const d = new Date(iso);
  return new Intl.DateTimeFormat(languageTag(), {
    day: "numeric",
    month: "short",
  }).format(d);
};

const monthlySpend = (entries?: { amount: number; created_at: string }[]) => {
  const now = new Date();
  return (entries ?? []).reduce((sum, e) => {
    const d = new Date(e.created_at);
    return e.amount < 0 &&
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth()
      ? sum + Math.abs(e.amount)
      : sum;
  }, 0);
};

const qrIcon = require("../../../assets/img/profile/qr-ghost.png");

const strokeIcon = {
  fill: "none",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const icon = (d: string, s = 20, c = "currentColor", sw = 1.75) => (
  <Svg width={s} height={s} viewBox="0 0 24 24" stroke={c} {...strokeIcon}>
    <Path d={d} strokeWidth={sw} />
  </Svg>
);

const IC = {
  dots: "M5 12h.01M12 12h.01M19 12h.01",
  qr: "M3 7V4h3M17 4h3v3M21 17v3h-3M7 20H4v-3M7 7h3v3H7zM14 7h3v3h-3zM7 14h3v3H7zM14 14h3v3h-3z",
  pie: "M21.2 15.9A10 10 0 1 1 8 2.8M22 12A10 10 0 0 0 12 2v10z",
  wallet:
    "M20 7H4a2 2 0 0 1 0-4h13a2 2 0 0 1 2 2v2M4 5v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2",
  swap: "M17 3l4 4-4 4M21 7H9M7 21l-4-4 4-4M3 17h12",
  plus: "M12 5v14M5 12h14",
  card: "M2 8.5A2.5 2.5 0 0 1 4.5 6h15A2.5 2.5 0 0 1 22 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 17.5zM2 10h20",
  chest: "M3 9l7-5 7 5v11H3zM7 9v6a5 5 0 0 0 10 0V9",
  loan: "M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z",
  clover:
    "M9 9a3 3 0 1 1 0-.01M15 9a3 3 0 1 0 0 .01M9 15a3 3 0 1 0 0 .01M15 15a3 3 0 1 1 0-.01",
  ticket:
    "M3 9V7a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a3 3 0 0 0 0 6v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a3 3 0 0 0 0-6z",
};

const BellIcon = () => (
  <Svg width={28} height={28} viewBox="0 0 24 24" stroke="#1F1F23" {...strokeIcon}>
    <Path
      d="M6.3 16.5c-.7-.7-.9-1.4-.9-2.3 0-1.3.3-2.6.7-3.8 1.1-2.6 3.1-4 4.65-4.45a1.25 1.25 0 0 1 2.5 0c1.55.45 3.55 1.85 4.65 4.45.4 1.2.7 2.5.7 3.8 0 .9-.2 1.6-.9 2.3H6.3z"
      strokeWidth={2}
    />
    <Circle cx={12} cy={19.9} r={1.3} fill="#1F1F23" stroke="none" />
  </Svg>
);
const DotsIcon = () => icon(IC.dots, 28, "#1F1F23");
const CardIcon = () => icon(IC.card, 24, "#fff");

const BrandMark = ({ h }: { h: number }) => (
  <Image
    source={require("../../../assets/img/profile/brand-mark.png")}
    style={{ height: h, width: (h * 1066) / 636, resizeMode: "contain" }}
  />
);

const tile = {
  backgroundColor: "#fff",
  borderRadius: 24,
};

const PROMOS = [
  {
    t: "wallet.promo1_t" as TranslationKey,
    s: "wallet.promo1_s" as TranslationKey,
    bg: "#DBEAFE",
    fg: "#1E3A8A",
    art: "vault",
  },
  {
    t: "wallet.promo2_t" as TranslationKey,
    s: "wallet.promo2_s" as TranslationKey,
    bg: "#DCF3E6",
    fg: "#0F3D26",
    art: "points",
  },
  {
    t: "wallet.promo3_t" as TranslationKey,
    s: "wallet.promo3_s" as TranslationKey,
    bg: "#FFF3E0",
    fg: "#3A2A12",
    art: "gauge",
  },
];

const CARD_ART: Record<string, any> = {
  vault: require("../../../assets/img/wallet/art-savings.png"),
  points: require("../../../assets/img/wallet/art-points.png"),
  gauge: require("../../../assets/img/wallet/art-pss.png"),
};

const GiftBag = ({ w = 70, h = 50 }: { w?: number; h?: number }) => (
  <Svg width={w} height={h} viewBox="0 0 76 55">
    <Rect x={8} y={14} width={58} height={41} rx={8} fill="#2563EB" />
    <G>
      <Path
        d="M28 14v-4a10 10 0 0 1 20 0v4"
        stroke="#1D4ED8"
        strokeWidth={4}
        fill="none"
      />
      <Path
        d="M50 8l1.6 4.4L56 14l-4.4 1.6L50 20l-1.6-4.4L44 14l4.4-1.6z"
        fill="#BFDBFE"
      />
    </G>
  </Svg>
);

const DISCOUNT_MESSAGES = [
  { l1: "wallet.msg1_l1" as TranslationKey, l2: "wallet.msg1_l2" as TranslationKey, pill: "2× pts" },
  { l1: "wallet.msg2_l1" as TranslationKey, l2: "=", pill: "100 XAF" },
  { l1: "wallet.msg3_l1" as TranslationKey, l2: "wallet.msg3_l2" as TranslationKey, pill: "+1,000" },
];

const AnimatedMsg = createAnimatedComponent(View as any);

// web: wmOut (0 -> 100% + fade) / wmIn (100% -> 0 + fade), .5s ease-in-out
const DiscountMsg = ({
  msg,
  mode,
}: {
  msg: (typeof DISCOUNT_MESSAGES)[number];
  mode: "in" | "out" | "none";
}) => {
  const t = useT();
  const ty = useSharedValue(mode === "in" ? 127 : 0);
  const op = useSharedValue(mode === "in" ? 0 : 1);
  useEffect(() => {
    if (mode === "none") return;
    const cfg = {
      duration: 500,
      easing: Easing.bezier(0.42, 0, 0.58, 1),
    };
    ty.value = withTiming(mode === "in" ? 0 : 127, cfg);
    op.value = withTiming(mode === "in" ? 1 : 0, cfg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: ty.value }],
    opacity: op.value,
  }));
  return (
    <AnimatedMsg style={[styles.discountInner, anim]} pointerEvents="none">
      <Text style={styles.discountL1}>{t(msg.l1)}</Text>
      <View style={styles.discountL2Row}>
        <Text style={styles.discountL2}>{msg.l2 === "=" ? "=" : t(msg.l2 as TranslationKey)}</Text>
        <View style={styles.discountPill}>
          <Text style={styles.discountPillText}>{msg.pill}</Text>
        </View>
      </View>
    </AnimatedMsg>
  );
};

const DotGrid = () => (
  <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
    <Defs>
      <Pattern
        id="wdots"
        x={0}
        y={0}
        width={14}
        height={14}
        patternUnits="userSpaceOnUse"
      >
        <Circle cx={1} cy={1} r={1} fill="rgba(255,255,255,0.08)" />
      </Pattern>
    </Defs>
    <Rect width="100%" height="100%" fill="url(#wdots)" />
  </Svg>
);

export default function WalletScreen() {
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [balance, setBalance] = useState(0);
  const [points, setPoints] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [monthSpend, setMonthSpend] = useState(0);
  const [escrow, setEscrow] = useState(0);
  const [debt, setDebt] = useState(0);
  const [nextDue, setNextDue] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [redeemOpen, setRedeemOpen] = useState(false);
  const [bonusClaimed, setBonusClaimed] = useState(false);
  const promoRef = useRef<ScrollViewInstance>(null);
  const promoIdxRef = useRef(0);
  const balRef = useRef<ScrollViewInstance>(null);
  const balX = useRef(0);
  const promoCardW = width - 48;
  const promoStep = promoCardW + 8;

  useEffect(() => {
    const t = setInterval(() => setTick(v => v + 1), 3000);
    return () => clearInterval(t);
  }, []);

  // subtle nudge so the balance strip reads as scrollable. Rules: first
  // nudge after ~8s on the page, then at most every 15s, capped at 4 —
  // and only while the strip is resting at its start.
  useEffect(() => {
    if (escrow <= 0 && debt <= 0) return;
    let nudges = 0;
    let stop = false;
    const nudge = () => {
      if (stop || balX.current > 8 || nudges >= 4) return;
      nudges += 1;
      balRef.current?.scrollTo({ x: 28, animated: true });
      setTimeout(() => {
        if (balX.current <= 40)
          balRef.current?.scrollTo({ x: 0, animated: true });
      }, 500);
    };
    const first = setTimeout(nudge, 8000);
    const t = setInterval(nudge, 15000);
    return () => {
      stop = true;
      clearTimeout(first);
      clearInterval(t);
    };
  }, [escrow > 0, debt > 0]);

  // auto-scroll promo carousel every 4s, looping
  useEffect(() => {
    const t = setInterval(() => {
      const next = (promoIdxRef.current + 1) % PROMOS.length;
      promoIdxRef.current = next;
      promoRef.current?.scrollTo({ x: next * promoStep, animated: true });
    }, 4000);
    return () => clearInterval(t);
  }, [promoStep]);

  const refreshDebt = () =>
    listInstallmentPlans().then(plans => {
      const active = plans.filter(p => p.status === "active");
      setDebt(
        active.reduce(
          (s, p) =>
            s + Math.max(0, num(p.total_amount) - num(p.amount_paid)),
          0,
        ),
      );
      const dues = active
        .map(p => p.next_due_at)
        .filter((d): d is string => !!d)
        .sort();
      setNextDue(dues[0] ?? null);
    });

  const refreshWallet = () =>
    Promise.all([
      getWalletStatement().then(w => {
        if (!w) return;
        setBalance(w.balance);
        setPoints(w.points);
        setMonthSpend(monthlySpend(w.entries));
        setBonusClaimed(w.first_topup_bonus_claimed);
      }),
      getEscrow().then(e => {
        if (e) setEscrow(e.total);
      }),
      refreshDebt(),
    ]).then(() => {});

  useEffect(() => {
    let alive = true;
    getWalletStatement().then(w => {
      if (!alive) return;
      setLoading(false);
      if (!w) return;
      setBalance(w.balance);
      setPoints(w.points);
      setMonthSpend(monthlySpend(w.entries));
      setBonusClaimed(w.first_topup_bonus_claimed);
    });
    getEscrow().then(e => {
      if (alive && e) setEscrow(e.total);
    });
    refreshDebt();
    return () => {
      alive = false;
    };
  }, []);

  const groupNum = (n: number) =>
    Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");

  return (
    <View style={styles.page}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top, paddingBottom: 100 },
        ]}
        showsVerticalScrollIndicator={false}
        onScroll={e => setScrolled(e.nativeEvent.contentOffset.y > 4)}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              refreshWallet().finally(() => setRefreshing(false));
            }}
            tintColor="#2563EB"
            colors={["#2563EB"]}
            progressBackgroundColor="#FFFFFF"
            progressViewOffset={insets.top + 44}
          />
        }
      >
        {/* extends the hero color into the pull-down bounce area */}
        <View
          style={{
            position: "absolute",
            top: -800,
            left: 0,
            right: 0,
            height: 800,
            backgroundColor: "#E6EDFB",
          }}
        />
        {/* B - hero panel */}
        <View style={styles.panel}>
          {/* B1 bento */}
          <View style={styles.bento}>
            {/* left column */}
            <View style={styles.col}>
              <View style={[tile, styles.discountCard]}>
                <Text style={styles.discountLabel} numberOfLines={1}>
                  {t("wallet.cashback", { count: groupNum(points) })}
                </Text>
                <Pressable
                  style={styles.discountBox}
                  onPress={() => setRedeemOpen(true)}
                >
                  <Image
                    source={require("../../../assets/img/wallet/carbon-texture.png")}
                    style={StyleSheet.absoluteFill}
                    resizeMode="cover"
                  />
                  {tick === 0 ? (
                    <DiscountMsg msg={DISCOUNT_MESSAGES[0]} mode="none" />
                  ) : (
                    <>
                      <DiscountMsg
                        key={`out-${tick}`}
                        msg={DISCOUNT_MESSAGES[((tick - 1) % 3 + 3) % 3]}
                        mode="out"
                      />
                      <DiscountMsg
                        key={`in-${tick}`}
                        msg={DISCOUNT_MESSAGES[((tick % 3) + 3) % 3]}
                        mode="in"
                      />
                    </>
                  )}
                </Pressable>
                <Pressable
                  style={styles.discountLink}
                  onPress={() => router.push("/my-hybreed")}
                >
                  <Text style={styles.discountLinkText} numberOfLines={1}>
                    {t("wallet.how_to_earn")}
                  </Text>
                  <Svg
                    width={16}
                    height={16}
                    viewBox="0 0 24 24"
                    stroke="#8A8A96"
                    {...strokeIcon}
                  >
                    <Polyline points="9 18 15 12 9 6" strokeWidth={2} />
                  </Svg>
                </Pressable>
              </View>
              <Pressable
                style={[tile, styles.getPill]}
                onPress={async () => {
                  if (!(await getAuthToken())) {
                    setGateOpen(true);
                    return;
                  }
                  if (bonusClaimed) setRedeemOpen(true);
                  else setTopUpOpen(true);
                }}
              >
                <Text style={styles.getPillText}>
                  {bonusClaimed ? t("wallet.redeem_pts") : t("wallet.get_1000")}
                </Text>
                <BrandMark h={18} />
              </Pressable>
            </View>

            {/* right column */}
            <View style={styles.col}>
              <Pressable
                style={[tile, styles.spendingCard]}
                onPress={() => router.push("/transactions")}
              >
                <Text style={styles.spendingLabel}>{t("wallet.monthly_spending")}</Text>
                <View style={styles.spendingRow}>
                  {loading ? (
                    <SkeletonBox style={{ width: 90, height: 18 }} />
                  ) : (
                    <Text style={styles.spendingValue}>
                      {groupNum(monthSpend)} XAF
                    </Text>
                  )}
                  <View style={styles.spendingIcons}>
                    <View style={[styles.spendingDot, { backgroundColor: "#EF4444" }]}>
                      {icon(IC.qr, 13, "#fff")}
                    </View>
                    <View style={[styles.spendingDot, styles.spendingDotOverlap, styles.dotClip]}>
                      <View style={styles.checker}>
                        {[0, 1, 2].map(r =>
                          [0, 1, 2].map(c => (
                            <View
                              key={`${r}-${c}`}
                              style={{
                                width: [9, 10, 8][(r * 3 + c) % 3],
                                height: [10, 8, 9][(r + c * 2) % 3],
                                marginLeft: r % 2 === 1 ? 2 : 0,
                                marginTop: c % 2 === 1 ? 1 : 0,
                                backgroundColor:
                                  (r + c) % 2 === 0 ? "#2563EB" : "#A855F7",
                              }}
                            />
                          )),
                        )}
                      </View>
                      {icon(IC.pie, 13, "#fff")}
                    </View>
                    <View style={[styles.spendingDot, styles.spendingDotOverlap, styles.spendingDotFront, { backgroundColor: "#2563EB" }]}>
                      {icon(IC.wallet, 13, "#fff")}
                    </View>
                  </View>
                </View>
              </Pressable>
              <View style={styles.miniRow}>
                <Pressable
                  style={[tile, styles.qrTile]}
                  onPress={() => router.push("/qr-payments")}
                >
                  <View style={styles.qrInner}>
                    <Image source={qrIcon} style={{ width: 38, height: 38 }} resizeMode="contain" />
                    <View style={styles.qrTextCol}>
                      <Text style={styles.qrTitle} numberOfLines={1}>{t("wallet.qr_payments")}</Text>
                      <Text style={styles.qrSub} numberOfLines={2}>{t("wallet.qr_sub")}</Text>
                    </View>
                  </View>
                </Pressable>
              </View>
              <Pressable
                style={[tile, styles.topUpTile]}
                onPress={async () => {
                  if (await getAuthToken()) setTopUpOpen(true);
                  else setGateOpen(true);
                }}
              >
                <View style={styles.miniIcon}>{icon(IC.plus, 28, "#1F1F23")}</View>
                <Text style={styles.topUpText}>{t("wallet.top_up")}</Text>
              </Pressable>
            </View>
          </View>

          {/* B2 balance row — scrollable; held and owed balances peek in
              from the right when they exist */}
          {(() => {
            const extras = escrow > 0 || debt > 0;
            const cardW = extras ? width - 128 : width - 20;
            return (
              <ScrollView
                ref={balRef}
                horizontal
                style={styles.balanceScroll}
                onScroll={e => {
                  balX.current = e.nativeEvent.contentOffset.x;
                }}
                scrollEventThrottle={64}
                showsHorizontalScrollIndicator={false}
                snapToInterval={cardW + 8}
                decelerationRate="fast"
                contentContainerStyle={styles.balanceRow}
              >
                <View style={[styles.balanceCard, { width: cardW }]}>
                  <CssGradient
                    angle={160}
                    stops={[
                      { offset: 0, color: "#22C55E" },
                      { offset: 0.55, color: "#16A34A" },
                      { offset: 1, color: "#14532D" },
                    ]}
                  />
                  <DotGrid />
                  {loading ? (
                    <SkeletonBox
                      style={{ width: 140, height: 26, marginBottom: 2 }}
                      color="rgba(255,255,255,0.35)"
                    />
                  ) : (
                    <Text style={styles.balanceAmount} numberOfLines={1}>
                      {formatXaf(balance)}
                    </Text>
                  )}
                  <Text style={styles.balanceLabel}>{t("wallet.balance")}</Text>
                  <View style={styles.cardCtaFrame}>
                    <Pressable style={styles.cardCta}>
                      <Text style={styles.cardCtaText} numberOfLines={1}>
                        {t("wallet.card_promo")}
                      </Text>
                      <CardIcon />
                    </Pressable>
                  </View>
                </View>
                {escrow > 0 && (
                  <Pressable
                    style={[styles.escrowCard, { width: cardW }]}
                    onPress={() => router.push("/escrow")}
                  >
                    <CssGradient
                      angle={160}
                      stops={[
                        { offset: 0, color: "#F59E0B" },
                        { offset: 0.55, color: "#D97706" },
                        { offset: 1, color: "#92400E" },
                      ]}
                    />
                    <DotGrid />
                    <Text style={styles.balanceAmount} numberOfLines={1}>
                      {formatXaf(escrow)}
                    </Text>
                    <Text style={styles.balanceLabel}>{t("wallet.in_escrow")}</Text>
                    <Text style={styles.escrowHint} numberOfLines={2}>
                      {t("wallet.releases")}
                    </Text>
                  </Pressable>
                )}
                {debt > 0 && (
                  <Pressable
                    style={[styles.debtCard, { width: cardW }]}
                    onPress={() => router.push("/installments")}
                  >
                    <CssGradient
                      angle={160}
                      stops={[
                        { offset: 0, color: "#EF4444" },
                        { offset: 0.55, color: "#DC2626" },
                        { offset: 1, color: "#991B1B" },
                      ]}
                    />
                    <DotGrid />
                    <Text style={styles.balanceAmount} numberOfLines={1}>
                      {formatXaf(debt)}
                    </Text>
                    <Text style={styles.balanceLabel}>{t("wallet.still_to_pay")}</Text>
                    <Text style={styles.escrowHint} numberOfLines={2}>
                      {nextDue
                        ? t("wallet.next_part_due", { date: shortDate(nextDue) })
                        : t("wallet.prod_pss")}
                    </Text>
                  </Pressable>
                )}
              </ScrollView>
            );
          })()}
        </View>

        {/* C - promo carousel */}
        <ScrollView
          ref={promoRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={promoStep}
          decelerationRate="fast"
          contentContainerStyle={styles.promoRow}
        >
          {PROMOS.map(p => (
            <Pressable
              key={p.t}
              style={[styles.promoCard, { width: promoCardW, backgroundColor: p.bg }]}
            >
              <Text style={[styles.promoTitle, { color: p.fg }]} numberOfLines={1}>
                {t(p.t)}
              </Text>
              <Text style={[styles.promoSub, { color: p.fg }]} numberOfLines={2}>
                {t(p.s)}
              </Text>
              <Image
                source={CARD_ART[p.art]}
                style={styles.promoArt}
                resizeMode="contain"
              />
            </Pressable>
          ))}
        </ScrollView>

        {/* D - product cards */}
        <View style={styles.productsWrap}>
          {(
            [
              {
                t: "wallet.prod_cash" as TranslationKey,
                v: "+100 000 XAF",
                sub: null as TranslationKey | null,
                icon: null as string | null,
                green: false,
                apply: true,
                bag: true,
                hbPill: false,
              },
              {
                t: "wallet.prod_savings" as TranslationKey,
                v: "0 XAF",
                sub: "wallet.prod_savings_sub" as TranslationKey,
                icon: IC.chest,
                green: true,
                apply: false,
                bag: false,
                hbPill: false,
              },
              {
                t: "wallet.prod_loans" as TranslationKey,
                v: null as string | null,
                sub: "wallet.prod_loans_sub" as TranslationKey,
                icon: IC.loan,
                green: false,
                apply: false,
                bag: false,
                hbPill: false,
              },
              {
                t: "wallet.prod_pss" as TranslationKey,
                v: "0 XAF",
                sub: "wallet.prod_pss_sub" as TranslationKey,
                icon: IC.clover,
                green: false,
                apply: false,
                bag: false,
                hbPill: false,
              },
              {
                t: "wallet.prod_points" as TranslationKey,
                v: `${groupNum(points)} HB`,
                sub: "wallet.prod_points_sub" as TranslationKey,
                icon: null as string | null,
                green: false,
                apply: false,
                bag: false,
                hbPill: true,
              },
              {
                t: "wallet.prod_certs" as TranslationKey,
                v: null as string | null,
                sub: "wallet.prod_certs_sub" as TranslationKey,
                icon: IC.ticket,
                green: false,
                apply: false,
                bag: false,
                hbPill: false,
              },
            ] as const
          ).map(c => (
            <Pressable
              key={c.t}
              style={styles.productCard}
              onPress={
                c.t === "wallet.prod_pss"
                  ? () => router.push("/installments")
                  : undefined
              }
            >
              <View style={styles.productTop}>
                <Text style={styles.productTitle}>{t(c.t)}</Text>
                {c.icon && (
                  <View>
                    {icon(c.icon, 20, c.green ? "#16A34A" : "#3B82F6")}
                  </View>
                )}
              </View>
              {c.sub && (
                <Text style={styles.productSub} numberOfLines={1}>
                  {t(c.sub)}
                </Text>
              )}
              <View style={styles.productBottom}>
                {loading && c.hbPill ? (
                  <SkeletonBox style={{ width: 70, height: 16 }} />
                ) : (
                  c.v && <Text style={styles.productValue}>{c.v}</Text>
                )}
                {c.hbPill && <BrandMark h={20} />}
              </View>
              {c.apply && (
                <View style={styles.applyPill}>
                  <Text style={styles.applyText}>{t("wallet.apply")}</Text>
                </View>
              )}
              {c.bag && (
                <View style={styles.cardBag}>
                  <GiftBag w={76} h={55} />
                </View>
              )}
            </Pressable>
          ))}
        </View>
      </ScrollView>

      {/* E - floating All Products */}
      <Pressable style={styles.allProductsBtn}>
        <Text style={styles.allProductsText}>{t("wallet.all_products")}</Text>
      </Pressable>

      {/* A - sticky header */}
      <View
        style={[
          styles.header,
          { paddingTop: insets.top },
          scrolled && styles.headerScrolled,
        ]}
      >
        <View style={styles.headerRow}>
          <View style={styles.headerLeft}>
            <BrandMark h={24} />
            <Text style={styles.headerTitle}>{t("wallet.title")}</Text>
          </View>
          <View style={styles.headerRight}>
            <Pressable
              style={styles.iconBtn}
              onPress={() => router.push("/notifications")}
            >
              <BellIcon />
            </Pressable>
            <Pressable style={styles.iconBtn}>
              <DotsIcon />
            </Pressable>
          </View>
        </View>
      </View>

      <TopUpSheet
        visible={topUpOpen}
        onClose={() => setTopUpOpen(false)}
        onSubmitted={refreshWallet}
      />
      <RedeemSheet
        visible={redeemOpen}
        points={points}
        onClose={() => setRedeemOpen(false)}
        onRedeemed={refreshWallet}
      />
      <WhatsAppGate
        visible={gateOpen}
        reason={t("wallet.gate_reason")}
        onClose={() => setGateOpen(false)}
        onDone={() => {
          setGateOpen(false);
          setTopUpOpen(true);
          refreshWallet();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F5F5F7" },
  scroll: { flex: 1, backgroundColor: "#F5F5F7" },
  content: { flexGrow: 1 },

  // B - hero panel
  panel: {
    backgroundColor: "#E6EDFB",
    borderBottomLeftRadius: 44,
    borderBottomRightRadius: 44,
    paddingTop: 52,
    paddingHorizontal: 16,
    overflow: "hidden",
  },
  bento: { flexDirection: "row", gap: 8 },
  col: { flex: 1, gap: 8 },
  discountCard: {
    height: 194,
    paddingHorizontal: 12,
    paddingTop: 8,
    flexDirection: "column",
  },
  discountLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: "#1F1F23",
  },
  discountBox: {
    marginTop: 6,
    height: 133,
    borderRadius: 22,
    marginHorizontal: -12,
    overflow: "hidden",
    backgroundColor: "#1E3A8A",
  },
  discountInner: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  discountL1: { fontSize: 20, fontWeight: "500", color: "#BFDBFE" },
  discountL2Row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 2,
  },
  discountL2: { fontSize: 20, fontWeight: "500", color: "#BFDBFE" },
  discountPill: {
    backgroundColor: "#3B82F6",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 2,
  },
  discountPillText: {
    color: "#fff",
    fontSize: 30,
    fontWeight: "600",
  },
  discountLink: {
    marginTop: "auto",
    height: 30,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  discountLinkText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#1F1F23",
    flexShrink: 1,
  },
  getPill: {
    height: 31,
    borderRadius: 999,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  getPillText: { fontSize: 16, fontWeight: "500", color: "#2563EB" },
  spendingCard: {
    height: 69,
    paddingHorizontal: 16,
    paddingVertical: 12,
    justifyContent: "center",
  },
  spendingLabel: {
    fontSize: 13,
    fontWeight: "500",
    color: "#8A8A96",
    marginTop: -4,
  },
  spendingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  spendingValue: { fontSize: 14, fontWeight: "500", color: "#1F1F23", marginTop: 10 },
  spendingIcons: { flexDirection: "row", alignItems: "center", transform: [{ translateY: 5 }, { translateX: 6 }] },
  spendingDot: {
    width: 27,
    height: 27,
    borderRadius: 13.5,
    alignItems: "center",
    justifyContent: "center",
  },
  spendingDotOverlap: { marginLeft: -8 },
  spendingDotFront: { zIndex: 10 },
  dotClip: { overflow: "hidden", backgroundColor: "#2563EB" },
  checker: {
    position: "absolute",
    top: -2,
    left: -2,
    flexDirection: "row",
    flexWrap: "wrap",
    width: 31,
  },
  miniRow: { flexDirection: "row", gap: 8 },
  miniTile: {
    flex: 1,
    height: 77,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    padding: 6,
    overflow: "visible",
  },
  qrTile: {
    flex: 1,
    height: 69,
    paddingHorizontal: 14,
    justifyContent: "center",
    overflow: "visible",
  },
  qrInner: { flexDirection: "row", alignItems: "center", gap: 12 },
  qrTextCol: { flex: 1 },
  qrTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F1F23",
    letterSpacing: -0.2,
    lineHeight: 17,
  },
  qrSub: {
    fontSize: 12,
    color: "#8A8A96",
    marginTop: 2,
    lineHeight: 15,
  },
  miniIcon: { alignItems: "center", justifyContent: "center" },
  miniLabel: {
    fontSize: 13,
    color: "#8A8A96",
    textAlign: "center",
    lineHeight: 17,
  },
  topUpTile: {
    height: 69,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  topUpText: { fontSize: 16, fontWeight: "500", color: "#1F1F23" },
  balanceScroll: {
    marginTop: 16,
    // bleed past the blue panel's 16px side padding so the strip
    // scrolls edge-to-edge; the inner padding keeps the first card inset
    marginHorizontal: -16,
  },
  balanceRow: {
    paddingLeft: 10,
    paddingRight: 10,
    gap: 8,
  },
  balanceCard: {
    height: 130,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: "hidden",
  },
  escrowCard: {
    height: 130,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: "hidden",
  },
  debtCard: {
    height: 130,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 14,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: "hidden",
  },
  escrowHint: {
    position: "absolute",
    bottom: 14,
    left: 14,
    right: 14,
    fontSize: 12,
    color: "rgba(255,255,255,0.75)",
  },
  balanceAmount: {
    fontSize: 20,
    fontWeight: "500",
    color: "#fff",
  },
  balanceLabel: { fontSize: 16, color: "rgba(255,255,255,0.7)" },
  cardCtaFrame: {
    position: "absolute",
    bottom: 14,
    left: 16,
    right: 16,
    height: 43,
    borderRadius: 16,
    padding: 1.5,
    borderWidth: 1.5,
    borderColor: "rgba(255,255,255,0.35)",
    overflow: "hidden",
  },
  cardCta: {
    flex: 1,
    borderRadius: 15,
    backgroundColor: "#166534",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  cardCtaText: {
    fontSize: 15,
    fontWeight: "500",
    color: "#fff",
    flexShrink: 1,
  },

  // C - promo carousel
  promoRow: {
    marginTop: 32,
    paddingHorizontal: 24,
    gap: 8,
  },
  promoCard: {
    height: 83,
    borderRadius: 24,
    paddingHorizontal: 20,
    justifyContent: "center",
    overflow: "hidden",
  },
  promoTitle: { fontSize: 20, fontWeight: "300" },
  promoSub: {
    fontSize: 15,
    lineHeight: 21,
    marginTop: 2,
    width: "64%",
    opacity: 0.9,
  },
  promoBag: {
    position: "absolute",
    bottom: -12,
    right: -8,
    opacity: 0.8,
  },

  // D - product cards
  productsWrap: {
    marginTop: 32,
    paddingHorizontal: 16,
    gap: 8,
    paddingBottom: 100,
  },
  productCard: {
    backgroundColor: "#fff",
    borderRadius: 28,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
    minHeight: 140,
    overflow: "hidden",
  },
  productTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  productTitle: {
    fontSize: 16,
    fontWeight: "300",
    lineHeight: 24,
    color: "#1F1F23",
  },
  productSub: {
    fontSize: 15,
    marginTop: 2,
    color: "#1F1F23",
    opacity: 0.8,
  },
  productBottom: {
    marginTop: "auto",
    paddingTop: 24,
    flexDirection: "row",
    alignItems: "baseline",
    gap: 6,
  },
  productValue: {
    fontSize: 26,
    lineHeight: 32,
    color: "#1F1F23",
  },
  applyPill: {
    marginTop: 8,
    height: 37,
    paddingHorizontal: 20,
    borderRadius: 14,
    backgroundColor: "#F0F0F3",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  applyText: { fontSize: 17, fontWeight: "500", color: "#1F1F23" },
  cardBag: {
    position: "absolute",
    bottom: -4,
    right: -4,
  },
  promoArt: {
    position: "absolute",
    bottom: -10,
    right: -6,
    width: 88,
    height: 88,
  },

  // E - floating All Products
  allProductsBtn: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 20,
    height: 51,
    borderRadius: 24,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
  allProductsText: {
    fontSize: 20,
    fontWeight: "300",
    color: "#1F1F23",
  },

  // A - sticky header
  header: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: "#E6EDFB",
    zIndex: 10,
  },
  headerScrolled: {
    backgroundColor: "#fff",
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  headerRow: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 16,
    paddingRight: 6,
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 6 },
  headerTitle: {
    fontSize: 24,
    fontWeight: "600",
    color: "#1F1F23",
  },
  headerRight: { marginLeft: "auto", flexDirection: "row", alignItems: "center" },
  iconBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  bellDot: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#EF4444",
  },
});
