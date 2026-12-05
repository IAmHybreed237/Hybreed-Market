import { Image } from "expo-image";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useT } from "../lib/i18n";

import { CssGradient } from "./CssGradient";
import {
  cancelAnimation,
  createAnimatedComponent,
  Easing,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { theme } from "../theme";

// same workaround as the product page: reanimated 4.x + RN 0.88 types
// drop children from Animated.View's props without the cast
const AnimatedView = createAnimatedComponent(View as any);

const AD_IMAGES = [
  require("../../assets/img/secondhand/ad-1.webp"),
  require("../../assets/img/secondhand/ad-2.webp"),
  require("../../assets/img/secondhand/ad-3.webp"),
  require("../../assets/img/secondhand/ad-4.webp"),
  require("../../assets/img/secondhand/ad-5.webp"),
];

/**
 * The "Sell Second Hand" promo card — one visual identity across surfaces.
 *
 * mode="seller" recruits listings (copy: "sell yours"); mode="buyer" routes
 * shoppers to existing secondhand stock ("cheaper used"). Parents resolve
 * copy + destination from their context. The artwork is always the cycling
 * ad images — the animation is the attention hook, a static product photo
 * would read as just another listing.
 */
type PromoMessage = {
  title: string;
  subtitle?: string;
  cta?: string;
  onPress: () => void;
};

export const SellPromoCard = ({
  width,
  layout = "grid",
  title,
  subtitle,
  cta,
  onPress,
  altMessage,
}: {
  width: number;
  /** "grid" sits in a product-grid slot; "banner" is a full-width strip */
  layout?: "grid" | "banner";
  title: string;
  subtitle?: string;
  cta?: string;
  onPress: () => void;
  /** banner only: a second message that rotates in — the tap target
      follows whichever message is visible */
  altMessage?: PromoMessage;
}) => {
  const t = useT();
  const ctaLabel = cta ?? t("promo.sell_cta");
  // advert image cycle: grow up from the background → bounce/retract
  // settle → hold → shrink back down → next image
  const [adIdx, setAdIdx] = useState(0);
  const adScale = useSharedValue(0);
  const nextImage = () => setAdIdx(i => (i + 1) % AD_IMAGES.length);
  useEffect(() => {
    const cycle = () => {
      adScale.value = 0;
      adScale.value = withSequence(
        // quick zoom-in; back-easing overshoots past 0.9 then retracts to
        // settle — same bounce as the spring but a fixed 550ms, so the image
        // doesn't sit while a soft spring finishes settling.
        // resting scale is 0.9 so the overshoot (~0.97) stays inside the frame
        withTiming(0.9, {
          duration: 900,
          easing: Easing.out(Easing.back(1.6)),
        }),
        // hold, then shrink back down into the background
        withDelay(
          400,
          withTiming(
            0,
            { duration: 450, easing: Easing.in(Easing.quad) },
            finished => {
              // swap the source on JS; the effect on adIdx restarts the
              // cycle only after the new image has mounted — no mid-grow flash
              if (finished) runOnJS(nextImage)();
            },
          ),
        ),
      );
    };
    cycle();
    return () => cancelAnimation(adScale);
  }, [adIdx, adScale]);

  // banner text rotation — same pattern as the wallet discount card: a
  // setInterval tick, then the outgoing and incoming messages each mount
  // and animate once (old sinks out, new rises in), clipped by a
  // fixed-height box. Two overlapping instances = no mid-swap snap.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!altMessage) return;
    const t = setInterval(() => setTick(v => v + 1), 4500);
    return () => clearInterval(t);
  }, [altMessage]);

  const adAnimStyle = useAnimatedStyle(() => ({
    transform: [{ scale: adScale.value }],
    // fade in as it grows so it reads as rising out of the background
    opacity: interpolate(adScale.value, [0, 0.25], [0, 1], "clamp"),
  }));

  const image = (
    <AnimatedView style={[StyleSheet.absoluteFill, adAnimStyle]}>
      <Image
        source={AD_IMAGES[adIdx]}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        recyclingKey={String(adIdx)}
      />
    </AnimatedView>
  );

  if (layout === "banner") {
    const msgs: PromoMessage[] = altMessage
      ? [{ title, subtitle, cta: ctaLabel, onPress }, altMessage]
      : [{ title, subtitle, cta: ctaLabel, onPress }];
    return (
      <Pressable
        style={[styles.bannerCard, { width }]}
        onPress={() => msgs[tick % msgs.length].onPress()}
      >
        {/* turquoise bloom anchored to the image corner (bottom-right),
            fading out toward the rest of the card */}
        <View style={styles.bannerGradCorner}>
          <CssGradient
            angle={135}
            stops={[
              { offset: 0, color: "rgba(87,249,209,0)" },
              { offset: 0.5, color: "rgba(87,249,209,0)" },
              { offset: 1, color: "rgba(87,249,209,0.95)" },
            ]}
          />
        </View>
        <View style={styles.bannerTextClip}>
          {tick === 0 || !altMessage ? (
            <RotMsg msg={msgs[0]} mode="none" />
          ) : (
            <>
              <RotMsg
                key={`out-${tick}`}
                msg={msgs[(tick - 1) % msgs.length]}
                mode="out"
              />
              <RotMsg
                key={`in-${tick}`}
                msg={msgs[tick % msgs.length]}
                mode="in"
              />
            </>
          )}
        </View>
        <View style={styles.bannerImageWrap}>{image}</View>
      </Pressable>
    );
  }

  return (
    <Pressable style={[styles.adCard, { width }]} onPress={onPress}>
      <View style={[styles.adImageWrap, { height: width - 20 }]}>{image}</View>
      <Text style={styles.adTitle} numberOfLines={2}>
        {title}
      </Text>
      {subtitle ? (
        <Text style={styles.adSub} numberOfLines={2}>
          {subtitle}
        </Text>
      ) : null}
      <View style={styles.adBtn}>
        <Text style={styles.adBtnText}>{ctaLabel}</Text>
      </View>
    </Pressable>
  );
};

