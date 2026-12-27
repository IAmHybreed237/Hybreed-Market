import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { Image } from "expo-image";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Polyline } from "react-native-svg";
import { loadActiveItems, type ActiveItem } from "./ActiveOrdersRow";
import { CssGradient } from "./CssGradient";
import { SkeletonBox } from "./Skeleton";
import {
  getReviewQueue,
  mediaAsset,
  submitProductReview,
  type ReviewQueueItem,
} from "../lib/data";
import { shortProductName } from "../lib/product-name";
import { useT } from "../lib/i18n";

const C = {
  bg: "#F5F5F7",
  card: "#FFFFFF",
  text: "#1F1F23",
  muted: "#8A8A96",
  blue: "#2563EB",
  green: "#16A34A",
  amber: "#D97706",
};

const SUPPORT_WA = "https://wa.me/237654146237";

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

const Star = ({ filled, onPress }: { filled: boolean; onPress: () => void }) => (
  <Pressable onPress={onPress} hitSlop={6}>
    <Svg width={34} height={34} viewBox="0 0 24 24">
      <Path
        d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.1-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9 2.9-6z"
        fill={filled ? "#F59E0B" : "none"}
        stroke={filled ? "#F59E0B" : "#C9C9D1"}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
    </Svg>
  </Pressable>
);

