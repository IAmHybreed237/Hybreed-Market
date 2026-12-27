import { languageTag, useT } from "../../lib/i18n";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { Image as ExpoImage } from "expo-image";
import { prefetchAll } from "../../lib/prefetch";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Polyline, Rect } from "react-native-svg";
import { ICONS as TAB_ICONS } from "../../components/WebTabBar";
import { SkeletonBox } from "../../components/Skeleton";
import { WhatsAppGate } from "../../components/WhatsAppGate";
import { useCart } from "../../lib/cart";
import {
  getCustomer,
  getCustomerName,
  getReviewQueue,
  mediaAsset,
  submitProductReview,
  type Customer,
  type ReviewQueueItem,
} from "../../lib/data";
import { shortProductName } from "../../lib/product-name";

/* ---------- icons ---------- */
const BackChevron = () => (
  <Svg width={28} height={28} viewBox="0 0 24 24">
    <Polyline
      points="15 18 9 12 15 6"
      fill="none"
      stroke="#2563EB"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
const Chevron = ({ color = "#8A8A96", size = 18 }: { color?: string; size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Polyline
      points="9 18 15 12 9 6"
      fill="none"
      stroke={color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
const UserSilhouette = () => (
  <Svg width={36} height={36} viewBox="0 0 24 24">
    <Path
      d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"
      fill="none"
      stroke="#8A8A96"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx={12} cy={7} r={4} fill="none" stroke="#8A8A96" strokeWidth={1.6} />
  </Svg>
);
const CardIcon = () => (
  <Svg width={32} height={32} viewBox="0 0 24 24">
    <Rect
      x={2}
      y={5}
      width={20}
      height={14}
      rx={2.5}
      fill="none"
      stroke="#1F1F23"
      strokeWidth={1.6}
    />
    <Path d="M2 10h20M6 15h4" fill="none" stroke="#1F1F23" strokeWidth={1.6} strokeLinecap="round" />
  </Svg>
);
const GearIcon = () => (
  <Svg width={32} height={32} viewBox="0 0 24 24">
    <Circle cx={12} cy={12} r={3} fill="none" stroke="#1F1F23" strokeWidth={1.6} />
    <Path
      d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1 1.55V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1-1.55 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.7 1.7 0 0 0 .34-1.87 1.7 1.7 0 0 0-1.55-1H3a2 2 0 1 1 0-4h.09a1.7 1.7 0 0 0 1.55-1 1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.7 1.7 0 0 0 1.87.34h.01a1.7 1.7 0 0 0 1-1.55V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1 1.55 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87v.01a1.7 1.7 0 0 0 1.55 1H21a2 2 0 1 1 0 4h-.09a1.7 1.7 0 0 0-1.55 1z"
      fill="none"
      stroke="#1F1F23"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
const DotsIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24">
    <Circle cx={5} cy={12} r={2} fill="#8A8A96" />
    <Circle cx={12} cy={12} r={2} fill="#8A8A96" />
    <Circle cx={19} cy={12} r={2} fill="#8A8A96" />
  </Svg>
);
const StarGlyph = ({ filled }: { filled: boolean }) => (
  <Svg width={32} height={32} viewBox="0 0 24 24">
    <Path
      d="M12 2l3 6.3L22 9.3l-5 4.9L18.2 21 12 17.8 5.8 21 7 14.2 2 9.3l7-1z"
      fill={filled ? "#F59E0B" : "none"}
      stroke={filled ? "#F59E0B" : "#D4D4DB"}
      strokeWidth={1.8}
      strokeLinejoin="round"
    />
  </Svg>
);

/* ---------- achievement placeholder art ---------- */
const AchievementArt = ({ kind, locked }: { kind: string; locked?: boolean }) => {
  const c = locked ? "#D4D4DB" : "#2563EB";
  const c2 = locked ? "#D4D4DB" : "#3B82F6";
  if (kind === "trophy")
    return (
      <Svg width={70} height={70} viewBox="0 0 70 70">
        <Path d="M22 14h26v10a13 13 0 0 1-26 0z" fill={c} />
        <Path
          d="M22 17h-8a8 8 0 0 0 8 10M48 17h8a8 8 0 0 1-8 10"
          stroke={c2}
          strokeWidth={4}
          fill="none"
          strokeLinecap="round"
        />
        <Rect x={30} y={38} width={10} height={8} fill={c2} />
        <Rect x={24} y={46} width={22} height={6} rx={3} fill={c} />
        <Circle cx={35} cy={22} r={5} fill={locked ? "#F0F0F3" : "#DBEAFE"} />
      </Svg>
    );
  if (kind === "gift")
    return (
      <Svg width={70} height={70} viewBox="0 0 70 70">
        <Rect x={14} y={28} width={42} height={28} rx={6} fill={c} />
        <Rect x={14} y={28} width={42} height={8} rx={4} fill={c2} />
        <Rect x={32} y={28} width={6} height={28} fill={locked ? "#F0F0F3" : "#DBEAFE"} />
        <Path d="M35 28c-6 0-9-4-7-8 2-3 7-2 7 4 0-6 5-7 7-4 2 4-1 8-7 8z" fill={c2} />
      </Svg>
    );
  return (
    <Svg width={70} height={70} viewBox="0 0 70 70">
      <Path d="M35 10l7.6 15.9 17.4 2.4-12.7 12.2 3.1 17.3L35 49.4 19.6 57.8l3.1-17.3L10 28.3l17.4-2.4z" fill={c} />
      <Circle cx={35} cy={35} r={8} fill={locked ? "#F0F0F3" : "#DBEAFE"} />
    </Svg>
  );
};

/* ---------- placeholder achievements (no backend yet) ---------- */
const ACHIEVEMENTS = [
  { id: "friend", name: "acc.ach_friend_name" as const, kind: "star", level: 2, progress: 65, desc: "acc.ach_invite" as const },
  { id: "sport", name: "acc.ach_sports_name" as const, kind: "trophy", level: 1, progress: 30, desc: "acc.ach_sports" as const },
  { id: "expert", name: "acc.ach_expert_name" as const, kind: "gift", level: 0, progress: 0, desc: "acc.ach_expert" as const },
];

const TAB_ITEMS = [
  { name: "index", route: "/(tabs)" },
  { name: "catalog", route: "/(tabs)/catalog" },
  { name: "wallet", route: "/(tabs)/wallet" },
  { name: "cart", route: "/(tabs)/cart" },
  { name: "profile", route: "/(tabs)/profile" },
] as const;

const HBMark = () => (
  <View style={styles.hbWrap}>
    <View style={styles.hbPill}>
      <Text style={styles.hbPillText}>HB</Text>
    </View>
    <Text style={styles.hbId}>id</Text>
  </View>
);

type ReviewSlide = ReviewQueueItem & { hidden?: boolean };

export default function AccountScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { itemCount } = useCart();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [gateOpen, setGateOpen] = useState(false);
  const [items, setItems] = useState<ReviewSlide[]>([]);
  const [loading, setLoading] = useState(true);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [sheet, setSheet] = useState<"achievement" | "menu" | "review" | null>(null);
  const [activeItem, setActiveItem] = useState<ReviewSlide | null>(null);
  const [activeAchievement, setActiveAchievement] = useState<(typeof ACHIEVEMENTS)[number] | null>(null);
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const name = getCustomerName(customer);
  const phone =
    customer?.phone ??
    (typeof customer?.metadata?.whatsapp === "string"
      ? (customer.metadata.whatsapp as string)
      : null);
  const contactLine = phone ?? customer?.email ?? "";

  const showToast = (t: string) => {
    setToast(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2500);
  };

  useEffect(() => {
    let alive = true;
    Promise.all([getCustomer(), getReviewQueue()]).then(async ([c, q]) => {
      await prefetchAll(q.map(i => mediaAsset(i.thumbnail, "thumb")), 1500);
      if (!alive) return;
      setCustomer(c);
      setItems(q);
      setLoading(false);
      if (!c) setGateOpen(true);
    });
    return () => {
      alive = false;
    };
  }, []);

  const visibleItems = items.filter(i => !hidden.has(i.id));
  const slideW = width - 40;

  const openReview = (item: ReviewSlide, stars = 0) => {
    setActiveItem(item);
    setRating(stars);
    setReviewText("");
    setSheet("review");
  };

  const hideItem = () => {
    if (activeItem) setHidden(s => new Set(s).add(activeItem.id));
    setSheet(null);
  };

  const submitReview = async () => {
    if (!activeItem || rating === 0 || submitting) return;
    setSubmitting(true);
    const res = await submitProductReview({
      order_id: activeItem.order_id,
      product_id: activeItem.product_id,
      rating,
      customer_note: reviewText.trim() || null,
    });
    setSubmitting(false);
    if (!res.ok) {
      showToast(res.message ?? t("acc.err_review"));
      return;
    }
    setHidden(s => new Set(s).add(activeItem.id));
    setSheet(null);
    showToast(t("acc.thanks_review"));
  };

  const delivered = (iso: string) => {
    const d = new Date(iso);
    return t("acc.delivered", { date: d.toLocaleDateString(languageTag(), { day: "numeric", month: "long" }) });
  };

  return (
    <SafeAreaView style={styles.safe} edges={[]}>
      {/* A) profile header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.backRow}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.push("/(tabs)/profile" as never))}
            style={styles.backBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t("shared.back")}
          >
            <BackChevron />
          </Pressable>
        </View>

        <Pressable
          style={styles.avatar}
          onPress={() => router.push("/account/details" as never)}
          accessibilityRole="button"
          accessibilityLabel={t("acc.details")}
        >
          <UserSilhouette />
        </Pressable>

        {loading ? (
          <SkeletonBox style={{ width: 140, height: 20 }} />
        ) : (
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
        )}
        {loading ? (
          <SkeletonBox style={{ width: 180, height: 13, marginTop: 8 }} />
        ) : contactLine ? (
          <Text style={styles.contact} numberOfLines={1}>
            {contactLine}
          </Text>
        ) : null}

        <View style={styles.tilesRow}>
          <Pressable
            style={({ pressed }) => [styles.tileItem, pressed && styles.pressed]}
            onPress={() => router.push("/account/details" as never)}
            accessibilityRole="button"
          >
            <View style={styles.tile}>
              <HBMark />
            </View>
            <Text style={styles.tileLabel}>{t("acc.details")}</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.tileItem, pressed && styles.pressed]}
            onPress={() => router.push("/(tabs)/wallet" as never)}
            accessibilityRole="button"
          >
            <View style={styles.tile}>
              <CardIcon />
            </View>
            <Text style={styles.tileLabel}>{t("acc.finances")}</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.tileItem, pressed && styles.pressed]}
            onPress={() => router.push("/account/settings" as never)}
            accessibilityRole="button"
          >
            <View style={styles.tile}>
              <GearIcon />
            </View>
            <Text style={styles.tileLabel}>{t("acc.settings")}</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.page, { paddingBottom: 56 + insets.bottom + 16 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* B) achievements */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle}>{t("acc.achievements")}</Text>
            <Pressable
              onPress={() => router.push("/my-hybreed" as never)}
              style={styles.allLink}
              hitSlop={8}
            >
              <Text style={styles.allText}>{t("shared.all")}</Text>
              <Chevron />
            </Pressable>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.achRow}
            decelerationRate="fast"
            snapToInterval={160}
          >
            {ACHIEVEMENTS.map(a => {
              const locked = a.level === 0;
              return (
                <Pressable
                  key={a.id}
                  style={({ pressed }) => [styles.achTile, pressed && styles.pressed98]}
                  onPress={() => {
                    setActiveAchievement(a);
                    setSheet("achievement");
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={t("acc.a11y_level", { name: t(a.name), level: a.level })}
                >
                  <AchievementArt kind={a.kind} locked={locked} />
                  <View style={styles.progressWrap}>
                    <View style={styles.progressTrack}>
                      <View
                        style={[
                          styles.progressFill,
                          { width: `${a.progress}%` },
                        ]}
                      />
                    </View>
                    <View
                      style={[
                        styles.levelBubble,
                        {
                          backgroundColor: locked ? "#E4E4EA" : "#3B82F6",
                          borderColor: "#F0F0F3",
                        },
                      ]}
                    >
                      <Text style={styles.levelText}>{a.level}</Text>
                    </View>
                  </View>
                  <Text style={styles.achName} numberOfLines={1}>
                    {t(a.name)}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {/* C) reviews and questions - only when there are items */}
        {visibleItems.length > 0 && (
          <View style={styles.card}>
            <View style={styles.cardTitleRow}>
              <Text style={styles.cardTitle}>{t("acc.reviews_q")}</Text>
              <Pressable
                onPress={() => router.push("/(tabs)/profile" as never)}
                style={styles.allLink}
                hitSlop={8}
              >
                <Text style={styles.allText}>{t("shared.all")}</Text>
                <Chevron />
              </Pressable>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.reviewRow}
              decelerationRate="fast"
              snapToInterval={slideW + 9}
              snapToAlignment="start"
              disableIntervalMomentum
            >
              {visibleItems.map(item => (
                <Pressable
                  key={item.id}
                  style={({ pressed }) => [
                    styles.reviewSlide,
                    { width: slideW },
                    pressed && styles.pressed98,
                  ]}
                  onPress={() => openReview(item)}
                >
                  {item.thumbnail ? (
                    <ExpoImage
                      source={{ uri: mediaAsset(item.thumbnail, "thumb") }}
                      style={styles.reviewImg}
                      contentFit="cover"
                      transition={150}
                    />
                  ) : (
                    <View style={[styles.reviewImg, styles.reviewImgEmpty]} />
                  )}
                  <View style={styles.reviewCol}>
                    <View style={styles.reviewTopRow}>
                      <Text style={styles.reviewSeller} numberOfLines={1}>
                        {item.seller || "Seller"}
                      </Text>
                      <Pressable
                        onPress={() => {
                          setActiveItem(item);
                          setSheet("menu");
                        }}
                        style={styles.dotsBtn}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={t("acc.options")}
                      >
                        <DotsIcon />
                      </Pressable>
                    </View>
                    <Text style={styles.reviewTitle} numberOfLines={1}>
                      {shortProductName(item.title)}
                    </Text>
                    <Text style={styles.reviewDelivered} numberOfLines={1}>
                      {delivered(item.delivered_at)}
                    </Text>
                    <View style={styles.starRow}>
                      {[1, 2, 3, 4, 5].map(n => (
                        <StarButton
                          key={n}
                          filled={false}
                          onPress={() => openReview(item, n)}
                          label={`Rate ${n} out of 5`}
                        />
                      ))}
                    </View>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}
      </ScrollView>

      {/* bottom nav - same look as WebTabBar, Profile active */}
      <View style={[styles.tabNav, { paddingBottom: insets.bottom }]}>
        <View style={styles.tabRow}>
          {TAB_ITEMS.map(item => {
            const focused = item.name === "profile";
            const color = focused ? "#2563EB" : "#6B7280";
            const Icon = TAB_ICONS[item.name] ?? TAB_ICONS.profile;
            const badge = item.name === "cart" ? itemCount : item.name === "profile" ? 1 : 0;
            return (
              <Pressable
                key={item.name}
                onPress={() => router.push(item.route)}
                style={({ pressed }) => [
                  styles.tabItem,
                  pressed && { opacity: 0.8, transform: [{ scale: 0.92 }] },
                ]}
                accessibilityRole="button"
                accessibilityLabel={item.name}
              >
                <View style={styles.tabIconWrap}>
                  <Icon color={color} active={focused} />
                  {badge > 0 ? (
                    <View style={styles.tabBadge}>
                      <Text style={styles.tabBadgeText}>{badge > 9 ? "9+" : badge}</Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* sheets */}
      {sheet === "achievement" && activeAchievement && (
        <Sheet onClose={() => setSheet(null)}>
          <View style={sheetStyles.center}>
            <AchievementArt kind={activeAchievement.kind} locked={activeAchievement.level === 0} />
            <Text style={sheetStyles.achName}>{t(activeAchievement.name)}</Text>
            <Text style={sheetStyles.achMeta}>
              {t("acc.level", { level: activeAchievement.level, progress: activeAchievement.progress })}
            </Text>
            <Text style={sheetStyles.achDesc}>{t(activeAchievement.desc)}</Text>
            <Pressable
              style={({ pressed }) => [sheetStyles.gotIt, pressed && { opacity: 0.85 }]}
              onPress={() => setSheet(null)}
            >
              <Text style={sheetStyles.gotItText}>{t("acc.got_it")}</Text>
            </Pressable>
          </View>
        </Sheet>
      )}

      {sheet === "menu" && activeItem && (
        <Sheet onClose={() => setSheet(null)} compact>
          <Pressable style={sheetStyles.menuRow} onPress={hideItem}>
            <Text style={sheetStyles.menuRowText}>{"Don't ask about this item"}</Text>
          </Pressable>
          <Pressable
            style={sheetStyles.menuRow}
            onPress={() => {
              setSheet(null);
              router.push("/(tabs)/profile" as never);
            }}
          >
            <Text style={sheetStyles.menuRowText}>{t("acc.view_order")}</Text>
          </Pressable>
        </Sheet>
      )}

      {sheet === "review" && activeItem && (
        <Sheet onClose={() => setSheet(null)}>
          <View style={sheetStyles.reviewHead}>
            {activeItem.thumbnail ? (
              <ExpoImage
                source={{ uri: mediaAsset(activeItem.thumbnail, "thumb") }}
                style={sheetStyles.reviewThumb}
                contentFit="cover"
              />
            ) : (
              <View style={[sheetStyles.reviewThumb, { backgroundColor: "#F0F0F3" }]} />
            )}
            <Text style={sheetStyles.reviewHeadTitle} numberOfLines={1}>
              {activeItem.title}
            </Text>
          </View>
          <View style={sheetStyles.starPickRow}>
            {[1, 2, 3, 4, 5].map(n => (
              <StarButton key={n} filled={n <= rating} onPress={() => setRating(n)} label={`Rate ${n} out of 5`} />
            ))}
          </View>
          <TextInput
            value={reviewText}
            onChangeText={setReviewText}
            placeholder={t("acc.rate_q")}
            placeholderTextColor="#8A8A96"
            multiline
            style={sheetStyles.input}
          />
          <Pressable
            style={({ pressed }) => [
              sheetStyles.sendBtn,
              (rating === 0 || submitting) && { opacity: 0.5 },
              pressed && { opacity: 0.85 },
            ]}
            disabled={rating === 0 || submitting}
            onPress={submitReview}
          >
            <Text style={sheetStyles.sendBtnText}>
              {submitting ? t("acc.sending") : t("acc.send_review")}
            </Text>
          </Pressable>
        </Sheet>
      )}

      {toast && (
        <View style={[sheetStyles.toast, { bottom: 76 + insets.bottom }]}>
          <Text style={sheetStyles.toastText}>{toast}</Text>
        </View>
      )}

      <WhatsAppGate
        visible={gateOpen}
        reason={t("acc.gate")}
        onClose={() => {
          setGateOpen(false);
          if (router.canGoBack()) router.back();
          else router.replace("/(tabs)/profile" as never);
        }}
        onDone={c => {
          setGateOpen(false);
          setCustomer(c);
        }}
      />
    </SafeAreaView>
  );
}

const StarButton = ({
  filled,
  onPress,
  label,
}: {
  filled: boolean;
  onPress: () => void;
  label: string;
}) => {
  const [scale] = useState(() => new Animated.Value(1));
  return (
    <Pressable
      onPress={() => {
        scale.setValue(0.7);
        Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 20, bounciness: 8 }).start();
        onPress();
      }}
      style={styles.starBtn}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Animated.View style={{ transform: [{ scale }] }}>
        <StarGlyph filled={filled} />
      </Animated.View>
    </Pressable>
  );
};

const Sheet = ({
  children,
  onClose,
  compact,
}: {
  children: React.ReactNode;
  onClose: () => void;
  compact?: boolean;
}) => {
  const insets = useSafeAreaInsets();
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={sheetStyles.root}>
        <Pressable style={sheetStyles.backdrop} onPress={onClose} />
        <View
          style={[
            sheetStyles.sheet,
            compact && { paddingVertical: 8 },
            { paddingBottom: insets.bottom + 20 },
          ]}
        >
          <View style={sheetStyles.handle} />
          {children}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F5F5F7" },
  header: {
    backgroundColor: "#FFFFFF",
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingBottom: 16,
  },
  backRow: { height: 44, justifyContent: "center", paddingHorizontal: 8 },
  backBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: "#F0F0F3",
    alignSelf: "center",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  name: {
    marginTop: 10,
    fontSize: 24,
    fontWeight: "600",
    color: "#1F1F23",
    textAlign: "center",
    alignSelf: "center",
    maxWidth: "90%",
  },
  contact: {
    marginTop: 4,
    fontSize: 16,
    fontWeight: "400",
    color: "#8A8A96",
    textAlign: "center",
  },
  tilesRow: {
    marginTop: 18,
    flexDirection: "row",
    justifyContent: "center",
    gap: 24,
  },
  tileItem: { width: 94, alignItems: "center" },
  pressed: { opacity: 0.9, transform: [{ scale: 0.96 }] },
  pressed98: { opacity: 0.95, transform: [{ scale: 0.98 }] },
  tile: {
    width: 63,
    height: 63,
    borderRadius: 22,
    backgroundColor: "#F0F0F3",
    alignItems: "center",
    justifyContent: "center",
  },
  tileLabel: {
    marginTop: 8,
    fontSize: 15,
    fontWeight: "500",
    color: "#1F1F23",
    textAlign: "center",
  },
  hbWrap: { flexDirection: "row", alignItems: "center", gap: 2 },
  hbPill: {
    width: 28,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  hbPillText: { color: "#fff", fontSize: 12, fontWeight: "600" },
  hbId: { fontSize: 20, fontWeight: "600", color: "#1F1F23" },
  scroll: { flex: 1, backgroundColor: "#F5F5F7" },
  page: { paddingHorizontal: 0, paddingTop: 8 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    marginTop: 8,
    paddingVertical: 16,
  },
  cardTitleRow: {
    height: 24,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardTitle: { fontSize: 24, fontWeight: "600", color: "#1F1F23" },
  allLink: { flexDirection: "row", alignItems: "center", gap: 2 },
  allText: { fontSize: 18, fontWeight: "500", color: "#8A8A96" },
  achRow: { marginTop: 12, paddingHorizontal: 16, gap: 10 },
  achTile: {
    width: 150,
    height: 148,
    borderRadius: 24,
    backgroundColor: "#F0F0F3",
    paddingHorizontal: 10,
    paddingTop: 14,
    paddingBottom: 12,
    alignItems: "center",
  },
  progressWrap: {
    marginTop: 4,
    width: "100%",
    height: 24,
    justifyContent: "center",
  },
  progressTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E4E4EA",
    width: "100%",
    overflow: "hidden",
  },
  progressFill: { height: 4, borderRadius: 2, backgroundColor: "#3B82F6" },
  levelBubble: {
    position: "absolute",
    alignSelf: "center",
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
  },
  levelText: { fontSize: 15, fontWeight: "600", color: "#fff" },
  achName: {
    marginTop: 2,
    fontSize: 18,
    fontWeight: "400",
    color: "#1F1F23",
    maxWidth: "100%",
  },
  reviewRow: {
    marginTop: 12,
    paddingHorizontal: 16,
    gap: 9,
    alignItems: "flex-start",
  },
  reviewSlide: { flexDirection: "row", gap: 12, height: 132 },
  reviewImg: {
    width: 99,
    height: 132,
    borderRadius: 16,
    backgroundColor: "#fff",
  },
  reviewImgEmpty: { backgroundColor: "#F0F0F3" },
  reviewCol: { flex: 1, minWidth: 0, height: 132 },
  reviewTopRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  reviewSeller: { flex: 1, fontSize: 18, fontWeight: "400", color: "#1F1F23" },
  dotsBtn: { width: 44, height: 44, marginTop: -14, marginRight: -12, alignItems: "center", justifyContent: "center" },
  reviewTitle: { fontSize: 18, fontWeight: "400", color: "#1F1F23", lineHeight: 20, marginTop: -2 },
  reviewDelivered: { fontSize: 18, fontWeight: "400", color: "#16A34A", lineHeight: 20 },
  starRow: { flexDirection: "row", marginTop: "auto" },
  starBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  tabNav: {
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.08)",
  },
  tabRow: { flexDirection: "row", alignItems: "stretch", justifyContent: "space-around", height: 56 },
  tabItem: { flex: 1, minWidth: 48, alignItems: "center", justifyContent: "center" },
  tabIconWrap: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  tabBadge: {
    position: "absolute",
    top: 4,
    right: -8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#EF4444",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  tabBadgeText: { fontSize: 12, fontWeight: "600", color: "#FFFFFF", lineHeight: 14 },
});

const sheetStyles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  handle: {
    width: 40,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#D4D4DC",
    alignSelf: "center",
    marginBottom: 12,
  },
  center: { alignItems: "center", paddingVertical: 8 },
  achName: { marginTop: 8, fontSize: 20, fontWeight: "600", color: "#1F1F23" },
  achMeta: { marginTop: 4, fontSize: 14, color: "#8A8A96" },
  achDesc: { marginTop: 8, fontSize: 15, color: "#1F1F23", textAlign: "center", lineHeight: 21 },
  gotIt: {
    marginTop: 16,
    height: 48,
    alignSelf: "stretch",
    borderRadius: 24,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  gotItText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  menuRow: { height: 52, justifyContent: "center" },
  menuRowText: { fontSize: 17, color: "#1F1F23" },
  reviewHead: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 4 },
  reviewThumb: { width: 48, height: 64, borderRadius: 8, backgroundColor: "#fff" },
  reviewHeadTitle: { flex: 1, fontSize: 17, fontWeight: "600", color: "#1F1F23" },
  starPickRow: { flexDirection: "row", marginTop: 12 },
  input: {
    marginTop: 12,
    minHeight: 96,
    borderRadius: 16,
    backgroundColor: "#F0F0F3",
    padding: 14,
    fontSize: 16,
    color: "#1F1F23",
    textAlignVertical: "top",
  },
  sendBtn: {
    marginTop: 14,
    marginBottom: 8,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  toast: {
    position: "absolute",
    alignSelf: "center",
    backgroundColor: "#1F1F23",
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  toastText: { color: "#fff", fontSize: 14, fontWeight: "500" },
});
