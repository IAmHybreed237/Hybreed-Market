import { gt, useT, languageTag, type TranslationKey } from "../../../lib/i18n";
import { Image } from "expo-image";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  Polyline,
  Rect,
  Stop,
} from "react-native-svg";
import {
  followReviewAuthor,
  getProductByHandle,
  getProductReviews,
  getRegion,
  reactToReview,
  reportReview,
  mediaAsset,
  translateReview,
  type Product,
  type ProductReview,
  type ProductReviewsResponse,
  type ReviewReactionType,
} from "../../../lib/data";
import { reviewMediaNav } from "../../../lib/review-media-nav";
import { SkeletonBox } from "../../../components/Skeleton";
import { StackTabBar } from "../../../components/WebTabBar";

const STAR = "#FFA800";
const STAR_EMPTY = "#DCDCE2";
const BLUE = "#2563EB";
const MUTED = "#8A8A96";
const TEXT = "#1F1F23";

const BackIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="15 18 9 12 15 6"
      stroke={MUTED}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const SortIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
    <Path
      d="M7 20V5M3.5 8.5 7 5l3.5 3.5"
      stroke={MUTED}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
    <Path
      d="M17 4v15M13.5 15.5 17 19l3.5-3.5"
      stroke={MUTED}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);

type ReviewSort = "new" | "appreciated" | "low";

const SORT_OPTIONS: { key: ReviewSort; label: TranslationKey }[] = [
  { key: "new", label: "rv.sort_new" },
  { key: "appreciated", label: "rv.sort_appreciated" },
  { key: "low", label: "rv.sort_low" },
];

const CheckIcon = ({ color = BLUE }: { color?: string }) => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="4 12.5 9.5 18 20 6.5"
      stroke={color}
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const ChevronIcon = ({ size = 22, color = "#B4B4BE" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="9 18 15 12 9 6"
      stroke={color}
      strokeWidth={2.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const StarIcon = ({ size = 24, filled = true }: { size?: number; filled?: boolean }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      fill={filled ? STAR : STAR_EMPTY}
      d="M12 2.6l2.9 5.9 6.5.95-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.05 1.1-6.5-4.7-4.6 6.5-.95z"
    />
  </Svg>
);

const PlayBadge = ({ size = 22 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path fill="#fff" d="M7 4.5v15l12.5-7.5z" />
  </Svg>
);

const Stars = ({ value, size = 24 }: { value: number; size?: number }) => (
  <View style={{ flexDirection: "row", gap: 2 }}>
    {[1, 2, 3, 4, 5].map((i) => {
      const fill = Math.min(1, Math.max(0, value - (i - 1)));
      return (
        <View key={i} style={{ width: size, height: size }}>
          <StarIcon size={size} filled={false} />
          {fill > 0 && (
            <View
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                width: size * fill,
                height: size,
                overflow: "hidden",
              }}
            >
              <StarIcon size={size} filled />
            </View>
          )}
        </View>
      );
    })}
  </View>
);

const ThumbIcon = ({ c }: { c: string }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24">
    <Path
      fill={c}
      d="M2 10h3.5v11H2zM7.5 21h9.7a2 2 0 0 0 2-1.6l1.6-7.2A2 2 0 0 0 18.8 10H14l.9-4.3a1.6 1.6 0 0 0-.4-1.5L13.6 3.3 7.5 9.6z"
    />
  </Svg>
);

const HeartIcon = ({ c }: { c: string }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24">
    <Path
      fill={c}
      d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.4h2c.7-1.2 2.2-2.4 4.3-2.4 3.7 0 5.8 3.8 4.3 7.2C19.5 16.4 12 21 12 21z"
    />
  </Svg>
);

const ClapIcon = ({ c }: { c: string }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Path
      d="M7.5 12.5 5 10a1.4 1.4 0 0 1 2-2l4 4M9 8.5 7.6 7.1a1.4 1.4 0 0 1 2-2l5.2 5.2M11.5 6.6l-.3-.3a1.4 1.4 0 0 1 2-2l4.9 4.9a6 6 0 0 1 0 8.5l-1 1a6 6 0 0 1-8.5 0L4.4 14.5a1.4 1.4 0 0 1 2-2l2.4 2.4"
      stroke={c}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M18 3.5 18.8 2M20.6 6l1.4-.8M16 2.6V1"
      stroke={c}
      strokeWidth={1.8}
      strokeLinecap="round"
    />
  </Svg>
);

const WarnIcon = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24">
    <Path
      fill="#8A8A96"
      d="M10.3 3.6a2 2 0 0 1 3.4 0l8.1 14a2 2 0 0 1-1.7 3H3.9a2 2 0 0 1-1.7-3z"
    />
    <Path
      d="M12 9v4.5"
      stroke="#fff"
      strokeWidth={2.2}
      strokeLinecap="round"
    />
    <Circle cx={12} cy={16.8} r={1.25} fill="#fff" />
  </Svg>
);

const ShareIcon = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24">
    <Path
      fill="#8A8A96"
      d="M14 4.5V8C7.5 8.6 4 12.6 3 19c2.4-3.3 5.6-4.9 11-5v3.5l7-6.5z"
    />
  </Svg>
);

const TranslateIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24">
    <Rect x={2} y={2} width={12} height={12} rx={3} fill="#1F1F23" />
    <Path
      d="M5 6h6M8 5v1m2 0c-.4 2.6-2.2 4.6-4.6 5.4M6.6 8.4c.6 1.2 1.7 2.2 3.2 2.9"
      stroke="#fff"
      strokeWidth={1.3}
      strokeLinecap="round"
      fill="none"
    />
    <Rect
      x={10}
      y={10}
      width={12}
      height={12}
      rx={3}
      fill="#fff"
      stroke="#1F1F23"
      strokeWidth={1.6}
    />
    <Path
      d="M13.6 19.4l2.4-6 2.4 6m-4-1.6h3.2"
      stroke="#1F1F23"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      fill="none"
    />
  </Svg>
);

const Laurel = ({ size = 60 }: { size?: number }) => {
  const leaves = (side: 1 | -1) =>
    Array.from({ length: 6 }).map((_, i) => {
      const a = ((200 + i * 26) * Math.PI) / 180;
      const cx = 30 + side * Math.cos(a) * -25;
      const cy = 31 - Math.sin(a) * -25;
      const rot = side * (i * 26 + 20);
      return (
        <Ellipse
          key={`${side}${i}`}
          cx={cx}
          cy={cy}
          rx={3.4}
          ry={6.6}
          rotation={rot}
          origin={`${cx}, ${cy}`}
          fill="url(#hbLaurel)"
        />
      );
    });
  return (
    <Svg width={size} height={size} viewBox="0 0 60 60" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="hbLaurel" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#F8D778" />
          <Stop offset="1" stopColor="#C88A1C" />
        </LinearGradient>
      </Defs>
      {leaves(1)}
      {leaves(-1)}
    </Svg>
  );
};