// the rotating banner message — same mechanics as the wallet's
// DiscountMsg: mounts in a pose ("in" starts below, faded) and animates
// once to its rest ("in" → settled) or exit ("out" → scrolls up out, fades)
const TEXT_BOX_H = 84;
const RotMsg = ({
  msg,
  mode,
}: {
  msg: PromoMessage;
  mode: "in" | "out" | "none";
}) => {
  const t = useT();
  const ty = useSharedValue(mode === "in" ? TEXT_BOX_H : 0);
  const op = useSharedValue(mode === "in" ? 0 : 1);
  useEffect(() => {
    if (mode === "none") return;
    // wallet uses .5s ease-in-out — same feel
    const cfg = { duration: 500, easing: Easing.bezier(0.42, 0, 0.58, 1) };
    ty.value = withTiming(mode === "in" ? 0 : -TEXT_BOX_H, cfg);
    op.value = withTiming(mode === "in" ? 1 : 0, cfg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: ty.value }],
    opacity: op.value,
  }));
  return (
    <AnimatedView style={[styles.bannerText, anim]} pointerEvents="none">
      <Text style={styles.bannerTitle} numberOfLines={2}>
        {msg.title}
      </Text>
      {msg.subtitle ? (
        <Text style={styles.bannerSub} numberOfLines={2}>
          {msg.subtitle}
        </Text>
      ) : null}
      <View style={styles.bannerBtn}>
        <Text style={styles.bannerBtnText}>{msg.cta ?? t("promo.sell_cta")}</Text>
      </View>
    </AnimatedView>
  );
};

const styles = StyleSheet.create({
  adCard: {
    backgroundColor: theme.colors.primary,
    borderRadius: 14,
    padding: 10,
  },
  adImageWrap: {
    borderRadius: 10,
    overflow: "hidden",
    marginTop: 14,
  },
  adTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: theme.colors.surface,
    marginTop: 24,
    textAlign: "center",
  },
  adSub: {
    fontSize: 13,
    color: "rgba(255,255,255,0.8)",
    marginTop: 2,
    textAlign: "center",
  },
  adBtn: {
    marginTop: "auto",
    height: 38,
    borderRadius: 10,
    backgroundColor: "#57F9D1",
    alignItems: "center",
    justifyContent: "center",
  },
  adBtnText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F1F23",
  },

  // full-width strip used on pages without a product grid (e.g. PDP)
  bannerCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    overflow: "hidden",
  },
  bannerGradCorner: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    width: "62%",
  },
  bannerImageWrap: {
    width: 76,
    height: 76,
    borderRadius: 10,
    overflow: "hidden",
  },
  bannerTextClip: {
    flex: 1,
    height: 84,
    overflow: "hidden",
    justifyContent: "center",
  },
  bannerText: {
    position: "absolute",
    left: 0,
    right: 0,
    height: 84,
    justifyContent: "center",
  },
  bannerTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#1F1F23",
  },
  bannerSub: {
    fontSize: 12,
    color: "#8A8A96",
    marginTop: 2,
  },
  bannerBtn: {
    marginTop: 8,
    alignSelf: "flex-start",
    height: 32,
    paddingHorizontal: 20,
    borderRadius: 9,
    backgroundColor: "#57F9D1",
    alignItems: "center",
    justifyContent: "center",
  },
  bannerBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1F1F23",
  },
});
