import { useT, type TranslationKey } from "../lib/i18n";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React from "react";
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  createAnimatedComponent,
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import Svg, { Path, Polyline } from "react-native-svg";
import { CssGradient } from "../components/CssGradient";

const BACKEND = process.env.EXPO_PUBLIC_MEDUSA_BACKEND_URL ?? "";
const SELLER_URL = `${BACKEND}/seller`;

const BRAND_GRADIENT = {
  angle: 135,
  stops: [
    { offset: 0, color: "#2563EB" },
    { offset: 0.25, color: "#6D28D9" },
    { offset: 0.45, color: "#C026D3" },
    { offset: 0.65, color: "#F59E0B" },
    { offset: 0.85, color: "#F97316" },
    { offset: 1, color: "#FBBF24" },
  ],
};

const STATS = [
  {
    n: "Free",
    l1: "ONBOARDING",
    l2: "agent visit in Buea, onboarding call elsewhere",
  },
  {
    n: "MoMo/OM",
    l1: "PAYOUTS",
    l2: "earnings paid to your mobile money account",
  },
  {
    n: "Chat",
    l1: "LIST BY WHATSAPP",
    l2: "send photos & prices, we publish for you",
  },
  {
    n: "Buea",
    l1: "LAUNCH CITY",
    l2: "expanding city by city across Cameroon",
  },
];

const BENEFITS = [
  {
    icon: "cash-outline" as const,
    t: "sl.buyers_pay_first_always",
    d: "sl.momo_or_orange_money_is_co",
  },
  {
    icon: "calendar-outline" as const,
    t: "sl.big_items_move_faster",
    d: "sl.pay_small_small_lets_buyer",
  },
  {
    icon: "logo-whatsapp" as const,
    t: "sl.list_by_whatsapp",
    d: "sl.send_the_photo_price_and_d",
  },
  {
    icon: "megaphone-outline" as const,
    t: "sl.free_ads_on_hot_products",
    d: "sl.when_your_items_are_in_dem",
  },
  {
    icon: "people-outline" as const,
    t: "sl.a_real_customer_pool",
    d: "sl.your_shop_shows_up_in_sear",
  },
  {
    icon: "hammer-outline" as const,
    t: "sl.run_auctions",
    d: "sl.put_items_on_timed_auction",
  },
];

const STEPS = [
  {
    n: "01",
    t: "sl.tell_us_about_your_shop",
    d: "sl.one_minute_in_the_app_your",
  },
  {
    n: "02",
    t: "sl.we_visit_or_call_you",
    d: "sl.in_buea_an_agent_meets_you",
  },
  {
    n: "03",
    t: "sl.your_shop_goes_live",
    d: "sl.we_help_you_photograph_and",
  },
];

