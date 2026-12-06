import { useT } from "../lib/i18n";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useVideoPlayer, VideoView, type VideoPlayer } from "expo-video";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Alert,
  FlatList,
  Pressable,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Svg, { Path, Polyline } from "react-native-svg";
import { useCart } from "../lib/cart";
import { reviewMediaNav } from "../lib/review-media-nav";
import {
  getFirstOffer,
  getProductByHandle,
  getProductImage,
  getProductPrice,
  getProductReviews,
  getRegion,
  getVariantPrice,
  reactToReview,
  reportReview,
  mediaAsset,
  type Offer,
  type Product,
  type ProductReview,
  type ReviewMediaItem,
} from "../lib/data";
import { SkeletonBox } from "../components/Skeleton";

const cartIcon = require("../../assets/img/cart-icon.png");

type FeedItem = { media: ReviewMediaItem; review: ProductReview };

const stroke = {
  fill: "none",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const CloseIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" {...stroke}>
    <Polyline
      points="15 18 9 12 15 6"
      stroke="#fff"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const ThumbsUpIcon = ({ filled }: { filled: boolean }) => (
  <MaterialCommunityIcons
    name={filled ? "thumb-up" : "thumb-up-outline"}
    size={30}
    color={filled ? "#2563EB" : "#fff"}
  />
);

const FlagIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" {...stroke}>
    <Path
      d="M5 21V4m0 1h13l-2.5 4L18 13H5"
      stroke="#fff"
      strokeWidth={1.8}
    />
  </Svg>
);

const ShareIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" {...stroke}>
    <Path
      d="M12 3v13m0-13 4 4m-4-4-4 4"
      stroke="#fff"
      strokeWidth={1.8}
    />
    <Path
      d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"
      stroke="#fff"
      strokeWidth={1.8}
    />
  </Svg>
);

const MuteIcon = ({ muted }: { muted: boolean }) => (
  <Svg width={26} height={26} viewBox="0 0 24 24" {...stroke}>
    <Path
      d="M11 5 6.5 9H3v6h3.5L11 19V5z"
      stroke="#fff"
      strokeWidth={1.8}
      fill={muted ? "none" : "#fff"}
    />
    {muted ? (
      <Path d="M16 9l5 6m0-6-5 6" stroke="#fff" strokeWidth={1.8} />
    ) : (
      <Path
        d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12"
        stroke="#fff"
        strokeWidth={1.8}
      />
    )}
  </Svg>
);

const StarIcon = ({ filled }: { filled: boolean }) => (
  <Svg width={14} height={14} viewBox="0 0 24 24">
    <Path
      d="M12 2l3 6.3L22 9.3l-5 4.9L18.2 21 12 17.8 5.8 21 7 14.2 2 9.3l7-1z"
      fill={filled ? "#F59E0B" : "#DCDCE2"}
    />
  </Svg>
);

const VideoPage = ({
  uri,
  mediaId,
  active,
  muted,
  loop,
  onEnd,
  playerMap,
}: {
  uri: string;
  mediaId: string;
  active: boolean;
  muted: boolean;
  loop: boolean;
  onEnd: () => void;
  playerMap: Map<string, VideoPlayer>;
}) => {
  const player = useVideoPlayer(uri, p => {
    p.loop = loop;
  });
  const [paused, setPaused] = useState(false);
  const endedRef = useRef(false);
  const wasActiveRef = useRef(false);

  useEffect(() => {
    playerMap.set(mediaId, player);
    return () => {
      playerMap.delete(mediaId);
    };
  }, [playerMap, mediaId, player]);

  useEffect(() => {
    return () => {
      try {
        player.release();
      } catch {}
    };
  }, [player]);

  /* eslint-disable react-hooks/immutability -- expo-video player is a mutable native object */
  useEffect(() => {
    player.muted = muted;
    player.volume = muted ? 0 : 1;
    if (!active || paused) {
      player.pause();
    } else if (!wasActiveRef.current && endedRef.current) {
      endedRef.current = false;
      player.replay();
    } else {
      player.play();
    }
    wasActiveRef.current = active;
  }, [active, paused, muted, player]);
  /* eslint-enable react-hooks/immutability */

  useEffect(() => {
    const sub = player.addListener("playToEnd", () => {
      endedRef.current = true;
      onEnd();
    });
    return () => sub.remove();
  }, [player, onEnd]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        nativeControls={false}
      />
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => setPaused(p => !p)}
      />
      {paused && active && (
        <View style={styles.pauseBadge} pointerEvents="none">
          <View style={styles.pauseBadgeInner}>
            <MaterialCommunityIcons name="pause" size={48} color="#fff" />
          </View>
        </View>
      )}
    </View>
  );
};

