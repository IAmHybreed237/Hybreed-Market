import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Polyline } from "react-native-svg";
import {
  formatPrice,
  mediaAsset,
  type HistoryItem,
} from "../lib/data";
import { getPendingReturnItem } from "../lib/return-nav";

const C = {
  bg: "#F5F5F7",
  card: "#FFFFFF",
  text: "#1F1F23",
  muted: "#8A8A96",
  faint: "#B5B5C0",
  border: "#E4E4EA",
  tile: "#F0F0F3",
  blue: "#2563EB",
  blueBg: "#EFF6FF",
};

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

const InfoIcon = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
    <Circle cx={12} cy={12} r={9} stroke={C.blue} strokeWidth={1.8} />
    <Path
      d="M12 11v5"
      stroke={C.blue}
      strokeWidth={2}
      strokeLinecap="round"
    />
    <Path
      d="M12 7.5h.01"
      stroke={C.blue}
      strokeWidth={2.4}
      strokeLinecap="round"
    />
  </Svg>
);

const QrGlyph = () => (
  <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
    <Path
      d="M4 4h6v6H4V4zm10 0h6v6h-6V4zM4 14h6v6H4v-6zm10 0h2v2h-2v-2zm4 0h2v2h-2v-2zm-4 4h2v2h-2v-2zm4 0h2v2h-2v-2z"
      fill={C.muted}
    />
  </Svg>
);

const Radio = ({ on }: { on: boolean }) => (
  <View style={[styles.radioOuter, on && styles.radioOuterOn]}>
    {on ? <View style={styles.radioInner} /> : null}
  </View>
);

const fmtPurchaseDate = (item: HistoryItem) => {
  if (!item.timestamp) return item.dateLabel ?? "";
  const d = new Date(item.timestamp);
  const months = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
};

const stickerRef = (item: HistoryItem) => {
  if (item.orderDisplayId != null) return `HB-${item.orderDisplayId}`;
  return `HB-${item.id.slice(-6).toUpperCase()}`;
};

const REASONS = [
  { id: "defective", label: "Defective" },
  { id: "wrong_or_incomplete", label: "Wrong or incomplete" },
  { id: "used_or_damaged", label: "Used or damaged" },
] as const;

export default function ReturnReasonScreen() {
  const insets = useSafeAreaInsets();
  const item = getPendingReturnItem();
  const [reason, setReason] = useState<string | null>(null);

  return (
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={[styles.headerBlock, { paddingTop: insets.top + 2 }]}>
        <View style={styles.headerRow}>
          <Pressable
            onPress={() =>
              router.canGoBack() ? router.back() : router.push("/returns" as never)
            }
            hitSlop={10}
            accessibilityLabel="Back"
            style={styles.backBtn}
          >
            <BackIcon />
          </Pressable>
          <View style={{ flex: 1, alignItems: "center" }}>
            <Text style={styles.headerTitle}>Select reason</Text>
          </View>
          <View style={styles.backBtn} />
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          {item ? (
            <View style={styles.productRow}>
              <View style={styles.thumbWrap}>
                {item.image ? (
                  <Image
                    source={{ uri: mediaAsset(item.image, "thumb") }}
                    style={styles.thumb}
                    contentFit="cover"
                  />
                ) : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.itemTitle} numberOfLines={2}>
                  {item.title}
                </Text>
                <View style={styles.refPill}>
                  <QrGlyph />
                  <Text style={styles.refText}>{stickerRef(item)}</Text>
                </View>
                <Text style={styles.priceText}>
                  {formatPrice(item.price, item.currency ?? "XAF")}
                  {item.timestamp ? `  ·  ${fmtPurchaseDate(item)}` : ""}
                </Text>
              </View>
            </View>
          ) : null}

          <Text style={styles.sectionHeading}>Reason for return</Text>

          <View style={styles.infoRow}>
            <InfoIcon />
            <Text style={styles.infoTitle}>Not as expected</Text>
          </View>
          <Text style={styles.infoBody}>
            If the item arrived as described but simply isn't what you hoped
            for, you can't send it back — but you can list it on resale and
            earn your money back that way.
          </Text>

          <Pressable
            style={styles.resaleCard}
            onPress={() => router.push("/(tabs)/catalog/secondhand" as never)}
          >
            <Image
              source={resaleBadge}
              style={styles.resaleImg}
              contentFit="contain"
            />
            <Text style={styles.resaleText}>Or sell it now as second hand</Text>
          </Pressable>
        </View>

        <View style={styles.reasonList}>
          {REASONS.map(r => (
            <Pressable
              key={r.id}
              style={styles.reasonRow}
              onPress={() => setReason(r.id)}
            >
              <Radio on={reason === r.id} />
              <Text style={styles.reasonLabel}>{r.label}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
        <Pressable
          style={[styles.cta, !reason && styles.ctaDisabled]}
          disabled={!reason}
          onPress={() => {
            // next step: details + submit
          }}
        >
          <Text style={styles.ctaText}>Continue</Text>
        </Pressable>
      </View>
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
    fontWeight: "600",
    color: C.text,
    textAlign: "center",
  },
  scroll: { flex: 1 },
  content: { paddingTop: 8, gap: 8, paddingBottom: 16 },
  card: {
    backgroundColor: C.card,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  productRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  thumbWrap: {
    width: 64,
    height: 64,
    borderRadius: 12,
    backgroundColor: C.tile,
    overflow: "hidden",
  },
  thumb: { width: 64, height: 64 },
  itemTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: C.text,
  },
  refPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 4,
    alignSelf: "flex-start",
    backgroundColor: C.tile,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  refText: {
    fontSize: 11,
    fontWeight: "600",
    color: C.muted,
    letterSpacing: 0.4,
  },
  priceText: {
    fontSize: 13,
    fontWeight: "600",
    color: C.muted,
    marginTop: 4,
  },
  sectionHeading: {
    fontSize: 16,
    fontWeight: "700",
    color: C.text,
    marginTop: 18,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: C.text,
  },
  infoBody: {
    fontSize: 13,
    color: C.muted,
    lineHeight: 19,
    marginTop: 6,
  },
  resaleCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.blueBg,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    marginTop: 14,
  },
  resaleImg: { width: 32, height: 32 },
  resaleText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
    color: C.blue,
  },
  reasonList: {
    backgroundColor: C.card,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  reasonRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  reasonLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: C.text,
  },
  radioOuter: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: C.faint,
    alignItems: "center",
    justifyContent: "center",
  },
  radioOuterOn: { borderColor: C.blue },
  radioInner: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: C.blue,
  },
  footer: {
    paddingHorizontal: 14,
    paddingTop: 10,
    backgroundColor: C.bg,
  },
  cta: {
    backgroundColor: C.blue,
    borderRadius: 18,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaDisabled: { opacity: 0.4 },
  ctaText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
  },
});