const ArrowRight = ({ color = "#2563EB", size = 18 }: { color?: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d="M5 12h14M13 6l6 6-6 6"
      stroke={color}
      strokeWidth={2.5}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const ChevronRight = ({ color = "#8A8A96", size = 16 }: { color?: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="9 18 15 12 9 6"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const BackIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Path
      d="M15 5l-7 7 7 7"
      stroke="#fff"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const AnimatedScroll = createAnimatedComponent(ScrollView as any);
const AnimatedSheet = createAnimatedComponent(View as any);

export default function SellScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(e => {
    scrollY.value = e.contentOffset.y;
  });
  // rounded gradient sheet reveals only once scrolling starts
  const sheetStyle = useAnimatedStyle(() => ({
    opacity: interpolate(
      scrollY.value,
      [0, 60],
      [0, 1],
      Extrapolation.CLAMP,
    ),
  }));
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/(tabs)/profile");
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <AnimatedScroll
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: insets.bottom + 32 }}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {/* bounce fix: keeps pull-down area gradient-blue instead of white */}
        <View style={styles.bounceFix} />

        {/* ===== TOP: hero + stats in one gradient panel ===== */}
        <View style={[styles.panel, { paddingTop: insets.top + 56 }]}>
          <CssGradient angle={BRAND_GRADIENT.angle} stops={BRAND_GRADIENT.stops} />

          {/* hero */}
          <View style={styles.hero}>
            <Text style={styles.heroTitle}>
              {t("sl.start_selling_on_hybreed_m")}
            </Text>
            <View style={styles.heroRow}>
              <View style={styles.heroCol}>
                <Text style={styles.heroSub}>
                  Start selling on Hybreed. Reach buyers across Cameroon with
                  secure payments and trusted delivery.
                </Text>
                <Pressable
                  style={styles.heroCta}
                  onPress={() => router.push("/become-seller")}
                >
                  <Text style={styles.heroCtaText}>{t("sl.start_selling")}</Text>
                  <ArrowRight color="#2563EB" size={18} />
                </Pressable>
              </View>
              <Image
                source={require("../../assets/img/sell-hero.png")}
                style={styles.heroImg}
                contentFit="contain"
              />
            </View>
          </View>

          {/* stats band */}
          <View style={styles.statsBand}>
            {STATS.map((s) => (
              <View key={s.l1} style={styles.stat}>
                <Text style={styles.statN}>{s.n}</Text>
                <Text style={styles.statL1}>{s.l1}</Text>
                <Text style={styles.statL2}>{s.l2}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* ===== WHY SELL ON HYBREED ===== */}
        <View style={styles.sectionFull}>
          <View style={styles.skillsBanner}>
            <CssGradient angle={BRAND_GRADIENT.angle} stops={BRAND_GRADIENT.stops} />
            <Text style={styles.skillsTitle}>
              Sell like a pro{"\n"}We handle the work
            </Text>
          </View>
          <View style={styles.benefitCard}>
            {BENEFITS.map((b, i) => (
              <View
                key={b.t}
                style={[styles.benefitRow, i > 0 && styles.benefitRowBorder]}
              >
                <View style={styles.benefitIcon}>
                  <Ionicons name={b.icon} size={20} color="#2563EB" />
                </View>
                <View style={styles.benefitText}>
                  <Text style={styles.benefitTitle}>{t(b.t as TranslationKey)}</Text>
                  <Text style={styles.benefitDesc}>{t(b.d as TranslationKey)}</Text>
                </View>
              </View>
            ))}
            <Pressable
              style={styles.browseBtn}
              onPress={() => Linking.openURL(SELLER_URL)}
            >
              <Text style={styles.browseText}>{t("sl.open_seller_dashboard")}</Text>
              <ChevronRight color="#2563EB" size={16} />
            </Pressable>
          </View>
        </View>

        {/* ===== 3 STEPS TO GET STARTED ===== */}
        <View style={styles.section}>
          <View style={styles.stepsCard}>
            <Text style={styles.stepsTitle}>3 steps to get started</Text>
            <View style={styles.stepsList}>
              {STEPS.map((s, i) => (
                <View
                  key={s.n}
                  style={[styles.stepRow, i > 0 && styles.stepRowBorder]}
                >
                  <Text style={styles.stepNum}>{s.n}</Text>
                  <View style={styles.stepBody}>
                    <Text style={styles.stepT}>{t(s.t as TranslationKey)}</Text>
                    <Text style={styles.stepD}>{t(s.d as TranslationKey)}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* ===== FINAL CTA ===== */}
        <View style={styles.section}>
          <View style={styles.ctaPanel}>
            <CssGradient
              angle={180}
              stops={[
                { offset: 0, color: "#f7f7fa" },
                { offset: 1, color: "#f1f1f5" },
              ]}
            />
            <Text style={styles.ctaTitle}>
              {t("sl.your_journey_to_success_st")}
            </Text>
            <Pressable
              style={styles.ctaBtn}
              onPress={() => router.push("/become-seller")}
            >
              <Text style={styles.ctaBtnText}>{t("sl.start_selling")}</Text>
              <ArrowRight color="#fff" size={18} />
            </Pressable>
          </View>
        </View>
      </AnimatedScroll>

      {/* nav overlay — transparent at rest, gradient sheet fades in on scroll */}
      <View
        style={[
          styles.nav,
          { paddingTop: insets.top, height: insets.top + 56 },
        ]}
      >
        <AnimatedSheet style={[StyleSheet.absoluteFill, styles.navSheet, sheetStyle]}>
          <CssGradient
            angle={BRAND_GRADIENT.angle}
            stops={BRAND_GRADIENT.stops}
          />
        </AnimatedSheet>
        <Pressable onPress={goBack} hitSlop={8} style={styles.backBtn}>
          <BackIcon />
        </Pressable>
        <View style={styles.navCenter} pointerEvents="none">
          <Image
            source={require("../../assets/img/logo.png")}
            style={styles.logo}
            contentFit="contain"
          />
          <Text style={styles.navBrand}>{t("sl.partners")}</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F5F5F7" },
  scroll: { flex: 1, backgroundColor: "#F5F5F7" },

  bounceFix: {
    height: 1200,
    marginTop: -1200,
    backgroundColor: "#2563EB",
  },
  panel: { overflow: "hidden" },
  nav: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  navSheet: {
    overflow: "hidden",
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    backgroundColor: "#2563EB",
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  navCenter: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginRight: 20,
  },
  logo: { height: 30, width: 90 },
  navBrand: {
    color: "#fff",
    fontSize: 19,
    fontWeight: "500",
    letterSpacing: 0.4,
  },

  hero: {
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 20,
  },
  heroRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 14,
  },
  heroCol: { flex: 1, alignItems: "flex-start" },
  heroTitle: {
    color: "#fff",
    fontSize: 36,
    fontWeight: "600",
    lineHeight: 44,
  },
  heroSub: {
    color: "#fff",
    fontSize: 17,
    fontWeight: "300",
    lineHeight: 24,
    marginTop: 14,
  },
  heroCta: {
    marginTop: 22,
    height: 50,
    paddingHorizontal: 28,
    borderRadius: 16,
    backgroundColor: "#fff",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  heroCtaText: { color: "#2563EB", fontSize: 16, fontWeight: "700" },
  heroImg: {
    height: 185,
    width: "46%",
    marginLeft: 12,
  },

  statsBand: {
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.25)",
    paddingTop: 28,
    paddingBottom: 40,
    paddingHorizontal: 20,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 20,
  },
  stat: { width: "47%", flexGrow: 1 },
  statN: { color: "#fff", fontSize: 32, fontWeight: "700", lineHeight: 40 },
  statL1: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginTop: 6,
  },
  statL2: { color: "rgba(255,255,255,0.8)", fontSize: 14, marginTop: 4, lineHeight: 19 },

  section: { paddingHorizontal: 24, paddingTop: 48 },
  sectionFull: { paddingTop: 24 },
  skillsBanner: {
    overflow: "hidden",
    padding: 24,
    minHeight: 150,
    justifyContent: "center",
  },
  skillsTitle: {
    color: "#fff",
    fontSize: 30,
    fontWeight: "600",
    lineHeight: 38,
    maxWidth: "88%",
  },
  benefitCard: {
    marginTop: 0,
    backgroundColor: "#fff",
    padding: 24,
  },
  benefitRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 14,
    paddingVertical: 14,
  },
  benefitRowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0,0,0,0.08)",
  },
  benefitIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#EFF4FF",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  benefitText: { flex: 1 },
  benefitTitle: { fontSize: 16, fontWeight: "700", color: "#111" },
  benefitDesc: {
    fontSize: 14,
    color: "#6B6B76",
    marginTop: 4,
    lineHeight: 20,
  },
  browseBtn: {
    marginTop: 18,
    height: 40,
    paddingHorizontal: 22,
    borderRadius: 999,
    borderWidth: 2,
    borderColor: "#2563EB",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
  },
  browseText: { color: "#2563EB", fontSize: 15, fontWeight: "600" },

  stepsCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    padding: 24,
  },
  stepsTitle: {
    fontSize: 28,
    fontWeight: "600",
    color: "#111",
    lineHeight: 36,
  },
  stepsList: { marginTop: 16 },
  stepRow: { flexDirection: "row", gap: 18, paddingVertical: 18 },
  stepRowBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: "rgba(0,0,0,0.1)" },
  stepNum: { fontSize: 24, fontWeight: "700", color: "#111", width: 34 },
  stepBody: { flex: 1 },
  stepT: { fontSize: 19, fontWeight: "700", color: "#111" },
  stepD: { fontSize: 16, color: "#111", marginTop: 6, lineHeight: 22 },

  ctaPanel: {
    borderRadius: 28,
    overflow: "hidden",
    paddingHorizontal: 24,
    paddingVertical: 52,
    alignItems: "center",
  },
  ctaTitle: {
    fontSize: 30,
    fontWeight: "600",
    color: "#111",
    lineHeight: 38,
    textAlign: "center",
  },
  ctaBtn: {
    marginTop: 30,
    height: 54,
    paddingHorizontal: 40,
    borderRadius: 16,
    backgroundColor: "#2563EB",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  ctaBtnText: { color: "#fff", fontSize: 18, fontWeight: "700" },
});