const fmtDate = (r: ProductReview) => {
  const d = new Date(r.edited_at ?? r.created_at);
  const date = new Intl.DateTimeFormat(languageTag(), {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
  if (r.edited_at) {
    return gt("rv.amended", { date });
  }
  return date;
};

const REACTIONS: { type: ReviewReactionType; Icon: (p: { c: string }) => React.ReactNode; color: string }[] = [
  { type: "like", Icon: ThumbIcon, color: BLUE },
  { type: "heart", Icon: HeartIcon, color: "#FA1F4B" },
  { type: "clap", Icon: ClapIcon, color: "#F59E0B" },
];

const ReviewCard = ({
  review,
  onUpdate,
  onToast,
  onOpenMedia,
}: {
  review: ProductReview;
  onUpdate: (r: ProductReview) => void;
  onToast: (msg: string) => void;
  onOpenMedia?: (mediaId: string) => void;
}) => {
  const t = useT();
  const [translating, setTranslating] = useState(false);
  const [translated, setTranslated] = useState<{ on: boolean; text: string } | null>(null);
  const { width: winW } = useWindowDimensions();

  const r = review;
  const n = r.media.length;
  const mediaInnerW = winW - 32;
  const thumbW =
    n === 1
      ? mediaInnerW
      : n === 2
        ? (mediaInnerW - 6) / 2
        : (mediaInnerW - 12) / 3;
  const thumbH = n === 1 ? mediaInnerW * 0.72 : 200;
  const showTranslate = !!r.text && !!r.language && r.language !== "en";

  const react = async (type: ReviewReactionType) => {
    try {
      const res = await reactToReview(r.id, type);
      onUpdate({
        ...r,
        reactions: {
          like: res.reactions.like ?? 0,
          heart: res.reactions.heart ?? 0,
          clap: res.reactions.clap ?? 0,
        },
        mine: res.mine.filter((m): m is ReviewReactionType =>
          (["like", "heart", "clap"] as const).includes(m as ReviewReactionType),
        ),
      });
    } catch {
      onToast(t("rv.err_reaction"));
    }
  };

  const follow = async () => {
    if (!r.author.id) return;
    try {
      const res = await followReviewAuthor(r.author.id);
      onUpdate({ ...r, following: res.following });
    } catch {
      onToast(t("rv.err_follow"));
    }
  };

  const translate = async () => {
    if (translated?.on) {
      setTranslated({ on: false, text: "" });
      return;
    }
    if (translated?.text) {
      setTranslated({ on: true, text: translated.text });
      return;
    }
    setTranslating(true);
    try {
      const res = await translateReview(r.id, languageTag().startsWith("fr") ? "fr" : "en");
      setTranslated({ on: true, text: res.text });
    } catch {
      onToast(t("rv.err_translate"));
    } finally {
      setTranslating(false);
    }
  };

  const share = async () => {
    try {
      await Share.share({
        message: `${r.author.name}: ${r.text ?? `${r.rating}/5`}\n\n${r.text ?? ""}`.trim(),
      });
    } catch {}
  };

  const report = () => {
    Alert.alert(t("rv.report_title"), t("rv.report_msg"), [
      { text: t("shared.cancel"), style: "cancel" },
      {
        text: t("rv.report_confirm"),
        style: "destructive",
        onPress: async () => {
          try {
            await reportReview(r.id);
            onToast(t("rv.report_thanks"));
          } catch {
            onToast(t("rv.report_err"));
          }
        },
      },
    ]);
  };

  return (
    <View style={styles.card}>
      <View style={styles.cardTopRow}>
        <Stars value={r.rating} size={24} />
        <Text style={styles.cardDate}>{fmtDate(r)}</Text>
      </View>

      <View style={styles.authorRow}>
        <View
          style={[
            styles.avatarWrap,
            r.author.top ? styles.avatarWrapTop : styles.avatarWrapNormal,
          ]}
        >
          {r.author.top && <Laurel size={60} />}
          <View
            style={[
              styles.avatar,
              r.author.top ? styles.avatarTop : styles.avatarNormal,
            ]}
          >
            <Text
              style={[
                styles.avatarText,
                r.author.top ? { fontSize: 16 } : { fontSize: 18 },
              ]}
            >
              {r.author.initial}
            </Text>
          </View>
        </View>
        <View style={styles.authorInfo}>
          <View style={styles.authorNameRow}>
            <Text style={styles.authorName} numberOfLines={1}>
              {r.author.name}
            </Text>
            <ChevronIcon size={18} />
          </View>
          <Text style={styles.authorLabel}>{r.author.label}</Text>
        </View>
        {!r.is_own && r.author.id && (
          <Pressable
            onPress={follow}
            style={[styles.subscribeBtn, r.following && styles.subscribeBtnOn]}
          >
            <Text
              style={[
                styles.subscribeText,
                r.following ? styles.subscribeTextOn : { color: BLUE },
              ]}
            >
              {r.following ? t("rv.subscribed") : t("rv.subscribe")}
            </Text>
          </Pressable>
        )}
      </View>

      {r.variant_label && (
        <Text style={styles.variantLine}>
          {t("rv.variant")} <Text style={{ color: BLUE }}>{r.variant_label}</Text>
        </Text>
      )}

      {showTranslate && (
        <Pressable
          onPress={translate}
          disabled={translating}
          style={styles.translateBtn}
        >
          <TranslateIcon />
          <Text style={styles.translateText}>
            {translating
              ? t("pq.translating")
              : translated?.on
                ? t("rv.show_original")
                : t("pq.translate")}
          </Text>
        </Pressable>
      )}

      {r.text && (
        <>
          <Text style={styles.commentLabel}>{t("rv.comment")}</Text>
          <Text style={styles.commentText}>
            {translated?.on && translated.text ? translated.text : r.text}
          </Text>
        </>
      )}

      {r.seller_note && (
        <View style={styles.sellerNote}>
          <Text style={styles.sellerNoteTitle}>{t("rv.seller_response")}</Text>
          <Text style={styles.sellerNoteText}>{r.seller_note}</Text>
        </View>
      )}

      {n > 0 && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.cardMediaRow}
        >
          {r.media.map((m) => (
            <Pressable
              key={m.id}
              style={[
                styles.cardMediaThumb,
                { width: thumbW, height: thumbH },
              ]}
              onPress={() => onOpenMedia?.(m.id)}
            >
              <Image
                source={{
                  uri: mediaAsset(m.thumbnail_url || m.url, "thumb"),
                }}
                style={styles.cardMediaImg}
                contentFit="cover"
              />
              {m.type === "video" && (
                <View style={styles.cardPlayBadge}>
                  <PlayBadge size={26} />
                </View>
              )}
            </Pressable>
          ))}
        </ScrollView>
      )}

      <Text style={styles.reactionsLabel}>{t("rv.reaction_prompt")}</Text>
      <View style={styles.reactionsRow}>
        {REACTIONS.map(({ type, Icon, color }) => {
          const on = r.mine.includes(type);
          return (
            <Pressable
              key={type}
              onPress={() => react(type)}
              style={[
                styles.reactionBtn,
                { backgroundColor: on ? `${color}1A` : "#F0F0F3" },
              ]}
            >
              <Icon c={on ? color : MUTED} />
              <Text
                style={[styles.reactionCount, { color: on ? color : TEXT }]}
              >
                {r.reactions[type]}
              </Text>
            </Pressable>
          );
        })}
        <View style={{ flex: 1 }} />
        <Pressable onPress={report} style={styles.iconBtn} accessibilityLabel={t("rv.report_title")}>
          <WarnIcon />
        </Pressable>
        <Pressable onPress={share} style={styles.iconBtn} accessibilityLabel={t("rv.share")}>
          <ShareIcon />
        </Pressable>
      </View>
    </View>
  );
};

