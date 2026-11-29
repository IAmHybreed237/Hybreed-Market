import { Image } from "expo-image";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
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
import { CssGradient } from "../../../../components/CssGradient";

const C = {
  bg: "#F5F5F7",
  card: "#FFFFFF",
  text: "#1F1F23",
  muted: "#8A8A96",
  blue: "#2563EB",
  green: "#16A34A",
};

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

const resaleHero = require("../../../../../assets/img/secondhand/resale-hero.webp");
const resaleBadge = require("../../../../../assets/img/secondhand/resale-badge.webp");

const AnimatedScroll = createAnimatedComponent(ScrollView as any);
const AnimatedSheet = createAnimatedComponent(View as any);

const BackIcon = () => (
  <Svg width={32} height={32} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="15 18 9 12 15 6"
      stroke="#FFFFFF"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const Chevron = ({ open }: { open: boolean }) => (
  <Svg
    width={18}
    height={18}
    viewBox="0 0 24 24"
    fill="none"
    style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}
  >
    <Polyline
      points="6 9 12 15 18 9"
      stroke={C.muted}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const StepIcon = ({ n }: { n: number }) => (
  <View style={styles.stepBadge}>
    <Text style={styles.stepBadgeText}>{n}</Text>
  </View>
);

const CheckIcon = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
    <Path
      d="M20 6L9 17l-5-5"
      stroke={C.green}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const FAQS = [
  {
    q: "Is listing an item free?",
    a: "Yes — listing a secondhand item is free. If a service fee ever applies, you'll see it clearly before your listing goes live.",
  },
  {
    q: "How do I get paid?",
    a: "You and the buyer agree on payment — cash on meetup, MTN Mobile Money, or Orange Money.",
  },
  {
    q: "What can I sell?",
    a: "Most pre-loved items in usable condition — phones, fashion, furniture, appliances and more. Items must be genuinely yours and match your description.",
  },
  {
    q: "How do I sell faster?",
    a: "Clear photos in good light, an honest condition, and a fair price — well-priced items typically find buyers within days.",
  },
];

const FaqItem = ({ q, a }: { q: string; a: string }) => {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.faqItem}>
      <Pressable style={styles.faqHead} onPress={() => setOpen(o => !o)}>
        <Text style={styles.faqQ}>{q}</Text>
        <Chevron open={open} />
      </Pressable>
      {open ? <Text style={styles.faqA}>{a}</Text> : null}
    </View>
  );
};

