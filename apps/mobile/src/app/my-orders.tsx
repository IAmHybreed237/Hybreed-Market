import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Polyline } from "react-native-svg";
import { SkeletonBox } from "../components/Skeleton";
import { StackTabBar } from "../components/WebTabBar";
import BuyerOrders from "../components/BuyerOrders";
import {
  formatXaf,
  getSellerOrders,
  getSellerState,
  mediaAsset,
  type SellerOrder,
  type SellerOrderBucket,
} from "../lib/data";

const C = {
  bg: "#F5F5F7",
  card: "#FFFFFF",
  text: "#1F1F23",
  muted: "#8A8A96",
  tile: "#F0F0F3",
  blue: "#2563EB",
  green: "#16A34A",
  amber: "#B45309",
  red: "#DC2626",
};

const BackIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="15 18 9 12 15 6"
      stroke={C.muted}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const Chevron = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24" stroke={C.muted}>
    <Polyline
      points="9 18 15 12 9 6"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const BoxIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" stroke={C.muted}>
    <Path
      d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.27 6.96L12 12.01l8.73-5.05M12 22.08V12"
      fill="none"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const WhatsAppIcon = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24" stroke="#FFFFFF">
    <Path
      d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
      fill="none"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const timeAgo = (iso?: string) => {
  if (!iso) return "";
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getFullYear()).slice(-2)}`;
};

const paymentMeta = (o: SellerOrder): { label: string; color: string } => {
  if (o.status === "canceled") return { label: "Cancelled", color: C.muted };
  switch (o.payment_status) {
    case "captured":
      return { label: "Paid", color: C.green };
    case "authorized":
    case "partially_captured":
      return { label: "Paid", color: C.green };
    case "refunded":
    case "partially_refunded":
      return { label: "Refunded", color: C.muted };
    default:
      return { label: "Awaiting payment", color: C.amber };
  }
};

const STATUS_LABEL: Record<string, string> = {
  not_fulfilled: "To prepare",
  partially_fulfilled: "To prepare",
  fulfilled: "Ready to hand off",
  shipped: "On the way",
  partially_shipped: "Partly sent",
  out_for_delivery: "Out for delivery",
  partially_delivered: "Partly delivered",
  delivered: "Delivered",
  canceled: "Cancelled",
  returned: "Returned",
  partially_returned: "Returned",
};

const statusOf = (o: SellerOrder): { label: string; color: string } => {
  if (o.status === "canceled") return { label: "Cancelled", color: C.muted };
  const f = o.fulfillment_status ?? "not_fulfilled";
  const label = STATUS_LABEL[f] ?? "Processing";
  if (o.bucket === "action") return { label, color: C.amber };
  if (o.bucket === "progress") return { label, color: C.blue };
  if (f === "delivered") return { label, color: C.green };
  return { label, color: C.muted };
};

const SECTION_META: Record<
  SellerOrderBucket,
  { title: string; accent: string }
> = {
  action: { title: "Needs you", accent: C.amber },
  progress: { title: "On the way", accent: C.blue },
  done: { title: "Done", accent: C.muted },
};

const buyerWaLink = (o: SellerOrder) => {
  const digits = (o.buyer.phone ?? "").replace(/[^\d]/g, "");
  if (!digits) return null;
  const msg = `Hi ${o.buyer.name}, this is about your Hybreed order #${o.display_id ?? ""} (${o.items
    .map(i => i.title)
    .join(", ")}).`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
};

export default function MyOrders() {
  const insets = useSafeAreaInsets();
  const [isSeller, setIsSeller] = useState<boolean | null>(null);
  const [data, setData] = useState<{
    orders: SellerOrder[];
    counts: Record<SellerOrderBucket, number>;
  } | null>(null);
  const [selected, setSelected] = useState<SellerOrder | null>(null);

  useEffect(() => {
    let alive = true;
    getSellerState().then(ss => {
      if (!alive) return;
      const seller = !!ss?.seller;
      setIsSeller(seller);
      if (seller) {
        getSellerOrders().then(r => {
          if (alive) setData(r);
        });
      }
    });
    return () => {
      alive = false;
    };
  }, []);

  // buyers get the shopping-facing page — the seller console below is for
  // shop owners and stays exactly as it was
  if (isSeller === false) {
    return (
      <SafeAreaView style={styles.safe} edges={[]}>
        <BuyerOrders />
        <StackTabBar />
      </SafeAreaView>
    );
  }

  const sections = (["action", "progress", "done"] as SellerOrderBucket[])
    .map(b => ({
      bucket: b,
      title: SECTION_META[b].title,
      accent: SECTION_META[b].accent,
      data: (data?.orders ?? []).filter(o => o.bucket === b),
    }))
    .filter(s => s.data.length > 0);

  const renderOrder = ({ item }: { item: SellerOrder }) => {
    const first = item.items[0];
    const extra = item.items.length - 1;
    const pay = paymentMeta(item);
    const st = statusOf(item);
    return (
      <Pressable style={styles.row} onPress={() => setSelected(item)}>
        <View style={styles.thumbWrap}>
          {first?.thumbnail ? (
            <Image
              source={{ uri: mediaAsset(first.thumbnail, "thumb") }}
              style={styles.thumb}
            />
          ) : (
            <BoxIcon />
          )}
        </View>
        <View style={styles.rowText}>
          <Text style={styles.title} numberOfLines={1}>
            {first?.title ?? "Order"}
            {first?.variant ? ` — ${first.variant}` : ""}
            {first ? ` ×${first.quantity}` : ""}
            {extra > 0 ? ` +${extra}` : ""}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {item.buyer.name} · {timeAgo(item.created_at)}
          </Text>
          <View style={styles.moneyRow}>
            <Text style={styles.total}>{formatXaf(item.total)}</Text>
            <View style={[styles.chip, { backgroundColor: `${pay.color}1A` }]}>
              <Text style={[styles.chipText, { color: pay.color }]}>
                {pay.label}
              </Text>
            </View>
          </View>
        </View>
        <View style={styles.statusCol}>
          <Text style={[styles.statusText, { color: st.color }]}>
            {st.label}
          </Text>
          <Chevron />
        </View>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={[styles.headerBar, { paddingTop: insets.top }]}>
        <View style={styles.topBar}>
          <Pressable
            style={styles.backBtn}
            onPress={() =>
              router.canGoBack() ? router.back() : router.push("/(tabs)" as never)
            }
          >
            <BackIcon />
          </Pressable>
          <Text style={styles.headerTitle}>Orders</Text>
          {(data?.counts.action ?? 0) > 0 && (
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>
                {data!.counts.action} to handle
              </Text>
            </View>
          )}
        </View>
      </View>

      {data === null ? (
        <View style={styles.list}>
          {[0, 1, 2].map(i => (
            <View key={i} style={styles.row}>
              <SkeletonBox style={{ width: 56, height: 56, borderRadius: 14 }} />
              <View style={styles.rowText}>
                <SkeletonBox style={{ width: 160, height: 15 }} />
                <SkeletonBox style={{ width: 100, height: 12, marginTop: 6 }} />
                <SkeletonBox style={{ width: 70, height: 14, marginTop: 8 }} />
              </View>
            </View>
          ))}
        </View>
      ) : sections.length === 0 ? (
        <View style={styles.empty}>
          <BoxIcon />
          <Text style={styles.emptyTitle}>No orders yet</Text>
          <Text style={styles.emptySub}>
            When buyers order from your shop, they'll appear here.
          </Text>
        </View>
      ) : (
        <SectionList
          sections={sections}
          keyExtractor={o => o.id}
          renderItem={renderOrder}
          renderSectionHeader={({ section }) => (
            <View style={styles.sectionHead}>
              <View
                style={[styles.sectionDot, { backgroundColor: section.accent }]}
              />
              <Text style={styles.sectionTitle}>{section.title}</Text>
              <Text style={styles.sectionCount}>{section.data.length}</Text>
            </View>
          )}
          contentContainerStyle={styles.list}
          stickySectionHeadersEnabled={false}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* order detail sheet */}
      <Modal
        visible={!!selected}
        transparent
        animationType="slide"
        onRequestClose={() => setSelected(null)}
      >
        <Pressable style={styles.sheetBg} onPress={() => setSelected(null)} />
        {selected && (
          <View
            style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}
          >
            <View style={styles.sheetHandle} />
            <View style={styles.sheetHead}>
              <Text style={styles.sheetTitle}>
                Order #{selected.display_id ?? selected.id.slice(-6)}
              </Text>
              <Text style={styles.sheetSub}>
                {timeAgo(selected.created_at)} ·{" "}
                {statusOf(selected).label}
              </Text>
            </View>
            <ScrollView style={styles.sheetItems}>
              {selected.items.map(i => (
                <View key={i.id} style={styles.sheetItem}>
                  <View style={styles.sheetThumb}>
                    {i.thumbnail ? (
                      <Image
                        source={{ uri: mediaAsset(i.thumbnail, "thumb") }}
                        style={styles.thumb}
                      />
                    ) : (
                      <BoxIcon />
                    )}
                  </View>
                  <View style={styles.rowText}>
                    <Text style={styles.title} numberOfLines={2}>
                      {i.title}
                      {i.variant ? ` — ${i.variant}` : ""}
                    </Text>
                    <Text style={styles.sub}>
                      ×{i.quantity}
                      {i.unit_price != null
                        ? ` · ${formatXaf(i.unit_price)}`
                        : ""}
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>
            <View style={styles.sheetTotal}>
              <Text style={styles.sheetTotalLabel}>You earn</Text>
              <Text style={styles.sheetTotalValue}>
                {formatXaf(selected.total)}
              </Text>
            </View>
            <View style={styles.sheetBuyer}>
              <View style={styles.rowText}>
                <Text style={styles.buyerLabel}>Buyer</Text>
                <Text style={styles.buyerName}>{selected.buyer.name}</Text>
              </View>
              {buyerWaLink(selected) && (
                <Pressable
                  style={styles.waBtn}
                  onPress={() => Linking.openURL(buyerWaLink(selected)!)}
                >
                  <WhatsAppIcon />
                  <Text style={styles.waBtnText}>Message</Text>
                </Pressable>
              )}
            </View>
            <Pressable
              style={styles.sheetClose}
              onPress={() => setSelected(null)}
            >
              <Text style={styles.sheetCloseText}>Close</Text>
            </Pressable>
          </View>
        )}
      </Modal>

      <StackTabBar />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  headerBar: {
    backgroundColor: C.card,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  topBar: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 18, fontWeight: "700", color: C.text },
  countPill: {
    backgroundColor: `${C.amber}1A`,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  countPillText: { fontSize: 12, fontWeight: "700", color: C.amber },
  list: { padding: 12, gap: 8, paddingBottom: 110 },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 14,
    paddingBottom: 6,
    paddingHorizontal: 4,
  },
  sectionDot: { width: 8, height: 8, borderRadius: 4 },
  sectionTitle: { fontSize: 14, fontWeight: "700", color: C.text },
  sectionCount: { fontSize: 13, fontWeight: "600", color: C.muted },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.card,
    borderRadius: 18,
    padding: 10,
  },
  thumbWrap: {
    width: 56,
    height: 56,
    borderRadius: 14,
    backgroundColor: C.tile,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumb: { width: 56, height: 56 },
  rowText: { flex: 1, minWidth: 0 },
  title: { fontSize: 14, fontWeight: "600", color: C.text },
  sub: { fontSize: 13, color: C.muted, marginTop: 2 },
  moneyRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
  },
  total: { fontSize: 14, fontWeight: "700", color: C.text },
  chip: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  chipText: { fontSize: 11, fontWeight: "700" },
  statusCol: { alignItems: "flex-end", gap: 6 },
  statusText: { fontSize: 12, fontWeight: "700" },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 24,
  },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: C.text },
  emptySub: { fontSize: 14, color: C.muted, textAlign: "center" },
  sheetBg: { flex: 1, backgroundColor: "rgba(0,0,0,0.35)" },
  sheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 10,
    maxHeight: "80%",
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.tile,
    alignSelf: "center",
    marginBottom: 12,
  },
  sheetHead: { marginBottom: 12 },
  sheetTitle: { fontSize: 18, fontWeight: "700", color: C.text },
  sheetSub: { fontSize: 13, color: C.muted, marginTop: 2 },
  sheetItems: { maxHeight: 260 },
  sheetItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  sheetThumb: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: C.tile,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  sheetTotal: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.tile,
    paddingVertical: 12,
    marginTop: 4,
  },
  sheetTotalLabel: { fontSize: 14, color: C.muted },
  sheetTotalValue: { fontSize: 17, fontWeight: "700", color: C.text },
  sheetBuyer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
  },
  buyerLabel: { fontSize: 12, color: C.muted },
  buyerName: { fontSize: 15, fontWeight: "600", color: C.text, marginTop: 1 },
  waBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.green,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
  },
  waBtnText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  sheetClose: {
    alignItems: "center",
    paddingVertical: 12,
    marginTop: 4,
  },
  sheetCloseText: { fontSize: 15, fontWeight: "600", color: C.muted },
});