/**
 * Mounts the real VideoPage only after the page has been viewable once —
 * useVideoPlayer starts buffering on creation, so players for never-viewed
 * pages would burn data for media the user may never see.
 */
const LazyVideoPage = (props: {
  uri: string;
  mediaId: string;
  active: boolean;
  muted: boolean;
  loop: boolean;
  onEnd: () => void;
  playerMap: Map<string, VideoPlayer>;
}) => {
  // one-way latch: once a page has been viewable it keeps its player mounted
  const [activated, setActivated] = useState(props.active);
  if (props.active && !activated) setActivated(true);
  if (!activated) {
    return (
      <View
        style={[StyleSheet.absoluteFill, { backgroundColor: "#0b0b0c" }]}
      />
    );
  }
  return <VideoPage {...props} />;
};

const ImagePage = ({ uri }: { uri: string }) => (
  <Image
    source={{ uri }}
    style={StyleSheet.absoluteFill}
    contentFit="cover"
  />
);

const ActionBtn = ({
  onPress,
  children,
  label,
}: {
  onPress: () => void;
  children: React.ReactNode;
  label: string;
}) => (
  <Pressable onPress={onPress} style={styles.actionBtn} accessibilityLabel={label}>
    {children}
  </Pressable>
);

export default function ReviewMediaScreen() {
  const t = useT();
  const { handle, mediaId } = useLocalSearchParams<{
    handle: string;
    mediaId: string;
  }>();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { addItem } = useCart();

  const [feed, setFeed] = useState<FeedItem[] | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [offer, setOffer] = useState<Offer | null>(null);
  const [regionId, setRegionId] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(false);
  const [likes, setLikes] = useState<
    Record<string, { active: boolean; count: number }>
  >({});
  const [toast, setToast] = useState<string | null>(null);
  const listRef = useRef<FlatList<FeedItem>>(null);
  const activeRef = useRef(0);
  const playersRef = useRef(new Map<string, VideoPlayer>());

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  const onVideoEnd = useCallback(() => {
    const next = activeRef.current + 1;
    if (next < (feed?.length ?? 0)) {
      listRef.current?.scrollToOffset({
        offset: next * height,
        animated: true,
      });
    }
  }, [feed?.length, height]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const region = await getRegion();
        if (!region || !handle) return;
        setRegionId(region.id);
        const p = await getProductByHandle(handle, region.id);
        if (!alive) return;
        setProduct(p);
        if (p) {
          const first = await getFirstOffer({
            productId: p.id,
            regionId: region.id,
          });
          if (alive) setOffer(first);
          const res = await getProductReviews(p.id, null, { limit: 50 });
          if (!alive) return;
          const items: FeedItem[] = [];
          for (const review of res.reviews) {
            for (const media of review.media ?? []) {
              items.push({ media, review });
            }
          }
          setFeed(items);
          const idx = items.findIndex(it => it.media.id === mediaId);
          setActive(idx >= 0 ? idx : 0);
          if (idx > 0) {
            requestAnimationFrame(() =>
              listRef.current?.scrollToOffset({
                offset: idx * height,
                animated: false,
              }),
            );
          }
        }
      } catch {
        if (alive) setFeed([]);
      }
    })();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handle, mediaId]);

  const current = feed?.[active] ?? null;
  const review = current?.review ?? null;

  const likeState = useCallback(
    (r: ProductReview) => {
      const o = likes[r.id];
      if (o) return o;
      return {
        active: r.mine.includes("like"),
        count: r.reactions.like,
      };
    },
    [likes],
  );

  const onLike = async () => {
    if (!review) return;
    const prev = likeState(review);
    setLikes(m => ({
      ...m,
      [review.id]: { active: !prev.active, count: prev.count + (prev.active ? -1 : 1) },
    }));
    try {
      const res = await reactToReview(review.id, "like");
      setLikes(m => ({
        ...m,
        [review.id]: {
          active: res.active,
          count: res.reactions.like ?? prev.count,
        },
      }));
    } catch {
      setLikes(m => ({ ...m, [review.id]: prev }));
      setToast(t("rm.couldn_t_save_like"));
    }
  };

  const onReport = () => {
    if (!review) return;
    Alert.alert(t("rm.report_review"), t("rm.why_are_you_reporting_this"), [
      { text: t("rm.cancel"), style: "cancel" },
      {
        text: t("rm.report"),
        style: "destructive",
        onPress: async () => {
          try {
            await reportReview(review.id);
            setToast(t("rm.report_submitted"));
          } catch {
            setToast(t("rm.couldn_t_submit_report"));
          }
        },
      },
    ]);
  };

  const onShare = async () => {
    const title = product?.title ?? t("rm.product");
    try {
      await Share.share({
        message: `${title} - ${review?.text?.slice(0, 80) ?? ""}\n${process.env.EXPO_PUBLIC_STOREFRONT_URL ?? ""}/product/${handle ?? ""}`,
      });
    } catch {}
  };

  const onCart = async () => {
    try {
      let o = offer;
      if (!o?.id && product && regionId) {
        o = await getFirstOffer({ productId: product.id, regionId });
      }
      if (!o?.id) {
        setToast(t("rm.item_unavailable"));
        return;
      }
      await addItem(o.id, 1);
      setToast(t("rm.added_to_cart"));
    } catch {
      setToast(t("rm.couldn_t_add_to_cart"));
    }
  };

  const close = () => {
    if (review) reviewMediaNav.pendingReviewId = review.id;
    if (router.canGoBack()) router.back();
    else router.replace(`/product/${handle}`);
  };

  const price = useMemo(() => {
    if (!product) return null;
    const pv = getVariantPrice(product.variants?.[0]);
    return pv.amount ?? getProductPrice(product)?.amount ?? null;
  }, [product]);

  const productImg = product ? getProductImage(product) : null;

  const renderItem = useCallback(
    ({ item, index }: { item: FeedItem; index: number }) => {
      const isVideo = item.media.type === "video";
      const uri =
        mediaAsset(
          isVideo ? item.media.url : item.media.thumbnail_url || item.media.url,
          "full",
        ) ?? "";
      return (
        <View style={{ width: "100%", height }}>
          {isVideo ? (
            <LazyVideoPage
              uri={uri}
              mediaId={item.media.id}
              active={index === active}
              muted={muted}
              loop={index === (feed?.length ?? 0) - 1}
              onEnd={onVideoEnd}
              playerMap={playersRef.current}
            />
          ) : (
            <ImagePage uri={uri} />
          )}
          <View style={styles.scrim} pointerEvents="none" />
        </View>
      );
    },
    [active, muted, height, feed, onVideoEnd],
  );

  const playerMap = playersRef.current;

  const onMute = () => {
    const next = !muted;
    setMuted(next);
    playerMap.forEach(p => {
      try {
        p.muted = next;
        p.volume = next ? 0 : 1;
      } catch {}
    });
  };

  if (feed === null) {
    return (
      <View style={styles.loading}>
        <StatusBar style="light" />
        <SkeletonBox
          color="#26262C"
          style={{ flex: 1, borderRadius: 0 }}
        />
        <View
          style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}
          pointerEvents="none"
        >
          <View style={styles.authorRow}>
            <SkeletonBox
              color="#3A3A44"
              style={{ width: 38, height: 38, borderRadius: 19 }}
            />
            <View style={{ flex: 1, gap: 6 }}>
              <SkeletonBox color="#3A3A44" style={{ width: "45%", height: 14 }} />
              <SkeletonBox color="#3A3A44" style={{ width: "25%", height: 11 }} />
            </View>
          </View>
          <View style={{ flexDirection: "row", gap: 3, marginTop: 10 }}>
            {[0, 1, 2, 3, 4].map(i => (
              <SkeletonBox
                key={i}
                color="#3A3A44"
                style={{ width: 14, height: 14, borderRadius: 3 }}
              />
            ))}
          </View>
          <SkeletonBox color="#3A3A44" style={{ width: "90%", height: 13, marginTop: 8 }} />
          <SkeletonBox color="#3A3A44" style={{ width: "70%", height: 13, marginTop: 6 }} />
          <SkeletonBox
            color="#3A3A44"
            style={{
              height: 68,
              borderRadius: 16,
              marginTop: 14,
            }}
          />
        </View>
      </View>
    );
  }

  if (feed.length === 0) {
    return (
      <View style={[styles.loading, { backgroundColor: "#000" }]}>
        <StatusBar style="light" />
        <Pressable onPress={close} style={styles.closeBtn}>
          <CloseIcon />
        </Pressable>
        <Text style={styles.emptyText}>{t("rm.no_media_to_show")}</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <FlatList
        ref={listRef}
        data={feed}
        keyExtractor={item => item.media.id}
        renderItem={renderItem}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        getItemLayout={(_, index) => ({
          length: height,
          offset: height * index,
          index,
        })}
        initialScrollIndex={Math.min(active, feed.length - 1)}
        onMomentumScrollEnd={e =>
          setActive(Math.round(e.nativeEvent.contentOffset.y / height))
        }
      />

      {/* top close */}
      <Pressable
        onPress={close}
        style={[styles.closeBtn, { top: insets.top + 10 }]}
        accessibilityLabel={t("rm.close")}
      >
        <CloseIcon />
      </Pressable>

      {/* right action column */}
      {review && (
        <View
          style={[styles.actions, { bottom: insets.bottom + 190 }]}
          pointerEvents="box-none"
        >
          <ActionBtn onPress={onLike} label={t("rm.like_review")}>
            <ThumbsUpIcon filled={likeState(review).active} />
            <Text style={styles.actionCount}>{likeState(review).count}</Text>
          </ActionBtn>
          <ActionBtn onPress={onReport} label={t("rm.report_review")}>
            <FlagIcon />
          </ActionBtn>
          <ActionBtn onPress={onShare} label={t("rm.share")}>
            <ShareIcon />
          </ActionBtn>
          {current?.media.type === "video" && (
            <ActionBtn onPress={onMute} label={t("rm.mute")}>
              <MuteIcon muted={muted} />
            </ActionBtn>
          )}
        </View>
      )}

      {/* bottom overlay */}
      {review && product && (
        <View
          style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}
          pointerEvents="box-none"
        >
          <View style={styles.authorRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {review.author.initial}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.authorName} numberOfLines={1}>
                {review.author.name}
              </Text>
              {review.author.label ? (
                <Text style={styles.authorLabel}>{review.author.label}</Text>
              ) : null}
            </View>
          </View>

          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map(i => (
              <StarIcon key={i} filled={i <= review.rating} />
            ))}
          </View>
          {!!review.text && (
            <Text style={styles.reviewText} numberOfLines={3}>
              {review.text}
            </Text>
          )}

          <Pressable
            style={styles.productCard}
            onPress={() => router.push(`/product/${product.handle}`)}
          >
            {productImg ? (
              <Image
                source={{ uri: mediaAsset(productImg, "thumb") }}
                style={styles.productThumb}
                contentFit="cover"
              />
            ) : (
              <View style={[styles.productThumb, { backgroundColor: "#E5E5EA" }]} />
            )}
            <View style={styles.productInfo}>
              <Text style={styles.productTitle} numberOfLines={1}>
                {product.title}
              </Text>
              {price != null && (
                <Text style={styles.productPrice}>
                  {Math.round(price).toLocaleString("en-US")} XAF
                </Text>
              )}
            </View>
            <Pressable
              style={styles.cartBtn}
              onPress={onCart}
              accessibilityLabel={t("rm.add_to_cart")}
            >
              <Image
                source={cartIcon}
                style={styles.cartIcon}
                tintColor="#2563EB"
                contentFit="contain"
              />
            </Pressable>
          </Pressable>
        </View>
      )}

      {toast && (
        <View style={[styles.toast, { bottom: insets.bottom + 24 }]}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#000" },
  loading: { flex: 1, backgroundColor: "#000" },
  emptyText: {
    color: "#fff",
    fontSize: 16,
    marginTop: 120,
    textAlign: "center",
  },
  scrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.15)",
  },
  closeBtn: {
    position: "absolute",
    left: 16,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  actions: {
    position: "absolute",
    right: 12,
    alignItems: "center",
    gap: 22,
    zIndex: 10,
  },
  pauseBadge: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  pauseBadgeInner: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  actionBtn: { alignItems: "center", gap: 4 },
  actionCount: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowRadius: 4,
  },
  bottom: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    zIndex: 10,
  },
  authorRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.9)",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#1F2937", fontWeight: "700", fontSize: 15 },
  authorName: {
    color: "#fff",
    fontSize: 15,
    fontWeight: "700",
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowRadius: 4,
  },
  authorLabel: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 12,
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowRadius: 4,
  },
  starsRow: { flexDirection: "row", gap: 3, marginTop: 10 },
  reviewText: {
    color: "rgba(255,255,255,0.95)",
    fontSize: 14,
    marginTop: 6,
    textShadowColor: "rgba(0,0,0,0.7)",
    textShadowRadius: 6,
  },
  productCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(45, 45, 55, 0.6)",
    borderRadius: 16,
    padding: 8,
    marginTop: 14,
    gap: 10,
  },
  productThumb: { width: 52, height: 52, borderRadius: 10 },
  productInfo: { flex: 1, minWidth: 0 },
  productTitle: { fontSize: 13, fontWeight: "600", color: "#fff" },
  productPrice: {
    fontSize: 14,
    fontWeight: "700",
    color: "#7AAEFF",
    marginTop: 2,
  },
  cartBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#EFF6FF",
    alignItems: "center",
    justifyContent: "center",
  },
  cartIcon: { width: 22, height: 22 },
  toast: {
    position: "absolute",
    alignSelf: "center",
    backgroundColor: "rgba(0,0,0,0.75)",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  toastText: { color: "#fff", fontSize: 13, fontWeight: "600" },
});