export default function SecondhandSell() {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const faqY = useRef(0);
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

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <AnimatedScroll
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={{ paddingBottom: 32 }}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        {/* bounce fix: keeps pull-down area brand-blue instead of white */}
        <View style={styles.bounceFix} />

        {/* header + hero + first card share one gradient panel */}
        <View style={[styles.panel, { paddingTop: insets.top + 56 }]}>
          <CssGradient
            angle={BRAND_GRADIENT.angle}
            stops={BRAND_GRADIENT.stops}
          />
          <Text style={styles.heroSub}>
            The easiest way to sell the things you no longer need
          </Text>

          {/* hero image sits directly on top of the card inside the gradient;
              swap badge pinned at the phone's mute-button edge */}
          <View style={styles.heroImgWrap}>
            <Image
              source={resaleHero}
              style={styles.heroImg}
              contentFit="contain"
            />
            <Image
              source={resaleBadge}
              style={styles.heroBadge}
              contentFit="contain"
            />
          </View>
          <View style={[styles.card, styles.heroCard]}>
            <Text style={[styles.cardTitle, styles.heroCardText, { fontSize: 20 }]}>
              Turn unused items into cash
            </Text>
            <Text style={[styles.cardBody, styles.heroCardText]}>
              Snap photos, set your price, reach buyers across Cameroon.
            </Text>
            <View style={[styles.tickRow, styles.heroTickRow]}>
              <CheckIcon />
              <Text style={[styles.tickText, styles.heroTickText]}>
                Free to list — you set the terms
              </Text>
            </View>
          </View>
        </View>

        <View style={[styles.card, styles.heroCard, styles.workCard]}>
          <Text style={styles.cardTitle}>How selling works</Text>
          <View style={styles.stepRow}>
            <StepIcon n={1} />
            <Text style={styles.stepText}>
              Photograph your item in good light and describe its condition
            </Text>
          </View>
          <View style={styles.stepRow}>
            <StepIcon n={2} />
            <Text style={styles.stepText}>
              Set a fair price — buyers can also send you offers
            </Text>
          </View>
          <View style={styles.stepRow}>
            <StepIcon n={3} />
            <Text style={styles.stepText}>
              Agree the deal, meet or arrange delivery, get paid
            </Text>
          </View>
          <Pressable
            style={styles.learnBtn}
            onPress={() =>
              scrollRef.current?.scrollTo({ y: faqY.current, animated: true })
            }
          >
            <Text style={styles.learnBtnText}>Learn more</Text>
          </Pressable>
        </View>

        <View
          style={styles.card}
          onLayout={e => {
            faqY.current = e.nativeEvent.layout.y;
          }}
        >
          <Text style={styles.cardTitle}>FAQ</Text>
          {FAQS.map(f => (
            <FaqItem key={f.q} q={f.q} a={f.a} />
          ))}
        </View>
      </AnimatedScroll>

      {/* bottom CTA — sits directly above the tab bar */}
      <View style={styles.ctaBar}>
        <Pressable
          style={styles.listBtn}
          onPress={() => router.push("/become-seller" as never)}
        >
          <Text style={styles.listBtnText}>List an item</Text>
        </Pressable>
      </View>

      {/* nav overlay — transparent at rest, gradient sheet fades in on scroll */}
      <View
        style={[
          styles.nav,
          { paddingTop: insets.top, height: insets.top + 56 },
        ]}
      >
        <AnimatedSheet
          style={[StyleSheet.absoluteFill, styles.navSheet, sheetStyle]}
        >
          <CssGradient
            angle={BRAND_GRADIENT.angle}
            stops={BRAND_GRADIENT.stops}
          />
        </AnimatedSheet>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.backBtn}
        >
          <BackIcon />
        </Pressable>
        <View style={styles.navCenter} pointerEvents="none">
          <Text style={styles.navTitle}>Resale</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { flex: 1, backgroundColor: C.bg },

  bounceFix: {
    height: 1200,
    marginTop: -1200,
    backgroundColor: "#2563EB",
  },
  panel: {
    overflow: "hidden",
    paddingBottom: 48,
  },

  heroSub: {
    fontSize: 18,
    fontWeight: "600",
    color: "rgba(255,255,255,0.92)",
    textAlign: "center",
    marginTop: 6,
    paddingHorizontal: 32,
    lineHeight: 25,
  },
  heroImgWrap: {
    width: 210,
    alignSelf: "center",
    marginTop: 8,
  },
  heroImg: {
    width: 210,
    height: 240,
  },
  heroBadge: {
    position: "absolute",
    right: -30,
    top: "21%",
    width: 84,
    height: 84,
  },
  card: {
    backgroundColor: C.card,
    borderRadius: 18,
    padding: 16,
    marginHorizontal: 16,
    marginBottom: 12,
  },
  heroCard: { marginHorizontal: 0 },
  workCard: { marginTop: -56 },
  heroCardText: { textAlign: "center" },
  heroTickRow: { justifyContent: "center" },
  heroTickText: { flex: 0 },
  cardTitle: { fontSize: 16, fontWeight: "700", color: C.text },
  cardBody: { fontSize: 14, color: C.muted, marginTop: 8, lineHeight: 20 },
  tickRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
  },
  tickText: { fontSize: 14, color: C.text, flex: 1 },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginTop: 12,
  },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: C.blue,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -1,
  },
  stepBadgeText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  stepText: { fontSize: 14, color: C.text, flex: 1, lineHeight: 20 },
  learnBtn: {
    alignSelf: "flex-start",
    borderWidth: 1.5,
    borderColor: C.blue,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginTop: 14,
  },
  learnBtnText: { fontSize: 14, fontWeight: "700", color: C.blue },
  faqItem: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0,0,0,0.08)",
    marginTop: 10,
    paddingTop: 10,
  },
  faqHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  faqQ: { fontSize: 14, fontWeight: "600", color: C.text, flex: 1 },
  faqA: { fontSize: 13, color: C.muted, marginTop: 6, lineHeight: 19 },
  ctaBar: {
    backgroundColor: C.card,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0,0,0,0.08)",
  },
  listBtn: {
    backgroundColor: "#57F9D1",
    borderRadius: 14,
    alignItems: "center",
    paddingVertical: 14,
  },
  listBtnText: { fontSize: 16, fontWeight: "700", color: "#1F1F23" },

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
    width: 46,
    height: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  navCenter: {
    flex: 1,
    alignItems: "center",
    marginRight: 40,
  },
  navTitle: { fontSize: 22, fontWeight: "700", color: "#FFFFFF" },
});
