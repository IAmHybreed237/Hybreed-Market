import { router } from "expo-router";
import { Image } from "expo-image";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { CssGradient } from "./CssGradient";
import { useT } from "../lib/i18n";
import type { TranslationKey } from "../lib/i18n/en";
import { getBanners, openBannerLink, slotBanners, type Banner } from "../lib/banners";
import { mediaAsset } from "../lib/data";

const bannerMobile = require("../../assets/img/hero/banner-mobile.png");

const DEFAULT_SLIDES = [
  {
    kind: "image" as const,
    heading: "hero.sale" as TranslationKey,
    href: "/categories",
  },
  {
    kind: "gradient" as const,
    heading: "hero.protected" as TranslationKey,
    bg: {
      angle: 120,
      stops: [
        { offset: 0, color: "#1d4ed8" },
        { offset: 0.55, color: "#2563eb" },
        { offset: 1, color: "#3b82f6" },
      ],
    },
    href: "/categories",
  },
  {
    kind: "gradient" as const,
    heading: "hero.sell_where" as TranslationKey,
    bg: {
      angle: 120,
      stops: [
        { offset: 0, color: "#1e3a8a" },
        { offset: 0.55, color: "#1d4ed8" },
        { offset: 1, color: "#2563eb" },
      ],
    },
    href: "/seller",
  },
  {
    kind: "gradient" as const,
    heading: "hero.pay_small_small" as TranslationKey,
    bg: {
      angle: 120,
      stops: [
        { offset: 0, color: "#1e40af" },
        { offset: 0.55, color: "#3b82f6" },
        { offset: 1, color: "#60a5fa" },
      ],
    },
    href: "/categories",
  },
  {
    kind: "gradient" as const,
    heading: "hero.auctions" as TranslationKey,
    bg: {
      angle: 120,
      stops: [
        { offset: 0, color: "#172554" },
        { offset: 0.55, color: "#1e3a8a" },
        { offset: 1, color: "#1d4ed8" },
      ],
    },
    href: "/categories",
  },
];

// fallback only — shown until the first admin banner exists for the slot
const REAL_SLIDE_COUNT = DEFAULT_SLIDES.length;
// web loops slides + a clone of slide 0 for the silent wrap-around
const DEFAULT_LOOPED = [...DEFAULT_SLIDES, DEFAULT_SLIDES[0]];

const goTo = (href: string) => {
  if (href === "/seller") {
    router.push("/sell");
  } else {
    router.push("/(tabs)/catalog");
  }
};

const SlideContent = ({ slide }: { slide: (typeof DEFAULT_LOOPED)[number] }) => {
  const t = useT();
  if (slide.kind === "image") {
    return (
      <Pressable
        style={styles.slideInner}
        onPress={() => goTo(slide.href)}
        accessibilityLabel={`Advertisement: ${t(slide.heading)}`}
      >
        <Image
          source={bannerMobile}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
        />
        <View style={styles.adBadge} pointerEvents="none">
          <Text style={styles.adText}>{t("hero.ad")}</Text>
        </View>
      </Pressable>
    );
  }
  return (
    <Pressable
      style={styles.slideInner}
      onPress={() => goTo(slide.href)}
      accessibilityLabel={t(slide.heading)}
    >
      <CssGradient angle={slide.bg.angle} stops={slide.bg.stops} />
      <View style={styles.headingWrap} pointerEvents="none">
        <Text style={styles.heading}>{t(slide.heading)}</Text>
      </View>
    </Pressable>
  );
};


/** Pure-image admin slide — the artwork itself carries whatever copy the
    designer put in it; the tap target comes from the banner's link. */
const AdminSlide = ({ banner }: { banner: Banner }) => {
  const t = useT();
  return (
    <Pressable
      style={styles.slideInner}
      onPress={() => openBannerLink(banner)}
      accessibilityLabel="Advertisement"
    >
      <Image
        source={{ uri: mediaAsset(banner.image, "card") }}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        transition={150}
      />
      <View style={styles.adBadge} pointerEvents="none">
        <Text style={styles.adText}>{t("hero.ad")}</Text>
      </View>
    </Pressable>
  );
};