/** Rating breakdown sheet — opened by tapping the summary card. */
const RatingSheet = ({
  visible,
  onClose,
  average,
  count,
  distribution,
  bottomPad,
}: {
  visible: boolean;
  onClose: () => void;
  average: number | null;
  count: number;
  distribution: Record<string, number>;
  bottomPad: number;
}) => {
  const t = useT();
  const [anim] = useState(() => new Animated.Value(0));
  const [h, setH] = useState(320);

  useEffect(() => {
    if (visible) {
      Animated.timing(anim, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, anim]);

  const close = () => {
    Animated.timing(anim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(onClose);
  };

  const total = Math.max(1, count);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={close}
    >
      <View style={styles.sheetWrap}>
        <Animated.View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(0,0,0,0.45)", opacity: anim },
          ]}
        >
          <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        </Animated.View>
        <Animated.View
          style={[
            styles.sheet,
            {
              paddingBottom: bottomPad,
              transform: [
                {
                  translateY: anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [h, 0],
                  }),
                },
              ],
            },
          ]}
          onLayout={e => setH(e.nativeEvent.layout.height)}
        >
          <View style={styles.rateHead}>
            <Text style={styles.sheetTitle}>{t("rv.overall")}</Text>
            <Pressable onPress={close} hitSlop={10} style={styles.rateClose}>
              <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                <Path
                  d="M6 6l12 12M18 6L6 18"
                  stroke={MUTED}
                  strokeWidth={2}
                  strokeLinecap="round"
                />
              </Svg>
            </Pressable>
          </View>
          <View style={styles.rateScoreRow}>
            <Stars value={average ?? 0} size={22} />
            <Text style={styles.rateScoreText}>
              {average != null ? average.toFixed(1) : "–"} on 5
            </Text>
          </View>
          {[5, 4, 3, 2, 1].map(star => {
            const n = distribution?.[String(star)] ?? 0;
            const share = Math.min(1, n / total);
            return (
              <View key={star} style={styles.distRow}>
                <Text style={styles.distLabel}>
                  {star} star{star === 1 ? "" : "s"}
                </Text>
                <View style={styles.distTrack}>
                  <View
                    style={[
                      styles.distFill,
                      { width: `${share * 100}%` },
                    ]}
                  />
                </View>
                <Text style={styles.distCount}>{n}</Text>
              </View>
            );
          })}
        </Animated.View>
      </View>
    </Modal>
  );
};

