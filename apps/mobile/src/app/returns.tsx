import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Polyline } from "react-native-svg";
import { StackTabBar } from "../components/WebTabBar";
import { WhatsAppGate } from "../components/WhatsAppGate";
import { getCustomer, type Customer } from "../lib/data";

const C = {
  bg: "#F5F5F7",
  card: "#FFFFFF",
  text: "#1F1F23",
  muted: "#8A8A96",
  faint: "#B5B5C0",
  border: "#E4E4EA",
  tile: "#F0F0F3",
  blue: "#2563EB",
  blueDark: "#1D4ED8",
};

const BANNER_KEY = "returns_resale_banner_dismissed";

const resaleBadge = require("../../assets/img/secondhand/resale-badge.webp");

const BackIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="15 18 9 12 15 6"
      stroke={C.blue}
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

const ReturnIcon = ({ size = 40 }: { size?: number }) => (
  <View style={[styles.iconTile, { width: size, height: size, borderRadius: size * 0.28 }]}>
    <Svg width={size * 0.55} height={size * 0.55} viewBox="0 0 24 24" fill="none">
      <Path
        d="M9 14L4 9l5-5"
        stroke={C.blue}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="M4 9h10a6 6 0 0 1 0 12h-3"
        stroke={C.blue}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  </View>
);

const FAQIcon = () => (
  <View style={[styles.iconTile, { width: 40, height: 40, borderRadius: 11 }]}>
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={9} stroke={C.blue} strokeWidth={1.8} />
      <Path
        d="M9.2 9.2a2.9 2.9 0 0 1 5.6 1c0 1.9-2.8 2.3-2.8 4"
        stroke={C.blue}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
      <Path
        d="M12 17.5h.01"
        stroke={C.blue}
        strokeWidth={2.4}
        strokeLinecap="round"
      />
    </Svg>
  </View>
);

const CloseIcon = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
    <Path
      d="M6 6l12 12M18 6L6 18"
      stroke="#FFFFFF"
      strokeWidth={2.2}
      strokeLinecap="round"
    />
  </Svg>
);

const FAQ_BODY = [
  {
    q: "What can be returned?",
    a: "Items that arrive damaged, defective, or not as described can be returned. Unused items in their original condition may also be eligible within the return window shown on your order.",
  },
  {
    q: "How do I request a return?",
    a: "Open this page, tap “Request return”, pick the order and item, then tell us what went wrong. Our team reviews every request and coordinates pickup with you.",
  },
  {
    q: "When do I get my money back?",
    a: "Once we receive and inspect the item, approved refunds are sent back to your Hybreed wallet or original payment method. Processing times vary by seller and payment route.",
  },
];

