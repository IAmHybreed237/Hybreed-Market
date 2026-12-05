import AsyncStorage from "@react-native-async-storage/async-storage";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Polyline } from "react-native-svg";
import {
  createAnimatedComponent,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { SkeletonBox } from "../components/Skeleton";
import { StackTabBar } from "../components/WebTabBar";
import { WhatsAppGate } from "../components/WhatsAppGate";
import {
  formatPrice,
  getCustomer,
  listHistoryItems,
  mediaAsset,
  type Customer,
  type HistoryItem,
} from "../lib/data";
import { setPendingReturnItem } from "../lib/return-nav";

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

const { height: SCREEN_H } = Dimensions.get("window");
const SheetPanel = createAnimatedComponent(View as any);

/** Same convention as the other sheets: static backdrop, panel slides up. */
const SlideSheet = ({
  style,
  children,
}: {
  style?: object;
  children: React.ReactNode;
}) => {
  const slideY = useSharedValue(SCREEN_H);
  useEffect(() => {
    slideY.value = withTiming(0, {
      duration: 280,
      easing: Easing.bezier(0.32, 0.72, 0, 1),
    });
  }, [slideY]);
  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: slideY.value }],
  }));
  return <SheetPanel style={[style, anim]}>{children}</SheetPanel>;
};

const SearchGlyph = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
    <Circle cx={11} cy={11} r={7} stroke={C.muted} strokeWidth={1.8} />
    <Path
      d="M16.5 16.5L21 21"
      stroke={C.muted}
      strokeWidth={1.8}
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

const SheetClose = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Path
      d="M6 6l12 12M18 6L6 18"
      stroke={C.muted}
      strokeWidth={2.2}
      strokeLinecap="round"
    />
  </Svg>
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

const ReturnPickerSheet = ({
  visible,
  onClose,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onPick: (item: HistoryItem) => void;
}) => {
  const insets = useSafeAreaInsets();
  const [items, setItems] = useState<HistoryItem[] | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!visible) return;
    setItems(null);
    setQuery("");
    listHistoryItems().then(list => {
      setItems(
        list.filter(
          it => it.status !== "cancelled" && it.status !== "cancelled_by_seller",
        ),
      );
    });
  }, [visible]);

  const shown = useMemo(() => {
    if (!items) return [];
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      it =>
        it.title.toLowerCase().includes(q) ||
        stickerRef(it).toLowerCase().includes(q) ||
        (it.itemId ?? "").toLowerCase().includes(q) ||
        String(it.orderDisplayId ?? "").includes(q),
    );
  }, [items, query]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <View style={sheetStyles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <SlideSheet
            style={[
              sheetStyles.panel,
              { paddingBottom: insets.bottom + 8, height: SCREEN_H * 0.86 },
            ]}
          >
            <View style={sheetStyles.grabber} />
            <View style={sheetStyles.headerRow}>
              <Text style={sheetStyles.headerTitle}>Item you want to return</Text>
              <Pressable onPress={onClose} hitSlop={10} accessibilityLabel="Close">
                <SheetClose />
              </Pressable>
            </View>

            <View style={sheetStyles.searchBar}>
              <SearchGlyph />
              <TextInput
                style={sheetStyles.searchInput}
                placeholder="Type name, item no, or HB sticker,…"
                placeholderTextColor={C.muted}
                value={query}
                onChangeText={setQuery}
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            {items === null ? (
              <View style={sheetStyles.list}>
                {[0, 1, 2, 3].map(i => (
                  <View key={i} style={sheetStyles.row}>
                    <SkeletonBox style={{ width: 64, height: 64, borderRadius: 12 }} />
                    <View style={{ flex: 1, gap: 8 }}>
                      <SkeletonBox style={{ width: "70%", height: 14 }} />
                      <SkeletonBox style={{ width: "45%", height: 12 }} />
                      <SkeletonBox style={{ width: "55%", height: 12 }} />
                    </View>
                  </View>
                ))}
              </View>
            ) : shown.length === 0 ? (
              <View style={sheetStyles.emptyWrap}>
                <Text style={sheetStyles.emptyText}>
                  {items.length === 0
                    ? "No purchased items yet"
                    : "No items match your search"}
                </Text>
              </View>
            ) : (
              <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={sheetStyles.list}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                {shown.map(it => (
                  <Pressable
                    key={it.id}
                    style={sheetStyles.row}
                    onPress={() => onPick(it)}
                  >
                    <View style={sheetStyles.thumbWrap}>
                      {it.image ? (
                        <Image
                          source={{ uri: mediaAsset(it.image, "thumb") }}
                          style={sheetStyles.thumb}
                          contentFit="cover"
                        />
                      ) : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={sheetStyles.itemTitle} numberOfLines={2}>
                        {it.title}
                      </Text>
                      <View style={sheetStyles.refRow}>
                        <QrGlyph />
                        <Text style={sheetStyles.refText}>{stickerRef(it)}</Text>
                      </View>
                      <Text style={sheetStyles.priceText}>
                        {formatPrice(it.price, it.currency ?? "XAF")}
                        {it.timestamp ? `  ·  ${fmtPurchaseDate(it)}` : ""}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            )}
          </SlideSheet>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
};

export default function ReturnsScreen() {
  const insets = useSafeAreaInsets();
  const [bannerVisible, setBannerVisible] = useState(true);
  const [faqOpen, setFaqOpen] = useState(false);
  const [faqIdx, setFaqIdx] = useState<number | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [gateOpen, setGateOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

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
      setPickerOpen(true);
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

      <ReturnPickerSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={item => {
          setPickerOpen(false);
          setPendingReturnItem(item);
          router.push("/return-reason" as never);
        }}
      />

      <WhatsAppGate
        visible={gateOpen}
        reason="Return requests are tied to your orders, so we need your WhatsApp number first."
        onClose={() => setGateOpen(false)}
        onDone={c => {
          setGateOpen(false);
          setCustomer(c);
          setPickerOpen(true);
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
    fontWeight: "600",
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
  content: { paddingTop: 8, gap: 8, flexGrow: 1 },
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
    fontSize: 12,
    fontWeight: "700",
    color: C.text,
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
    borderRadius: 18,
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

const sheetStyles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
    justifyContent: "flex-end",
  },
  panel: {
    backgroundColor: C.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 14,
    overflow: "hidden",
  },
  grabber: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.border,
    alignSelf: "center",
    marginTop: 10,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 12,
    marginBottom: 12,
  },
  headerTitle: {
    flex: 1,
    fontSize: 17,
    fontWeight: "700",
    color: C.text,
    textAlign: "center",
    marginRight: -20,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    height: 44,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: C.tile,
    marginBottom: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: C.text,
    paddingVertical: 0,
  },
  list: { paddingVertical: 6, gap: 2 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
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
  refRow: {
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
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyText: { fontSize: 14, color: C.muted },
});