const ReviewsSkeleton = () => (
  <>
    <View style={styles.summaryCard}>
      <SkeletonBox style={{ width: 64, height: 52 }} />
      <View style={{ flex: 1, gap: 8 }}>
        <SkeletonBox style={{ width: "60%", height: 16 }} />
        <SkeletonBox style={{ width: "40%", height: 13 }} />
      </View>
    </View>
    <View style={styles.tabsCard}>
      <SkeletonBox
        style={{ height: 50, borderRadius: 14, marginHorizontal: 16 }}
      />
      <View
        style={{
          flexDirection: "row",
          gap: 6,
          paddingHorizontal: 16,
          marginTop: 12,
        }}
      >
        {[0, 1, 2, 3].map(i => (
          <SkeletonBox key={i} style={styles.mediaThumb} />
        ))}
      </View>
    </View>
    {[0, 1].map(i => (
      <View key={i} style={styles.card}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <SkeletonBox style={{ width: 44, height: 44, borderRadius: 22 }} />
          <View style={{ flex: 1, gap: 6 }}>
            <SkeletonBox style={{ width: "50%", height: 15 }} />
            <SkeletonBox style={{ width: "30%", height: 12 }} />
          </View>
        </View>
        <SkeletonBox style={{ width: "90%", height: 14, marginTop: 14 }} />
        <SkeletonBox style={{ width: "75%", height: 14, marginTop: 8 }} />
        <View style={{ flexDirection: "row", gap: 6, marginTop: 14 }}>
          <SkeletonBox style={{ width: 110, height: 140, borderRadius: 16 }} />
          <SkeletonBox style={{ width: 110, height: 140, borderRadius: 16 }} />
        </View>
      </View>
    ))}
  </>
);

