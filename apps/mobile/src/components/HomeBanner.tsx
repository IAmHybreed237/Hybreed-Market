import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { mediaAsset } from "../lib/data";
import { useT } from "../lib/i18n";
import { theme } from "../theme";
import { getBanners, openBannerLink, slotBanners, type Banner } from "../lib/banners";

export const HomeBanner = () => {
  const t = useT();
  // the first live admin banner wins; everything falls back to the built-in
  // copy/artwork so the card never renders empty
  const [banner, setBanner] = useState<Banner | null>(null);
  useEffect(() => {
    let alive = true;
    void getBanners().then(feed => {
      if (!alive) return;
      setBanner(slotBanners(feed, "home_mid")[0] ?? null);
    });
    return () => {
      alive = false;
    };
  }, []);

  const chip = banner?.text_chip || t("banner.chip");
  const heading = banner?.text_heading || t("banner.heading");
  const sub = banner?.text_sub || t("banner.sub");
  const cta = banner?.text_cta || t("banner.explore");
  const image = banner?.image
    ? mediaAsset(banner.image, "card")
    : mediaAsset("/images/banner-section/Image.jpg", "card");
  const onPress = () => {
    if (banner) openBannerLink(banner);
    else router.push("/(tabs)/catalog");
  };

  return (
  <View style={styles.card}>
    <View style={styles.textCol}>
      <View style={styles.chip}>
        <Text style={styles.chipText}>{chip}</Text>
      </View>
      <Text style={styles.heading}>
        {heading}
      </Text>
      <Text style={styles.sub}>
        {sub}
      </Text>
      <Pressable style={styles.btn} onPress={onPress}>
        <Text style={styles.btnText}>{cta}</Text>
      </Pressable>
    </View>
    <Image
      source={{ uri: image }}
      style={styles.image}
      contentFit="cover"
      transition={200}
    />
  </View>
  );
};

const styles = StyleSheet.create({
  card: {
    marginHorizontal: 12,
    borderRadius: 16,
    overflow: "hidden",
    backgroundColor: theme.colors.backgroundSecondary,
  },
  textCol: { padding: 20, gap: 10 },
  chip: {
    alignSelf: "flex-start",
    borderWidth: 1,
    borderColor: "rgba(37,99,235,0.3)",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 4,
  },
  chipText: { color: theme.colors.primary, fontSize: 12, fontWeight: "700" },
  heading: {
    fontSize: 22,
    fontWeight: "800",
    color: theme.colors.text,
    lineHeight: 27,
    letterSpacing: 0.3,
  },
  sub: { fontSize: 14, color: theme.colors.textSecondary, lineHeight: 20 },
  btn: {
    alignSelf: "flex-start",
    backgroundColor: theme.colors.primary,
    borderRadius: 12,
    paddingHorizontal: 22,
    paddingVertical: 12,
    marginTop: 8,
  },
  btnText: { color: "#fff", fontSize: 14, fontWeight: "800", letterSpacing: 0.5 },
  image: { width: "100%", aspectRatio: 4 / 3, backgroundColor: theme.colors.neutral[100] },
});
