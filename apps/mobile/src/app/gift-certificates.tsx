import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import React, { useState } from "react";
import {
  Alert,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Polyline } from "react-native-svg";
import { StackTabBar } from "../components/WebTabBar";
import { formatXaf } from "../lib/data";
import { theme } from "../theme";

const MIN_AMOUNT = 1_000;
const MAX_AMOUNT = 500_000;
const PHYSICAL_CARD_PRICE = 1_000;
const SUGGESTED = [1_000, 2_000, 5_000, 10_000, 25_000, 50_000];

const DIGITAL_DESIGNS = [
  require("../../assets/img/gift-cards/virtual-1.webp"),
  require("../../assets/img/gift-cards/virtual-2.webp"),
];
const PHYSICAL_IMG = require("../../assets/img/gift-cards/physical.webp");

const HEADER_TABS = ["Buy now", "Top up", "Redeem", "Gift certificates"];

const FAQS = [
  {
    q: "How do I receive a digital gift certificate?",
    a: "It appears in your Gift certificates tab as soon as your payment is confirmed. You will get a unique code you can keep or share.",
  },
  {
    q: "How do I use a gift certificate?",
    a: "At checkout, choose the certificate from your Gift certificates tab — its value is deducted from your order total.",
  },
  {
    q: "Can I send it to someone else?",
    a: "Yes. Share the certificate code on WhatsApp or in person — anyone with the code can redeem it on Hybreed.",
  },
  {
    q: "How does the physical card work?",
    a: "We deliver the card to you empty. Once you receive it, top it up with any amount you like and it is ready to use or gift.",
  },
  {
    q: "Do gift certificates expire?",
    a: "A certificate stays valid for 12 months from the day it was purchased or last topped up.",
  },
];

