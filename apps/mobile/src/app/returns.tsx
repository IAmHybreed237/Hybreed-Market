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
import Svg, { Path, Polyline } from "react-native-svg";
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
const faqIcon = require("../../assets/img/icons/returns-faq.webp");
const requestsIcon = require("../../assets/img/icons/returns-requests.webp");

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

const ReturnIcon = () => (
  <Image source={requestsIcon} style={styles.emptyIcon} contentFit="contain" />
);

const FAQIcon = () => (
  <Image source={faqIcon} style={styles.sectionIcon} contentFit="contain" />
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

        <View style={[styles.card, styles.emptyCard]}>
          <View style={styles.emptyInner}>
            <ReturnIcon />
            <Text style={styles.cardTitle}>Your requests will appear here</Text>
            <Text style={styles.cardSub}>Select an item you want to return</Text>
            <Pressable style={styles.cta} onPress={onRequestReturn}>
              <Text style={styles.ctaText}>Request return</Text>
            </Pressable>
          </View>
        </View>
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
    paddingTop: 24,
    paddingBottom: 5,
    minHeight: 62,
  },
  bannerBody: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  bannerTitle: {
    fontSize: 15,
    fontWeight: "500",
    color: "#FFFFFF",
  },
  bannerImg: { width: 34, height: 34 },
  bannerClose: {
    width: 34,
    height: 34,
    alignItems: "center",
    justifyContent: "center",
  },
  scroll: { flex: 1 },
  content: { paddingTop: 8, paddingBottom: 32, gap: 12, flexGrow: 1 },
  card: {
    backgroundColor: C.card,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  emptyCard: {
    flex: 1,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  emptyInner: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingBottom: 24,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  sectionIcon: { width: 44, height: 44 },
  emptyIcon: { width: 96, height: 96 },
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
    textAlign: "center",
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
    borderRadius: 12,
    height: 48,
    paddingHorizontal: 32,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
  },
  ctaText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
