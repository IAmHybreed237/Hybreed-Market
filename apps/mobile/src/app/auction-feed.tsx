import { gt, useT } from "../lib/i18n";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import {
  useVideoPlayer,
  VideoView,
  type VideoContentFit,
  type VideoPlayer,
} from "expo-video";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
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
import {
  formatXaf,
  getAuctionPrice,
  listAuctions,
  mediaAsset,
  type Auction,
} from "../lib/data";
import { SkeletonBox } from "../components/Skeleton";
import AuctionCommentsSheet from "../components/AuctionCommentsSheet";

const GREEN = "#16a34a";
const RED = "#ef4444";

const pad2 = (n: number) => String(n).padStart(2, "0");

const countdown = (
  endAt: string | undefined,
  now: number,
): { text: string; urgent: boolean } => {
  if (!endAt) return { text: "", urgent: false };
  const ms = new Date(endAt).getTime() - now;
  if (ms <= 0) return { text: gt("auc.time_ended"), urgent: false };
  const totalSec = Math.floor(ms / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const urgent = ms < 2 * 60 * 60 * 1000;
  if (days > 0) return { text: gt("auc.time_dh", { d: days, h: hrs }), urgent };
  if (hrs > 0) return { text: gt("auc.time_hm", { h: pad2(hrs), m: pad2(mins) }), urgent };
  if (ms < 5 * 60 * 1000)
    return { text: gt("auc.time_ms", { m: mins, s: pad2(secs) }), urgent: true };
  return { text: gt("auc.time_m", { m: mins }), urgent };
};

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

const HeartIcon = ({ filled }: { filled: boolean }) => (
  <MaterialCommunityIcons
    name={filled ? "heart" : "heart-outline"}
    size={30}
    color={filled ? RED : "#fff"}
  />
);

const formatCount = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`
    : n >= 1000
      ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K`
      : String(n);

const ChatIcon = () => (
  <MaterialCommunityIcons name="comment-outline" size={28} color="#fff" />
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

const VideoPage = ({
  uri,
  mediaId,
  active,
  muted,
  playerMap,
}: {
  uri: string;
  mediaId: string;
  active: boolean;
  muted: boolean;
  playerMap: Map<string, VideoPlayer>;
}) => {
  const player = useVideoPlayer(uri, p => {
    p.loop = true;
  });
  const [paused, setPaused] = useState(false);
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const wasActiveRef = useRef(false);
  const fit: VideoContentFit = isWide(dims?.w, dims?.h) ? "contain" : "cover";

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

  useEffect(() => {
    const read = () => {
      const s = player.videoTrack?.size;
      if (s && s.width > 0 && s.height > 0) {
        setDims(prev =>
          prev && prev.w === s.width && prev.h === s.height
            ? prev
            : { w: s.width, h: s.height },
        );
      }
    };
    read();
    const sub = player.addListener("videoTrackChange", read);
    return () => sub.remove();
  }, [player]);

  /* eslint-disable react-hooks/immutability -- expo-video player is a mutable native object */
  useEffect(() => {
    player.muted = muted;
    player.volume = muted ? 0 : 1;
    if (!active || paused) {
      player.pause();
    } else {
      if (!wasActiveRef.current) player.replay();
      player.play();
    }
    wasActiveRef.current = active;
  }, [active, paused, muted, player]);
  /* eslint-enable react-hooks/immutability */

  return (
    <View style={StyleSheet.absoluteFill}>
      <VideoView
        player={player}
        style={StyleSheet.absoluteFill}
        contentFit={fit}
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
  playerMap: Map<string, VideoPlayer>;
}) => {
  // one-way latch: once a page has been viewable it keeps its player mounted
  // (render-phase adjust, same convention as WhatsAppGate's prevVisible)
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

const isWide = (w?: number | null, h?: number | null) =>
  !!w && !!h && w > h * 1.1;

const ImagePage = ({ uri }: { uri: string }) => {
  const { width, height } = useWindowDimensions();
  const [dims, setDims] = useState<{ w: number; h: number } | null>(null);
  const screenAR = width / height;
  const imgAR = dims ? dims.w / dims.h : null;
  // Cover only when the image already matches the screen shape;
  // otherwise contain so the full image is visible.
  const cover = imgAR !== null && Math.abs(imgAR - screenAR) <= screenAR * 0.1;

  if (!cover) {
    return (
      <View style={StyleSheet.absoluteFill}>
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          blurRadius={40}
        />
        <View
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(0,0,0,0.35)" },
          ]}
        />
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          contentFit="contain"
          onLoad={e =>
            setDims({ w: e.source.width, h: e.source.height })
          }
        />
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={StyleSheet.absoluteFill}
      contentFit="cover"
    />
  );
};

type MediaItem = { type: "video" | "image"; uri: string };

const auctionMedia = (a: Auction): MediaItem[] => {
  const items: MediaItem[] = [];
  const seen = new Set<string>();
  const push = (type: MediaItem["type"], raw?: string | null) => {
    if (!raw) return;
    const uri = mediaAsset(raw, "card");
    if (!uri || seen.has(uri)) return;
    seen.add(uri);
    items.push({ type, uri });
  };
  push("video", auctionVideo(a));
  push("image", a.product?.thumbnail);
  for (const img of a.product?.images ?? []) push("image", img.url);
  return items;
};

const FeedPage = ({
  auction,
  active,
  muted,
  playerMap,
  height,
  onMediaIndex,
}: {
  auction: Auction;
  active: boolean;
  muted: boolean;
  playerMap: Map<string, VideoPlayer>;
  height: number;
  onMediaIndex: (auctionId: string, index: number) => void;
}) => {
  const { width } = useWindowDimensions();
  const media = useMemo(() => auctionMedia(auction), [auction]);
  const [idx, setIdx] = useState(0);

  return (
    <View style={{ width: "100%", height }}>
      {media.length > 0 ? (
        <FlatList
          data={media}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(_, i) => String(i)}
          getItemLayout={(_, i) => ({
            length: width,
            offset: width * i,
            index: i,
          })}
          onMomentumScrollEnd={e => {
            const i = Math.round(e.nativeEvent.contentOffset.x / width);
            setIdx(i);
            onMediaIndex(auction.id, i);
          }}
          renderItem={({ item: m, index: i }) => (
            <View style={{ width, height }}>
              {m.type === "video" ? (
                <LazyVideoPage
                  uri={m.uri}
                  mediaId={`${auction.id}:${i}`}
                  active={active && i === idx}
                  muted={muted}
                  playerMap={playerMap}
                />
              ) : (
                <ImagePage uri={m.uri} />
              )}
            </View>
          )}
        />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: "#111" }]}>
          <View style={styles.imgEmpty}>
            <MaterialCommunityIcons
              name="image-outline"
              size={64}
              color="#444"
            />
          </View>
        </View>
      )}
      <View style={styles.scrim} pointerEvents="none" />
    </View>
  );
};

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

