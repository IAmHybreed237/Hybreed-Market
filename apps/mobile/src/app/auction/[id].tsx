import { useT } from "../../lib/i18n";
import { Image } from "expo-image";
import { useLocalSearchParams, router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Dimensions,
  Image as CoreImage,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Polyline } from "react-native-svg";
import { mediaAsset, getAuction, type Auction } from "../../lib/data";
import { theme } from "../../theme";

const { width: SCREEN_W } = Dimensions.get("window");

const stroke = {
  fill: "none",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const BackIcon = ({ size = 20, color = "#fff" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke}>
    <Polyline points="15 18 9 12 15 6" stroke={color} strokeWidth={2.2} />
  </Svg>
);

const HeartIcon = ({
  size = 20,
  filled = false,
  color = "#fff",
}: {
  size?: number;
  filled?: boolean;
  color?: string;
}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"
      fill={filled ? "#EF4444" : "none"}
      stroke={filled ? "#EF4444" : color}
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const ShareIcon = ({ size = 20, color = "#fff" }: { size?: number; color?: string }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" {...stroke}>
    <Circle cx={18} cy={5} r={3} stroke={color} strokeWidth={2} />
    <Circle cx={6} cy={12} r={3} stroke={color} strokeWidth={2} />
    <Circle cx={18} cy={19} r={3} stroke={color} strokeWidth={2} />
    <Path d="M8.6 10.6l6.8-4.2M8.6 13.4l6.8 4.2" stroke={color} strokeWidth={2} />
  </Svg>
);

export default function AuctionDetailScreen() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();

  const [auction, setAuction] = useState<Auction | null>(null);
  const [loading, setLoading] = useState(true);
  const [fav, setFav] = useState(false);
  const [header, setHeader] = useState(false);
  const [galleryH, setGalleryH] = useState(SCREEN_W / 0.95);
  const [imgRatios, setImgRatios] = useState<Record<string, number>>({});

  useEffect(() => {
    (async () => {
      try {
        if (!id) return;
        const a = await getAuction(id);
        setAuction(a);
        if (!a) return;
        // prefetch image dimensions
        const urls = new Set<string>([
          ...(a.product?.images?.map((i) => i.url) ?? []),
          ...(a.product?.thumbnail ? [a.product.thumbnail] : []),
        ]);
        urls.forEach((u) => {
          CoreImage.getSize(
            u,
            (w, h) => {
              if (w > 0 && h > 0) {
                setImgRatios((prev) =>
                  prev[u] === w / h ? prev : { ...prev, [u]: w / h },
                );
              }
            },
            () => {},
          );
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const displayImages: string[] = auction?.product?.images?.map((i) => i.url) ?? [];
  const thumb = auction?.product?.thumbnail;
  if (thumb && !displayImages.includes(thumb)) {
    displayImages.unshift(thumb);
  }

  const slideH = (uri: string) => {
    const r = imgRatios[uri] || 1;
    return SCREEN_W / Math.max(0.75, Math.min(r, 1.3));
  };
  const maxSlideH = Math.max(
    ...displayImages.map((u) => slideH(u)),
    SCREEN_W / 0.95,
  );

  const onScroll = (e: any) => {
    const y = e.nativeEvent.contentOffset.y;
    setHeader((prev) => (prev ? y > galleryH - 72 : y > galleryH - 56));
  };

  const shareAuction = async () => {
    try {
      await Share.share({
        message: t("auc.share_title", { title: auction?.product?.title ?? auction?.title ?? t("auc.word_auction") }),
      });
    } catch {}
  };

  if (loading) {
    return (
      <View style={styles.safe}>
        <View style={[styles.galleryWrap, { marginTop: insets.top + 8 }]} />
        <View style={styles.mainCard}>
          <View style={{ height: 20, width: "70%", backgroundColor: "#E5E5EA", borderRadius: 4 }} />
          <View style={{ height: 18, width: "40%", marginTop: 10, backgroundColor: "#E5E5EA", borderRadius: 4 }} />
        </View>
      </View>
    );
  }

  if (!auction) {
    return (
      <View style={[styles.safe, styles.center]}>
        <Text style={styles.missingTitle}>{t("auc.not_found")}</Text>
      </View>
    );
  }

  return (
    <View style={styles.safe}>
      <ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingBottom: 140 }}
      >
        {/* 1. gallery */}
        <View
          style={[styles.galleryWrap, { marginTop: insets.top + 8 }]}
          onLayout={(e) => {
            const h = e.nativeEvent.layout.height;
            if (h > 0 && Math.abs(h - galleryH) > 1) setGalleryH(h);
          }}
        >
          <ScrollView
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            style={{ height: maxSlideH }}
            decelerationRate="fast"
          >
            {displayImages.map((uri, i) => (
              <Pressable
                key={uri + i}
                style={[styles.slide, { height: slideH(uri) }]}
              >
                <Image
                  source={{ uri: mediaAsset(uri, "card") }}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  transition={200}
                  recyclingKey={uri}
                  onLoad={(e: any) => {
                    const w = e?.source?.width;
                    const h = e?.source?.height;
                    if (w && h) {
                      const r = w / h;
                      setImgRatios((prev) =>
                        prev[uri] === r ? prev : { ...prev, [uri]: r },
                      );
                    }
                  }}
                />
              </Pressable>
            ))}
          </ScrollView>

          {/* overlay buttons */}
          {!header && (
            <>
              <Pressable
                style={[styles.overlayBtn, { top: 16, left: 16 }]}
                onPress={() => router.back()}
              >
                <BackIcon size={20} />
              </Pressable>
              <View style={[styles.overlayRight, { top: 16, right: 16 }]}>
                <Pressable style={styles.overlayCircle} onPress={() => setFav((f) => !f)}>
                  <HeartIcon size={20} filled={fav} />
                </Pressable>
                <Pressable style={styles.overlayCircle} onPress={shareAuction}>
                  <ShareIcon size={20} />
                </Pressable>
              </View>
            </>
          )}
        </View>

        {/* 2. main card - header + image only for now */}
        <View style={styles.mainCard}>
          <Text style={styles.pdpTitle} numberOfLines={2}>
            {auction.product?.title ?? auction.title}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  missingTitle: { color: theme.colors.text, fontSize: 18, marginTop: 12 },
  galleryWrap: {
    width: SCREEN_W,
    backgroundColor: "#fff",
  },
  slide: { width: SCREEN_W },
  overlayBtn: {
    position: "absolute",
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  overlayRight: {
    position: "absolute",
    flexDirection: "row",
    gap: 12,
  },
  overlayCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(0,0,0,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  mainCard: {
    backgroundColor: "#fff",
    marginHorizontal: 12,
    marginTop: 4,
    borderRadius: 16,
    padding: 16,
  },
  pdpTitle: {
    color: theme.colors.text,
    fontSize: 20,
    fontWeight: "600",
    marginTop: 4,
    marginBottom: 4,
  },
});