export default function ProductReviewsScreen() {
  const t = useT();
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const insets = useSafeAreaInsets();
  const [product, setProduct] = useState<Product | null>(null);
  const [data, setData] = useState<ProductReviewsResponse | null>(null);
  const [tab, setTab] = useState<"all" | "option">("all");
  const [variantId, setVariantId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<ReviewSort>("new");
  const [sortOpen, setSortOpen] = useState(false);
  const [ratingOpen, setRatingOpen] = useState(false);
  const [sortDraft, setSortDraft] = useState<ReviewSort>("new");
  const [sheetAnim] = useState(() => new Animated.Value(0));
  const [sheetH, setSheetH] = useState(480);
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);
  const cardTops = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  const openMedia = (mediaId: string) => {
    router.push({
      pathname: "/review-media",
      params: { handle, mediaId },
    });
  };

  // returning from the media feed: jump back to the owning review
  useFocusEffect(
    React.useCallback(() => {
      const id = reviewMediaNav.pendingReviewId;
      if (!id) return;
      reviewMediaNav.pendingReviewId = null;
      const y = cardTops.current[id];
      if (y == null) return;
      requestAnimationFrame(() =>
        scrollRef.current?.scrollTo({ y: Math.max(0, y - 12), animated: true }),
      );
    }, []),
  );

  const [refreshing, setRefreshing] = useState(false);
  const load = React.useCallback(async () => {
    const region = await getRegion();
    if (!region || !handle) return;
    const p = await getProductByHandle(handle, region.id);
    setProduct(p);
    if (!p) return;
    const effectiveVariant = tab === "option" ? variantId : null;
    setData(await getProductReviews(p.id, effectiveVariant));
  }, [handle, tab, variantId]);

  useEffect(() => {
    void load();
  }, [load]);

  const onRefresh = () => {
    setRefreshing(true);
    void load().finally(() => setRefreshing(false));
  };

  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace(`/product/${handle}`);
  };

  const summary = data?.summary;

  const sortedReviews = useMemo(() => {
    const list = [...(data?.reviews ?? [])];
    const reactionsTotal = (r: ProductReview) =>
      (r.reactions?.like ?? 0) +
      (r.reactions?.heart ?? 0) +
      (r.reactions?.clap ?? 0);
    const time = (r: ProductReview) =>
      new Date(r.created_at ?? 0).getTime();
    if (sortBy === "appreciated") {
      list.sort(
        (a, b) => reactionsTotal(b) - reactionsTotal(a) || time(b) - time(a),
      );
    } else if (sortBy === "low") {
      list.sort((a, b) => a.rating - b.rating || time(b) - time(a));
    } else {
      list.sort((a, b) => time(b) - time(a));
    }
    return list;
  }, [data, sortBy]);

  const sortedMedia = useMemo(
    () => sortedReviews.flatMap(r => r.media ?? []),
    [sortedReviews],
  );

  const openSort = () => {
    setSortDraft(sortBy);
    setSortOpen(true);
  };

  useEffect(() => {
    if (sortOpen) {
      Animated.timing(sheetAnim, {
        toValue: 1,
        duration: 260,
        useNativeDriver: true,
      }).start();
    }
  }, [sortOpen, sheetAnim]);

  const closeSort = () => {
    Animated.timing(sheetAnim, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => setSortOpen(false));
  };

  return (
    <View style={styles.root}>
      {/* header */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerRow}>
          <Pressable onPress={goBack} hitSlop={8} style={styles.headerBtn}>
            <BackIcon />
          </Pressable>
          <Text style={styles.headerTitle}>
            Reviews{" "}
            <Text style={styles.headerCount}>{summary?.count ?? 0}</Text>
          </Text>
          <Pressable
            onPress={openSort}
            hitSlop={8}
            style={styles.headerBtn}
            accessibilityLabel={t("rv.sort_title")}
          >
            <SortIcon />
          </Pressable>
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#2563EB"
          />
        }
      >
        {!data ? (
          <ReviewsSkeleton />
        ) : (
          <>
        {/* rating summary */}
        <Pressable
          style={styles.summaryCard}
          onPress={() => setRatingOpen(true)}
        >
          <Text style={styles.summaryAvg}>
            {summary?.average != null ? summary.average.toFixed(1) : "–"}
          </Text>
          <View style={styles.summaryBody}>
            <Stars value={summary?.average ?? 0} size={26} />
            <Text style={styles.summaryLabel}>{t("rv.opinion")}</Text>
          </View>
          <ChevronIcon />
        </Pressable>

        {/* tabs + media strip */}
        <View style={styles.tabsCard}>
          <View style={styles.segment}>
            {(["all", "option"] as const).map((k) => {
              const active = tab === k;
              const disabled = k === "option" && !variantId;
              return (
                <Pressable
                  key={k}
                  onPress={() => {
                    if (disabled || active) return;
                    setTab(k);
                  }}
                  style={[styles.segmentBtn, active && styles.segmentBtnActive]}
                >
                  <Text
                    style={[
                      styles.segmentText,
                      active && styles.segmentTextActive,
                    ]}
                  >
                    {k === "all" ? t("rv.all_reviews") : t("rv.this_option")}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {sortedMedia.length > 0 && (
            <>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.mediaRow}
              >
                {sortedMedia.map((m) => (
                  <Pressable
                    key={m.id}
                    style={styles.mediaThumb}
                    onPress={() => openMedia(m.id)}
                  >
                    <Image
                      source={{
                        uri: mediaAsset(m.thumbnail_url || m.url, "thumb"),
                      }}
                      style={styles.mediaThumbImg}
                      contentFit="cover"
                    />
                    {m.type === "video" && (
                      <View style={styles.playBadge}>
                        <PlayBadge />
                      </View>
                    )}
                  </Pressable>
                ))}
              </ScrollView>
              <Pressable onPress={() => {}}>
                <Text style={styles.viewAll}>
                  View all
                  {(data?.media_count ?? 0) > (data?.media?.length ?? 0)
                    ? ` ${data!.media_count}`
                    : ""}
                </Text>
              </Pressable>
            </>
          )}
        </View>

        {/* review cards */}
        {data && sortedReviews.length === 0 && (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>{t("rv.empty")}</Text>
            <Text style={styles.emptySub}>
              {tab === "option"
                ? t("rv.empty_option")
                : t("rv.empty_all")}
            </Text>
          </View>
        )}

        {sortedReviews.map((r) => (
          <View
            key={r.id}
            onLayout={e => {
              cardTops.current[r.id] = e.nativeEvent.layout.y;
            }}
          >
            <ReviewCard
              review={r}
              onOpenMedia={openMedia}
              onToast={setToast}
              onUpdate={(next) =>
                setData((d) =>
                  d
                    ? {
                        ...d,
                        reviews: d.reviews.map((x) =>
                          x.id === next.id ? next : x,
                        ),
                      }
                    : d,
                )
              }
            />
          </View>
        ))}
          </>
        )}
      </ScrollView>

      <RatingSheet
        visible={ratingOpen}
        onClose={() => setRatingOpen(false)}
        average={summary?.average ?? null}
        count={summary?.count ?? 0}
        distribution={summary?.distribution ?? {}}
        bottomPad={insets.bottom + 24}
      />

      {toast && (
        <View style={[styles.toast, { bottom: insets.bottom + 84 }]}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}

      <Modal
        visible={sortOpen}
        transparent
        animationType="none"
        onRequestClose={closeSort}
      >
        <View style={styles.sheetWrap}>
          <Animated.View
            style={[
              StyleSheet.absoluteFill,
              {
                backgroundColor: "rgba(0,0,0,0.45)",
                opacity: sheetAnim,
              },
            ]}
          >
            <Pressable style={StyleSheet.absoluteFill} onPress={closeSort} />
          </Animated.View>
          <Animated.View
            style={[
              styles.sheet,
              {
                paddingBottom: insets.bottom + 24,
                transform: [
                  {
                    translateY: sheetAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [sheetH, 0],
                    }),
                  },
                ],
              },
            ]}
            onLayout={e => setSheetH(e.nativeEvent.layout.height)}
          >
            <Text style={styles.sheetTitle}>
              {t("rv.sort_prompt")}
            </Text>
            <View style={styles.sheetCard}>
              {SORT_OPTIONS.map((o, i) => (
                <React.Fragment key={o.key}>
                  {i > 0 && <View style={styles.sheetDivider} />}
                  <Pressable
                    style={styles.sheetOption}
                    onPress={() => setSortDraft(o.key)}
                  >
                    <Text
                      style={[
                        styles.sheetOptionText,
                        sortDraft === o.key && styles.sheetOptionTextActive,
                      ]}
                    >
                      {t(o.label)}
                    </Text>
                    {sortDraft === o.key && <CheckIcon />}
                  </Pressable>
                </React.Fragment>
              ))}
            </View>
            <Pressable
              style={styles.sheetBtn}
              onPress={() => {
                setSortBy(sortDraft);
                closeSort();
              }}
            >
              <Text style={styles.sheetBtnText}>{t("rv.see")}</Text>
            </Pressable>
          </Animated.View>
        </View>
      </Modal>
      <StackTabBar />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#F2F2F5" },
  header: { backgroundColor: "#fff" },
  headerRow: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
  },
  headerBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 19,
    fontWeight: "600",
    color: TEXT,
  },
  headerCount: { color: MUTED, fontWeight: "500" },
  scroll: { flex: 1, backgroundColor: "#fff" },
  scrollContent: { paddingBottom: 32, backgroundColor: "#F2F2F5" },
  summaryCard: {
    backgroundColor: "#fff",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  summaryAvg: {
    fontSize: 38,
    fontWeight: "700",
    color: TEXT,
    letterSpacing: -1,
  },
  rateHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  rateClose: { padding: 4 },
  rateScoreRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 18,
  },
  rateScoreText: { fontSize: 15, fontWeight: "700", color: TEXT },
  distRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 10,
  },
  distLabel: { width: 52, fontSize: 13, fontWeight: "600", color: MUTED },
  distTrack: {
    flex: 1,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#F0F0F3",
    overflow: "hidden",
  },
  distFill: { height: 8, borderRadius: 4, backgroundColor: STAR },
  distCount: { width: 30, fontSize: 13, fontWeight: "600", color: TEXT, textAlign: "right" },
  summaryBody: { flex: 1, minWidth: 0 },
  summaryLabel: {
    fontSize: 17,
    color: MUTED,
    marginTop: 2,
  },
  tabsCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    marginTop: 8,
    paddingTop: 12,
    paddingBottom: 16,
  },
  segment: {
    marginHorizontal: 16,
    padding: 4,
    borderRadius: 14,
    backgroundColor: "#F0F0F3",
    flexDirection: "row",
  },
  segmentBtn: {
    flex: 1,
    height: 42,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  segmentBtnActive: { backgroundColor: BLUE },
  segmentText: { fontSize: 17, color: "#6B6B76" },
  segmentTextActive: { color: "#fff", fontWeight: "500" },
  mediaRow: {
    gap: 6,
    paddingHorizontal: 16,
    marginTop: 12,
  },
  mediaThumb: {
    width: 96,
    height: 116,
    borderRadius: 14,
    overflow: "hidden",
    backgroundColor: "#F0F0F3",
  },
  mediaThumbImg: { width: "100%", height: "100%" },
  playBadge: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginTop: -11,
    marginLeft: -11,
  },
  viewAll: {
    fontSize: 17,
    fontWeight: "500",
    color: BLUE,
    paddingHorizontal: 16,
    marginTop: 12,
  },
  card: {
    backgroundColor: "#fff",
    borderRadius: 24,
    marginTop: 8,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
  },
  cardTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  cardDate: { fontSize: 16, color: MUTED },
  authorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 12,
  },
  avatarWrap: { alignItems: "center", justifyContent: "center" },
  avatarWrapTop: { width: 60, height: 60 },
  avatarWrapNormal: { width: 46, height: 46 },
  avatar: {
    borderRadius: 999,
    backgroundColor: "#E9E9EE",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarTop: { width: 40, height: 40 },
  avatarNormal: { width: 46, height: 46 },
  avatarText: { color: "#6B6B76", fontWeight: "600" },
  authorInfo: { flex: 1, minWidth: 0 },
  authorNameRow: { flexDirection: "row", alignItems: "center", gap: 2 },
  authorName: {
    fontSize: 18,
    fontWeight: "600",
    color: TEXT,
    flexShrink: 1,
  },
  authorLabel: { fontSize: 16, color: MUTED, marginTop: 1 },
  subscribeBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 14,
    backgroundColor: "#EAF2FF",
    alignItems: "center",
    justifyContent: "center",
  },
  subscribeBtnOn: { backgroundColor: "#F0F0F3" },
  subscribeText: { fontSize: 16, fontWeight: "600" },
  subscribeTextOn: { color: "#6B6B76" },
  variantLine: {
    fontSize: 16,
    lineHeight: 22,
    color: MUTED,
    marginTop: 12,
  },
  translateBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: "#F0F0F3",
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  translateText: { fontSize: 17, fontWeight: "600", color: TEXT },
  commentLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: TEXT,
    marginTop: 16,
  },
  commentText: {
    fontSize: 16,
    lineHeight: 23,
    color: TEXT,
    marginTop: 6,
  },
  sellerNote: {
    marginTop: 12,
    borderRadius: 14,
    backgroundColor: "#F6F6F9",
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  sellerNoteTitle: { fontSize: 14, fontWeight: "600", color: TEXT },
  sellerNoteText: {
    fontSize: 15,
    lineHeight: 21,
    color: "rgba(31,31,35,0.8)",
    marginTop: 2,
  },
  cardMediaRow: { gap: 6, marginTop: 16 },
  cardMediaThumb: {
    height: 200,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#F0F0F3",
  },
  cardMediaImg: { width: "100%", height: "100%" },
  cardPlayBadge: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginTop: -13,
    marginLeft: -13,
  },
  reactionsLabel: {
    fontSize: 16,
    color: MUTED,
    marginTop: 16,
  },
  reactionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 8,
  },
  reactionBtn: {
    height: 44,
    minWidth: 64,
    paddingHorizontal: 14,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  reactionCount: { fontSize: 17, fontWeight: "600" },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#F0F0F3",
    alignItems: "center",
    justifyContent: "center",
  },
  emptyCard: {
    backgroundColor: "#fff",
    borderRadius: 24,
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 40,
    alignItems: "center",
  },
  emptyTitle: { fontSize: 17, fontWeight: "600", color: TEXT },
  emptySub: { fontSize: 15, color: MUTED, marginTop: 4 },
  toast: {
    position: "absolute",
    alignSelf: "center",
    backgroundColor: "#1F1F23",
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  toastText: { color: "#fff", fontSize: 15, fontWeight: "500" },
  sheetWrap: { flex: 1, justifyContent: "flex-end" },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  sheetTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: TEXT,
    marginBottom: 14,
  },
  sheetCard: {
    borderWidth: 1,
    borderColor: "#ECECF1",
    borderRadius: 16,
    overflow: "hidden",
  },
  sheetOption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 15,
    paddingHorizontal: 16,
  },
  sheetDivider: {
    height: 1,
    backgroundColor: "#F0F0F4",
    marginHorizontal: 16,
  },
  sheetOptionText: { fontSize: 15, color: TEXT },
  sheetOptionTextActive: { color: BLUE, fontWeight: "700" },
  sheetBtn: {
    marginTop: 16,
    backgroundColor: BLUE,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  sheetBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
});
