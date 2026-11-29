import { Image } from "expo-image";
import { router } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { mediaAsset } from "../lib/data";
import { theme } from "../theme";

export const HomeBanner = () => (
  <View style={styles.card}>
    <View style={styles.textCol}>
      <View style={styles.chip}>
        <Text style={styles.chipText}>#COLLECTION</Text>
      </View>
      <Text style={styles.heading}>
        ANKARA VIBES: AFRICAN PRINTS, EVERYDAY STYLE
      </Text>
      <Text style={styles.sub}>
        Discover authentic fabrics, bold prints and local fashion made by
        Cameroonian sellers.
      </Text>
      <Pressable style={styles.btn} onPress={() => router.push("/(tabs)/catalog")}>
        <Text style={styles.btnText}>EXPLORE</Text>
      </Pressable>
    </View>
    <Image
      source={{ uri: mediaAsset("/images/banner-section/Image.jpg", "card") }}
      style={styles.image}
      contentFit="cover"
      transition={200}
    />
  </View>
);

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