const BackIcon = () => (
  <Svg width={28} height={28} viewBox="0 0 24 24" stroke={theme.colors.primary}>
    <Polyline
      points="15 18 9 12 15 6"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const ChevronDown = ({ open }: { open: boolean }) => (
  <Svg
    width={20}
    height={20}
    viewBox="0 0 24 24"
    stroke={theme.colors.textTertiary}
    style={{ transform: [{ rotate: open ? "180deg" : "0deg" }] }}
  >
    <Polyline
      points="6 9 12 15 18 9"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const comingSoon = () =>
  Alert.alert(
    "Coming soon",
    "Gift certificates will be available for purchase shortly.",
  );

export default function GiftCertificatesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [certType, setCertType] = useState<"digital" | "physical">("digital");
  const [designIdx, setDesignIdx] = useState(0);
  const [amountText, setAmountText] = useState("");
  const [qty, setQty] = useState(1);
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const amount = Math.min(parseInt(amountText, 10) || 0, MAX_AMOUNT);
  const total = amount * qty;

  const onAmountChange = (t: string) => {
    const digits = t.replace(/\D/g, "").slice(0, 9);
    setAmountText(digits);
  };

  return (
    <View style={styles.safe}>
      {/* fixed header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerRow}>
          <Pressable style={styles.backBtn} onPress={() => router.back()}>
            <BackIcon />
          </Pressable>
          <Text style={styles.headerTitle}>Gift certificates</Text>
          <View style={styles.headerSpacer} />
        </View>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.headerTabs}
        >
          {HEADER_TABS.map((t) => {
            const active = t === "Gift certificates";
            return (
              <Pressable
                key={t}
                style={[styles.headerTab, active && styles.headerTabActive]}
              >
                <Text
                  style={[
                    styles.headerTabText,
                    active && styles.headerTabTextActive,
                  ]}
                >
                  {t}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* A. certificate type */}
        <Text style={styles.sectionTitle}>Gift certificate type</Text>
        <View style={styles.typeRow}>
          {(["digital", "physical"] as const).map((t) => {
            const active = certType === t;
            return (
              <Pressable
                key={t}
                style={[styles.typePill, active && styles.typePillActive]}
                onPress={() => setCertType(t)}
              >
                <Text
                  style={[
                    styles.typePillText,
                    active && styles.typePillTextActive,
                  ]}
                >
                  {t === "digital" ? "Digital" : "Physical"}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {certType === "digital" ? (
          <>
            {/* B. design picker */}
            <Text style={styles.sectionTitle}>Select design</Text>
            <View style={styles.cardImageWrap}>
              <Image
                source={DIGITAL_DESIGNS[designIdx]}
                style={styles.cardImage}
                resizeMode="cover"
              />
            </View>
            <View style={styles.thumbRow}>
              {DIGITAL_DESIGNS.map((src, i) => (
                <Pressable
                  key={i}
                  style={[styles.thumb, designIdx === i && styles.thumbActive]}
                  onPress={() => setDesignIdx(i)}
                >
                  <Image
                    source={src}
                    style={styles.thumbImg}
                    resizeMode="cover"
                  />
                </Pressable>
              ))}
            </View>

            {/* C. value */}
            <Text style={styles.sectionTitle}>Select value</Text>
            <View>
              <TextInput
                style={styles.amountInput}
                value={amountText}
                onChangeText={onAmountChange}
                placeholder={`Any amount from ${formatXaf(MIN_AMOUNT)} to ${formatXaf(MAX_AMOUNT)}`}
                placeholderTextColor={theme.colors.textTertiary}
                keyboardType="number-pad"
              />
              <View style={styles.suggestRow}>
                {SUGGESTED.map((v) => (
                  <Pressable
                    key={v}
                    style={[
                      styles.suggestPill,
                      amount === v && styles.suggestPillActive,
                    ]}
                    onPress={() => setAmountText(String(v))}
                  >
                    <Text
                      style={[
                        styles.suggestText,
                        amount === v && styles.suggestTextActive,
                      ]}
                    >
                      {formatXaf(v)}
                    </Text>
                  </Pressable>
                ))}
              </View>
              <Text style={styles.totalText}>
                Total:{" "}
                <Text style={styles.totalValue}>{formatXaf(total)}</Text>
              </Text>
              <Text style={styles.hintText}>
                Gift certificates will appear in the Gift certificates tab
              </Text>
              <View style={styles.buyRow}>
                <View style={styles.qtyWrap}>
                  <Pressable
                    style={styles.qtyBtn}
                    onPress={() => setQty((q) => Math.max(1, q - 1))}
                    hitSlop={8}
                  >
                    <Ionicons
                      name="remove"
                      size={20}
                      color={theme.colors.text}
                    />
                  </Pressable>
                  <Text style={styles.qtyText}>{qty}</Text>
                  <Pressable
                    style={styles.qtyBtn}
                    onPress={() => setQty((q) => Math.min(99, q + 1))}
                    hitSlop={8}
                  >
                    <Ionicons name="add" size={20} color={theme.colors.text} />
                  </Pressable>
                </View>
                <Pressable
                  style={[
                    styles.buyBtn,
                    amount < MIN_AMOUNT && styles.buyBtnDisabled,
                  ]}
                  onPress={comingSoon}
                >
                  <Text style={styles.buyBtnText}>Buy now</Text>
                </Pressable>
              </View>
            </View>
          </>
        ) : (
          <>
            {/* B'. physical card */}
            <View>
              <View style={styles.physImageWrap}>
                <Image
                  source={PHYSICAL_IMG}
                  style={styles.cardImage}
                  resizeMode="contain"
                />
              </View>
              <Text style={styles.physValue}>Gift Certificate Value: 0 XAF</Text>
              <Text style={styles.physHint}>
                Once received, top it up with any amount you like: from{" "}
                {formatXaf(MIN_AMOUNT)} to {formatXaf(MAX_AMOUNT)}
              </Text>
              <Pressable
                style={[styles.buyBtn, { marginTop: 32 }]}
                onPress={comingSoon}
              >
                <Text style={styles.buyBtnText}>Add to cart</Text>
                <Text style={styles.buyBtnSub}>
                  1 item: {formatXaf(PHYSICAL_CARD_PRICE)}
                </Text>
              </Pressable>
              <Text style={styles.termsText}>
                By tapping this button, you accept the Gift certificate Terms of
                purchase and use
              </Text>
            </View>
          </>
        )}

        {/* D. FAQ */}
        <Text style={[styles.sectionTitle, { marginTop: 44 }]}>FAQ</Text>
        <View>
          {FAQS.map((f, i) => {
            const open = openFaq === i;
            return (
              <View key={i}>
                <Pressable
                  style={styles.faqRow}
                  onPress={() => setOpenFaq(open ? null : i)}
                >
                  <Text style={styles.faqQ}>{f.q}</Text>
                  <ChevronDown open={open} />
                </Pressable>
                {open ? <Text style={styles.faqA}>{f.a}</Text> : null}
              </View>
            );
          })}
        </View>
      </ScrollView>

      <StackTabBar active="catalog" />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.backgroundSecondary },
  header: {
    backgroundColor: theme.colors.brand[200],
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    paddingBottom: 20,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    height: 52,
  },
  backBtn: {
    width: 44,
    height: 44,
    marginLeft: -8,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "600",
    color: theme.colors.text,
  },
  headerSpacer: { width: 44 },
  headerTabs: {
    paddingLeft: 14,
    paddingRight: 30,
    gap: 8,
    marginTop: 6,
  },
  headerTab: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 9,
    backgroundColor: "rgba(255,255,255,0.65)",
  },
  headerTabActive: { backgroundColor: theme.colors.primary },
  headerTabText: {
    fontSize: 14,
    fontWeight: "600",
    color: theme.colors.text,
  },
  headerTabTextActive: { color: "#fff" },

  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingBottom: 32 },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: theme.colors.text,
    marginTop: 18,
    marginBottom: 10,
  },
  typeRow: { flexDirection: "row", gap: 10 },
  typePill: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: theme.radius.lg,
    backgroundColor: theme.colors.surface,
    alignItems: "center",
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  typePillActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.brand[50],
  },
  typePillText: {
    fontSize: 15,
    fontWeight: "600",
    color: theme.colors.textSecondary,
  },
  typePillTextActive: { color: theme.colors.primary },

  cardImageWrap: {
    width: "100%",
    aspectRatio: 3 / 2,
    borderRadius: theme.radius.md,
    overflow: "hidden",
  },
  cardImage: {
    width: "100%",
    height: "100%",
  },
  physImageWrap: {
    width: "100%",
    aspectRatio: 600 / 389,
    borderRadius: theme.radius.md,
    overflow: "hidden",
    marginTop: 30,
  },
  thumbRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  thumb: {
    width: 76,
    aspectRatio: 3 / 2,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "transparent",
    overflow: "hidden",
  },
  thumbActive: { borderColor: theme.colors.primary },
  thumbImg: { width: "100%", height: "100%" },

  amountInput: {
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: theme.colors.text,
    backgroundColor: theme.colors.backgroundSecondary,
  },
  suggestRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 12 },
  suggestPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: theme.colors.surface,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
  },
  suggestPillActive: {
    borderColor: theme.colors.primary,
    backgroundColor: theme.colors.brand[50],
  },
  suggestText: {
    fontSize: 13,
    fontWeight: "600",
    color: theme.colors.textSecondary,
  },
  suggestTextActive: { color: theme.colors.primary },
  totalText: {
    fontSize: 16,
    fontWeight: "600",
    color: theme.colors.textSecondary,
    marginTop: 28,
  },
  totalValue: { color: theme.colors.text, fontWeight: "700" },
  hintText: {
    fontSize: 13,
    color: theme.colors.textTertiary,
    marginTop: 4,
  },
  buyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 14,
  },
  qtyWrap: {
    flexDirection: "row",
    alignItems: "center",
    height: 48,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius.lg,
    overflow: "hidden",
    backgroundColor: theme.colors.surface,
  },
  qtyBtn: { paddingHorizontal: 12, paddingVertical: 8 },
  qtyText: {
    fontSize: 14,
    fontWeight: "700",
    color: theme.colors.text,
    minWidth: 22,
    textAlign: "center",
  },
  buyBtn: {
    flex: 1,
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.lg,
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
  },
  buyBtnDisabled: { opacity: 0.5 },
  buyBtnText: { fontSize: 16, fontWeight: "600", color: "#fff" },

  physValue: {
    fontSize: 17,
    fontWeight: "600",
    color: theme.colors.text,
    marginTop: 24,
    textAlign: "center",
  },
  physHint: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    marginTop: 6,
    lineHeight: 20,
    textAlign: "center",
  },
  buyBtnSub: {
    fontSize: 12,
    color: "rgba(255,255,255,0.8)",
    marginTop: 2,
  },
  termsText: {
    fontSize: 12,
    color: theme.colors.textTertiary,
    marginTop: 10,
    textAlign: "center",
    lineHeight: 17,
  },

  faqRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 12,
    gap: 10,
  },
  faqQ: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: theme.colors.text,
  },
  faqA: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    lineHeight: 20,
    paddingBottom: 12,
    paddingRight: 24,
  },
});