/** Buyer-facing orders body — delivery status, history, ads, review prompts. */
export default function BuyerOrders() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width: screenW } = useWindowDimensions();
  // same height as the home hero ad banners ((w - 12) * 400 / 750)
  const adHeight = (((screenW - 12) * 400) / 750) * 0.85;
  const [items, setItems] = useState<ActiveItem[] | null>(null);
  const [queue, setQueue] = useState<ReviewQueueItem[]>([]);
  const [reviewing, setReviewing] = useState<ReviewQueueItem | null>(null);
  const [rating, setRating] = useState(0);
  const [note, setNote] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState<Set<string>>(new Set());

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      void loadActiveItems().then(r => {
        if (alive) setItems(r);
      });
      void getReviewQueue().then(q => {
        if (alive) setQueue(q);
      });
      return () => {
        alive = false;
      };
    }, []),
  );

  const openReview = (item: ReviewQueueItem) => {
    setReviewing(item);
    setRating(0);
    setNote("");
  };

  const submitReview = async () => {
    if (!reviewing || rating === 0 || sending) return;
    setSending(true);
    const res = await submitProductReview({
      order_id: reviewing.order_id,
      product_id: reviewing.product_id,
      rating,
      customer_note: note.trim() || null,
    });
    setSending(false);
    if (res.ok) {
      setDone(s => new Set(s).add(reviewing.id));
      setReviewing(null);
    }
  };

  const pendingReviews = queue.filter(q => !done.has(q.id));
  const active = items ?? [];

  return (
    <>
    <View style={[styles.headerBar, { paddingTop: insets.top }]}>
      <View style={styles.topBar}>
        <Pressable
          style={styles.backBtn}
          onPress={() =>
            router.canGoBack() ? router.back() : router.push("/(tabs)" as never)
          }
          hitSlop={8}
          accessibilityLabel={t("shared.back")}
        >
          <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
            <Polyline
              points="15 18 9 12 15 6"
              stroke={C.muted}
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </Pressable>
        <View style={styles.headerTitleWrap} pointerEvents="none">
          <Text style={styles.headerTitle}>{t("orders.title")}</Text>
        </View>
        <View style={styles.headerSpacer} />
      </View>
    </View>
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 110 }]}
      showsVerticalScrollIndicator={false}
    >
      {/* 1) history */}
      <Pressable
        style={styles.historyCard}
        onPress={() => router.push("/history" as never)}
      >
        <Image
          source={require("../../assets/img/history-bag.png")}
          style={styles.historyIcon}
          contentFit="contain"
        />
        <Text style={styles.historyLabel}>{t("orders.history")}</Text>
        <Chevron />
      </Pressable>

      {/* 2) delivery status / empty state */}
      <View style={[styles.card, styles.statusCard]}>
        {items === null ? (
          <View style={{ alignItems: "center", paddingVertical: 18 }}>
            <SkeletonBox style={{ width: 130, height: 15 }} />
            <SkeletonBox style={{ width: 210, height: 12, marginTop: 10 }} />
          </View>
        ) : active.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Text style={styles.emptyTitle}>{t("orders.empty_title")}</Text>
            <Text style={styles.emptySub}>
              {t("orders.empty_buyer_sub")}
            </Text>
            <Pressable
              onPress={() => Linking.openURL(SUPPORT_WA)}
              hitSlop={8}
              accessibilityLabel={t("orders.contact_support")}
            >
              <Text style={styles.supportText}>{t("orders.contact_support")}</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={styles.cardHead}>{t("orders.delivery_details")}</Text>
            {active.map((it, idx) => (
              <Pressable
                key={it.id}
                style={[styles.activeRow, idx > 0 && styles.rowBorder]}
                onPress={() => router.push(`/order/${it.orderId}` as never)}
              >
                {it.thumb ? (
                  <Image
                    source={{ uri: mediaAsset(it.thumb, "thumb") }}
                    style={styles.activeThumb}
                    contentFit="cover"
                    transition={150}
                  />
                ) : (
                  <View style={[styles.activeThumb, styles.activeThumbEmpty]} />
                )}
                <View style={styles.activeText}>
                  <Text
                    style={[
                      styles.activeStatus,
                      it.status === "ready"
                        ? { color: C.green }
                        : { color: C.amber },
                    ]}
                    numberOfLines={1}
                  >
                    {it.status === "ready" ? t("profile.ready_pickup") : t("profile.getting_ready")}
                  </Text>
                  <Text style={styles.activePlace} numberOfLines={1}>
                    {it.place}
                  </Text>
                  <Text style={styles.activeDeadline} numberOfLines={1}>
                    {it.deadline}
                  </Text>
                </View>
                <Chevron />
              </Pressable>
            ))}
          </>
        )}
      </View>

      {/* 3) advert banner */}
      <View style={[styles.promoCard, { height: adHeight }]}>
        <CssGradient
          angle={120}
          stops={[
            { offset: 0, color: "#2563EB" },
            { offset: 1, color: "#60A5FA" },
          ]}
        />
        <View style={styles.promoTextWrap}>
          <Text style={styles.promoText}>{t("profile.promo_deals")}</Text>
        </View>
        <View style={styles.promoAd}>
          <Text style={styles.promoAdText}>{t("hero.ad")}</Text>
        </View>
      </View>

      {/* 4) review queue */}
      {pendingReviews.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.cardHead}>{t("orders.waiting_review")}</Text>
          {pendingReviews.map((item, idx) => (
            <Pressable
              key={item.id}
              style={[styles.reviewRow, idx > 0 && styles.rowBorder]}
              onPress={() => openReview(item)}
            >
              {item.thumbnail ? (
                <Image
                  source={{ uri: mediaAsset(item.thumbnail, "thumb") }}
                  style={styles.reviewThumb}
                  contentFit="cover"
                  transition={150}
                />
              ) : (
                <View style={[styles.reviewThumb, styles.activeThumbEmpty]} />
              )}
              <View style={styles.reviewTextCol}>
                <Text style={styles.reviewTitle} numberOfLines={1}>
                  {shortProductName(item.title)}
                </Text>
                <Text style={styles.reviewSeller} numberOfLines={1}>
                  {item.seller || t("orders.seller_fallback")}
                </Text>
                <Text style={styles.reviewPrompt}>{t("orders.tap_to_review")}</Text>
              </View>
              <Chevron />
            </Pressable>
          ))}
        </View>
      )}

      {/* review composer sheet */}
      <Modal
        visible={!!reviewing}
        transparent
        animationType="fade"
        onRequestClose={() => setReviewing(null)}
      >
        <Pressable style={styles.sheetBackdrop} onPress={() => setReviewing(null)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            {reviewing && (
              <>
                <View style={styles.sheetProductRow}>
                  {reviewing.thumbnail ? (
                    <Image
                      source={{ uri: mediaAsset(reviewing.thumbnail, "thumb") }}
                      style={styles.sheetThumb}
                      contentFit="cover"
                    />
                  ) : (
                    <View style={[styles.sheetThumb, styles.activeThumbEmpty]} />
                  )}
                  <Text style={styles.sheetTitle} numberOfLines={2}>
                    {shortProductName(reviewing.title)}
                  </Text>
                </View>
                <Text style={styles.sheetQuestion}>{t("orders.how_was_it")}</Text>
                <View style={styles.starsRow}>
                  {[1, 2, 3, 4, 5].map(n => (
                    <Star
                      key={n}
                      filled={n <= rating}
                      onPress={() => setRating(n)}
                    />
                  ))}
                </View>
                <TextInput
                  style={styles.noteInput}
                  placeholder={t("orders.review_placeholder")}
                  placeholderTextColor={C.muted}
                  value={note}
                  onChangeText={setNote}
                  multiline
                />
                <Pressable
                  style={[
                    styles.submitBtn,
                    (rating === 0 || sending) && { opacity: 0.45 },
                  ]}
                  onPress={submitReview}
                  disabled={rating === 0 || sending}
                >
                  {sending ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <Text style={styles.submitText}>{t("orders.send_review")}</Text>
                  )}
                </Pressable>
              </>
            )}
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  headerBar: {
    backgroundColor: C.card,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    paddingVertical: 10,
    gap: 4,
  },
  headerTitleWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
  },
  headerSpacer: { width: 40 },
  backBtn: { padding: 6 },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: C.text,
    letterSpacing: -0.3,
  },
  scroll: { flex: 1, backgroundColor: C.bg },
  body: { paddingHorizontal: 8, paddingTop: 8, gap: 8 },
  historyCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: C.card,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 17,
  },
  historyIcon: { width: 24, height: 26 },
  historyLabel: {
    flex: 1,
    fontSize: 18,
    fontWeight: "500",
    color: C.text,
    letterSpacing: -0.2,
  },
  card: {
    backgroundColor: C.card,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  statusCard: { marginHorizontal: -8 },
  emptyWrap: { alignItems: "center", paddingBottom: 6 },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: C.text,
    letterSpacing: -0.2,
  },
  emptySub: {
    fontSize: 13,
    color: C.muted,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 18,
    paddingHorizontal: 20,
  },
  supportText: {
    fontSize: 15,
    fontWeight: "700",
    color: C.blue,
    marginTop: 14,
  },
  cardHead: {
    fontSize: 15,
    fontWeight: "700",
    color: C.text,
    letterSpacing: -0.2,
    marginBottom: 6,
  },
  activeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
  },
  rowBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#ECECF1",
  },
  activeThumb: {
    width: 44,
    height: 54,
    borderRadius: 9,
    backgroundColor: "#E4E4EB",
  },
  activeThumbEmpty: { backgroundColor: "#E4E4EB" },
  activeText: { flex: 1, minWidth: 0 },
  activeStatus: { fontSize: 14, fontWeight: "700" },
  activePlace: { fontSize: 13, color: C.text, marginTop: 2 },
  activeDeadline: { fontSize: 12, color: C.muted, marginTop: 1 },
  promoCard: {
    borderRadius: 20,
    overflow: "hidden",
    justifyContent: "center",
  },
  promoTextWrap: { paddingHorizontal: 18 },
  promoText: {
    fontSize: 17,
    fontWeight: "800",
    color: "#fff",
    letterSpacing: -0.3,
    lineHeight: 21,
  },
  promoAd: {
    position: "absolute",
    bottom: 10,
    right: 12,
    backgroundColor: "rgba(255,255,255,0.25)",
    borderRadius: 4,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  promoAdText: { fontSize: 10, fontWeight: "700", color: "#fff" },
  reviewRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
  },
  reviewThumb: { width: 44, height: 54, borderRadius: 9 },
  reviewTextCol: { flex: 1, minWidth: 0 },
  reviewTitle: { fontSize: 14, fontWeight: "600", color: C.text },
  reviewSeller: { fontSize: 12, color: C.muted, marginTop: 1 },
  reviewPrompt: { fontSize: 13, fontWeight: "600", color: C.blue, marginTop: 4 },
  sheetBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15,15,20,0.45)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
  },
  sheetProductRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  sheetThumb: { width: 40, height: 48, borderRadius: 8 },
  sheetTitle: { flex: 1, fontSize: 15, fontWeight: "600", color: C.text },
  sheetQuestion: {
    fontSize: 18,
    fontWeight: "700",
    color: C.text,
    marginTop: 18,
    letterSpacing: -0.3,
  },
  starsRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
    justifyContent: "center",
  },
  noteInput: {
    backgroundColor: C.bg,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: C.text,
    marginTop: 16,
    minHeight: 72,
    textAlignVertical: "top",
  },
  submitBtn: {
    backgroundColor: C.blue,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 14,
  },
  submitText: { fontSize: 16, fontWeight: "700", color: "#fff" },
});