const auctionImage = (a: Auction): string | null =>
  a.product?.thumbnail ?? a.product?.images?.[0]?.url ?? null;

const auctionVideo = (a: Auction): string | null => {
  const v = a.metadata?.video_url;
  return typeof v === "string" && v ? v : null;
};

export default function AuctionFeedScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();

  const [feed, setFeed] = useState<Auction[] | null>(null);
  const [active, setActive] = useState(0);
  const [muted, setMuted] = useState(true);
  const [saved, setSaved] = useState<Record<string, boolean>>({});
  const [mediaIdx, setMediaIdx] = useState<Record<string, number>>({});
  const [now, setNow] = useState(() => Date.now());
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentCounts, setCommentCounts] = useState<Record<string, number>>({});
  const listRef = useRef<FlatList<Auction>>(null);
  const playersRef = useRef(new Map<string, VideoPlayer>());

  useEffect(() => {
    listAuctions({ status: "live", limit: 30 }).then(list => {
      setFeed(list);
    });
  }, []);

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(tick);
  }, []);

  const current = feed?.[active] ?? null;
  const isVideo = !!current && !!auctionVideo(current);

  const onShare = async () => {
    if (!current) return;
    try {
      await Share.share({
        message: t("auc.share_msg", { title: current.product?.title ?? current.title, price: formatXaf(getAuctionPrice(current) ?? 0) }),
      });
    } catch {}
  };

  const onSave = () => {
    if (!current) return;
    setSaved(m => ({ ...m, [current.id]: !m[current.id] }));
  };

  const playerMap = playersRef.current;

  const onMediaIndex = useCallback(
    (auctionId: string, index: number) =>
      setMediaIdx(m => (m[auctionId] === index ? m : { ...m, [auctionId]: index })),
    [],
  );

  const currentId = current?.id;
  const onCommentCount = useCallback(
    (count: number) => {
      if (currentId) setCommentCounts(m => ({ ...m, [currentId]: count }));
    },
    [currentId],
  );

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

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace("/auctions");
  };

  const renderItem = useCallback(
    ({ item, index }: { item: Auction; index: number }) => (
      <FeedPage
        auction={item}
        active={index === active}
        muted={muted}
        playerMap={playerMap}
        height={height}
        onMediaIndex={onMediaIndex}
      />
    ),
    [active, muted, height, playerMap, onMediaIndex],
  );

  if (feed === null) {
    return (
      <View style={styles.loading}>
        <StatusBar style="light" />
        <SkeletonBox
          color="#26262C"
          style={[StyleSheet.absoluteFill, { borderRadius: 0 }]}
        />

        {/* right action rail skeleton */}
        <View
          style={[styles.actions, { bottom: insets.bottom + 210 }]}
          pointerEvents="none"
        >
          {[0, 1, 2, 3].map(i => (
            <SkeletonBox
              key={i}
              color="#3A3A42"
              style={{ width: 34, height: 34, borderRadius: 17 }}
            />
          ))}
        </View>

        {/* bottom overlay skeleton */}
        <View
          style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}
          pointerEvents="none"
        >
          <View style={styles.authorRow}>
            <SkeletonBox
              color="#3A3A42"
              style={{ width: 38, height: 38, borderRadius: 19 }}
            />
            <View style={{ gap: 6 }}>
              <SkeletonBox color="#3A3A42" style={{ width: 110, height: 13 }} />
              <SkeletonBox color="#3A3A42" style={{ width: 70, height: 10 }} />
            </View>
          </View>
          <SkeletonBox
            color="#3A3A42"
            style={{ width: "82%", height: 15, marginTop: 14 }}
          />
          <SkeletonBox
            color="#3A3A42"
            style={{ width: "55%", height: 15, marginTop: 8 }}
          />
          <View style={styles.productCard}>
            <SkeletonBox
              color="#3A3A42"
              style={{ width: 52, height: 52, borderRadius: 10 }}
            />
            <View style={{ flex: 1, gap: 6 }}>
              <SkeletonBox color="#3A3A42" style={{ width: "45%", height: 11 }} />
              <SkeletonBox color="#3A3A42" style={{ width: "65%", height: 15 }} />
              <SkeletonBox color="#3A3A42" style={{ width: "35%", height: 11 }} />
            </View>
            <SkeletonBox
              color="#3A3A42"
              style={{ width: 56, height: 40, borderRadius: 20 }}
            />
          </View>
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
        <Text style={styles.emptyText}>{t("auc.feed_empty")}</Text>
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      <FlatList
        ref={listRef}
        data={feed}
        keyExtractor={item => item.id}
        renderItem={renderItem}
        pagingEnabled
        showsVerticalScrollIndicator={false}
        getItemLayout={(_, index) => ({
          length: height,
          offset: height * index,
          index,
        })}
        onMomentumScrollEnd={e =>
          setActive(Math.round(e.nativeEvent.contentOffset.y / height))
        }
      />

      {/* top close */}
      <Pressable
        onPress={close}
        style={[styles.closeBtn, { top: insets.top + 10 }]}
        accessibilityLabel={t("shared.close")}
      >
        <CloseIcon />
      </Pressable>

      {/* right action column */}
      {current && (
        <View
          style={[styles.actions, { bottom: insets.bottom + 210 }]}
          pointerEvents="box-none"
        >
          <ActionBtn onPress={onSave} label={t("auc.act_save")}>
            <HeartIcon filled={!!saved[current.id]} />
          </ActionBtn>
          <ActionBtn onPress={() => setCommentsOpen(true)} label={t("auc.act_comments")}>
            <ChatIcon />
            <Text style={styles.actionCount}>
              {formatCount(commentCounts[current.id] ?? current.comment_count ?? 0)}
            </Text>
          </ActionBtn>
          <ActionBtn onPress={onShare} label={t("auc.act_share")}>
            <ShareIcon />
          </ActionBtn>
          {isVideo && (
            <ActionBtn onPress={onMute} label={t("auc.act_mute")}>
              <MuteIcon muted={muted} />
            </ActionBtn>
          )}
        </View>
      )}

      {/* bottom overlay */}
      {current && (
        <View
          style={[styles.bottom, { paddingBottom: insets.bottom + 16 }]}
          pointerEvents="box-none"
        >
          {(() => {
            const media = auctionMedia(current);
            const idx = mediaIdx[current.id] ?? 0;
            return media.length > 1 ? (
              <View style={styles.dots} pointerEvents="none">
                {media.map((_, i) => (
                  <View
                    key={i}
                    style={[styles.dot, i === idx && styles.dotActive]}
                  />
                ))}
              </View>
            ) : null;
          })()}
          <View style={styles.authorRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>
                {(current.seller?.name ?? "S").charAt(0).toUpperCase()}
              </Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.authorName} numberOfLines={1}>
                {current.seller?.name ?? t("auc.seller_fallback")}
              </Text>
              {current.metadata?.location ? (
                <Text style={styles.authorLabel}>
                  {current.metadata.location}
                </Text>
              ) : null}
            </View>
          </View>

          <Text style={styles.auctionTitle} numberOfLines={2}>
            {current.product?.title ?? current.title}
          </Text>

          <Pressable
            style={styles.productCard}
            onPress={() => router.push(`/auction/${current.id}`)}
          >
            {auctionImage(current) ? (
              <Image
                source={{ uri: mediaAsset(auctionImage(current)!, "card") }}
                style={styles.productThumb}
                contentFit="cover"
              />
            ) : (
              <View style={[styles.productThumb, { backgroundColor: "#E5E5EA" }]} />
            )}
            <View style={styles.productInfo}>
              <Text style={styles.productBids}>
                {(current.bid_count ?? 0) > 0
                  ? t("auc.bid_count", { count: current.bid_count ?? 0 })
                  : t("auc.bids_empty_none")}
              </Text>
              <Text style={styles.productPrice}>
                {formatXaf(getAuctionPrice(current) ?? 0)}
              </Text>
              <Text
                style={[
                  styles.productCountdown,
                  countdown(current.end_at, now).urgent && styles.countdownRed,
                ]}
              >
                {countdown(current.end_at, now).text}
              </Text>
            </View>
            <Pressable
              style={styles.cartBtn}
              onPress={() => router.push(`/auction/${current.id}`)}
              accessibilityLabel={t("auc.place_bid")}
            >
              <Text style={styles.bidBtnText}>{t("auc.place_bid")}</Text>
            </Pressable>
          </Pressable>
        </View>
      )}
      {commentsOpen && current && (
        <AuctionCommentsSheet
          key={current.id}
          auctionId={current.id}
          onClose={() => setCommentsOpen(false)}
          onCount={onCommentCount}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  actionCount: {
    color: "#fff",
    fontSize: 12,
    fontWeight: "600",
    marginTop: 2,
    textAlign: "center",
  },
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
  imgEmpty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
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
  dots: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginBottom: 10,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.4)",
  },
  dotActive: { backgroundColor: "#fff" },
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
  auctionTitle: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
    marginTop: 10,
    textShadowColor: "rgba(0,0,0,0.6)",
    textShadowRadius: 4,
  },
  productCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(45, 45, 55, 0.6)",
    borderRadius: 16,
    padding: 8,
    marginTop: 12,
    gap: 10,
  },
  productThumb: { width: 52, height: 52, borderRadius: 10 },
  productInfo: { flex: 1, minWidth: 0 },
  productBids: { fontSize: 12, color: "rgba(255,255,255,0.75)", fontWeight: "600" },
  productPrice: {
    fontSize: 16,
    fontWeight: "700",
    color: GREEN,
    marginTop: 2,
  },
  productCountdown: {
    fontSize: 12,
    color: "#fff",
    marginTop: 2,
    fontWeight: "600",
  },
  countdownRed: { color: RED },
  cartBtn: {
    minWidth: 56,
    height: 40,
    borderRadius: 20,
    backgroundColor: GREEN,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  bidBtnText: { color: "#fff", fontSize: 14, fontWeight: "700" },
});