export const HeroCarousel = () => {
  const { width } = useWindowDimensions();
  const slideWidth = width;
  const slideHeight = ((width - 12) * 400) / 750;
  const [index, setIndex] = useState(0);
  const [dragging, setDragging] = useState(false);
  const listRef = useRef<FlatList<unknown>>(null);

  // admin-managed slides win as soon as one exists; bundled slides are the
  // fallback so the slot never renders empty (fresh install, offline, …)
  const [adminSlides, setAdminSlides] = useState<Banner[]>([]);
  useEffect(() => {
    let alive = true;
    void getBanners().then(feed => {
      if (!alive) return;
      setAdminSlides(slotBanners(feed, "home_hero").filter(b => b.image));
    });
    return () => {
      alive = false;
    };
  }, []);

  const useAdmin = adminSlides.length > 0;
  const looped: unknown[] = useAdmin
    ? [...adminSlides, adminSlides[0]]
    : DEFAULT_LOOPED;
  const realCount = useAdmin ? adminSlides.length : REAL_SLIDE_COUNT;


  const scrollTo = useCallback(
    (i: number, animated = true) => {
      listRef.current?.scrollToIndex({ index: i, animated });
    },
    []
  );

  // auto-advance every 7s, resets on slide change, pauses while dragging
  useEffect(() => {
    if (dragging) return;
    const t = setTimeout(() => {
      scrollTo((index + 1) % looped.length);
    }, 7000);
    return () => clearTimeout(t);
  }, [index, dragging, scrollTo, looped.length]);

  const onMomentumScrollEnd = useCallback(
    (e: { nativeEvent: { contentOffset: { x: number } } }) => {
      const i = Math.round(e.nativeEvent.contentOffset.x / slideWidth);
      setIndex(i);
      if (i === realCount) {
        // silently snap back to slide 0 after reaching the clone
        requestAnimationFrame(() => {
          listRef.current?.scrollToOffset({ offset: 0, animated: false });
          setIndex(0);
        });
      }
    },
    [slideWidth, realCount]
  );

  const renderItem = useCallback(
    ({ item }: { item: unknown }) => (
      <View style={{ width: slideWidth, height: slideHeight }}>
        {useAdmin ? (
          <AdminSlide banner={item as Banner} />
        ) : (
          <SlideContent slide={item as (typeof DEFAULT_LOOPED)[number]} />
        )}
      </View>
    ),
    [slideWidth, slideHeight, useAdmin]
  );

  return (
    <View style={styles.section}>
      <FlatList
        ref={listRef}
        data={looped}
        keyExtractor={(item, i) =>
          useAdmin ? `${(item as Banner).key}-${i}` : `${(item as (typeof DEFAULT_LOOPED)[number]).heading}-${i}`
        }
        renderItem={renderItem}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        getItemLayout={(_, i) => ({
          length: slideWidth,
          offset: slideWidth * i,
          index: i,
        })}
        onMomentumScrollBegin={() => setDragging(true)}
        onMomentumScrollEnd={e => {
          setDragging(false);
          onMomentumScrollEnd(e);
        }}
        onScrollBeginDrag={() => setDragging(true)}
        onScrollEndDrag={e => {
          if (!e.nativeEvent.velocity?.x) setDragging(false);
        }}
        initialNumToRender={3}
        windowSize={3}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  section: {
    width: "100%",
  },
  slideInner: {
    flex: 1,
    marginHorizontal: 6,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: "#1d4ed8",
  },
  headingWrap: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    width: "75%",
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  heading: {
    fontSize: 24,
    fontWeight: "800",
    lineHeight: 30,
    color: "#FFFFFF",
  },
  adBadge: {
    position: "absolute",
    bottom: 8,
    right: 10,
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 5,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  adText: {
    fontSize: 10,
    fontWeight: "500",
    lineHeight: 10,
    letterSpacing: 0.2,
    color: "rgba(255,255,255,0.9)",
  },
});