export default function ReturnsScreen() {
  const insets = useSafeAreaInsets();
  const [bannerVisible, setBannerVisible] = useState(true);
  const [faqOpen, setFaqOpen] = useState(false);
  const [faqIdx, setFaqIdx] = useState<number | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [gateOpen, setGateOpen] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(BANNER_KEY)
      .then(v => setBannerVisible(v !== "1"))
      .catch(() => {});
    getCustomer().then(setCustomer);
  }, []);

  const dismissBanner = () => {
    setBannerVisible(false);
    AsyncStorage.setItem(BANNER_KEY, "1").catch(() => {});
  };

  const onRequestReturn = () => {
    if (customer) {
      router.push("/history" as never);
    } else {
      setGateOpen(true);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={[styles.headerBlock, { paddingTop: insets.top + 2 }]}>
        <View style={styles.headerRow}>
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.push("/(tabs)" as never)
            }
            hitSlop={10}
            accessibilityLabel="Back"
            style={styles.backBtn}
          >
            <BackIcon />
          </Pressable>
          <View style={{ flex: 1, alignItems: "center" }}>
            <Text style={styles.headerTitle}>Return requests</Text>
          </View>
          <View style={styles.backBtn} />
        </View>
      </View>

      {bannerVisible ? (
        <View style={styles.banner}>
          <Pressable
            style={styles.bannerBody}
            onPress={() => router.push("/(tabs)/catalog/secondhand" as never)}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.bannerTitle}>Sell your pre-loved items</Text>
              <Text style={styles.bannerSub}>with resale</Text>
            </View>
            <Image source={resaleBadge} style={styles.bannerImg} contentFit="contain" />
          </Pressable>
          <Pressable
            onPress={dismissBanner}
            hitSlop={10}
            accessibilityLabel="Dismiss"
            style={styles.bannerClose}
          >
            <CloseIcon />
          </Pressable>
        </View>
      ) : null}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <Pressable style={styles.card} onPress={() => setFaqOpen(o => !o)}>
          <View style={styles.cardRow}>
            <FAQIcon />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardLabel}>FAQ</Text>
              <Text style={styles.cardSub}>What can be returned and how</Text>
            </View>
            <Chevron open={faqOpen} />
          </View>
          {faqOpen ? (
            <View style={styles.faqList}>
              {FAQ_BODY.map((f, i) => (
                <View key={i} style={styles.faqItem}>
                  <Pressable
                    style={styles.faqHead}
                    onPress={() => setFaqIdx(faqIdx === i ? null : i)}
                  >
                    <Text style={styles.faqQ}>{f.q}</Text>
                    <Chevron open={faqIdx === i} />
                  </Pressable>
                  {faqIdx === i ? (
                    <Text style={styles.faqA}>{f.a}</Text>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}
        </Pressable>

        <View style={styles.card}>
          <View style={styles.cardRow}>
            <ReturnIcon />
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Your requests will appear here</Text>
              <Text style={styles.cardSub}>Select an item you want to return</Text>
            </View>
          </View>
        </View>

        <Pressable style={styles.cta} onPress={onRequestReturn}>
          <Text style={styles.ctaText}>Request return</Text>
        </Pressable>
      </ScrollView>

      <StackTabBar />

      <WhatsAppGate
        visible={gateOpen}
        reason="Return requests are tied to your orders, so we need your WhatsApp number first."
        onClose={() => setGateOpen(false)}
        onDone={c => {
          setGateOpen(false);
          setCustomer(c);
          router.push("/history" as never);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  headerBlock: {
    backgroundColor: C.card,
    paddingHorizontal: 12,
    paddingBottom: 10,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    zIndex: 2,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: C.text,
    textAlign: "center",
  },
  banner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.blue,
    marginTop: -20,
    borderBottomLeftRadius: 16,
    borderBottomRightRadius: 16,
    paddingLeft: 14,
    paddingRight: 6,
    paddingTop: 26,
    paddingBottom: 6,
    minHeight: 64,
  },
  bannerBody: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  bannerTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  bannerSub: {
    fontSize: 13,
    fontWeight: "600",
    color: "rgba(255,255,255,0.85)",
  },
  bannerImg: { width: 36, height: 36 },
  bannerClose: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { flex: 1 },
  content: { padding: 12, gap: 12, paddingBottom: 32 },
  card: {
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 14,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  iconTile: {
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },
  cardLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: C.blue,
    textTransform: "uppercase",
    letterSpacing: 0.6,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: C.text,
  },
  cardSub: {
    fontSize: 13,
    color: C.muted,
    marginTop: 2,
  },
  faqList: { marginTop: 12, gap: 4 },
  faqItem: {
    borderTopWidth: 1,
    borderTopColor: C.border,
    paddingTop: 10,
    paddingBottom: 4,
  },
  faqHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  faqQ: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: C.text,
  },
  faqA: {
    fontSize: 13,
    color: C.muted,
    lineHeight: 19,
    marginTop: 8,
  },
  cta: {
    backgroundColor: C.blue,
    borderRadius: 14,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  ctaText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
