import { router } from "expo-router";
import { useT } from "../lib/i18n";
import type { TranslationKey } from "../lib/i18n/en";
import { Image } from "expo-image";
import React from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

// tile handle -> backend product-category handle (only categories that exist)
const CATEGORY_ROUTE: Record<string, string> = {
  boots: "boots",
  sport: "sport",
  accessories: "accessories",
  beauty: "beauty-hair",
  sneakers: "sneakers",
  sandals: "sandals",
};

const CATEGORIES: {
  name: TranslationKey;
  handle: string;
  image: any;
  route?: string;
  icon?: boolean;
  bg?: string;
}[] = [
  {
    name: "cat.secondhand" as TranslationKey,
    handle: "secondhand",
    image: require("../../assets/img/secondhand/resale-badge.webp"),
    route: "/catalog/secondhand",
    icon: true,
    bg: "#57F9D1",
  },
  {
    name: "cat.auctions" as TranslationKey,
    handle: "auctions",
    image: require("../../assets/img/auctions.png"),
    route: "/auctions",
    icon: true,
  },
  { name: "cat.sneakers" as TranslationKey, handle: "sneakers", image: require("../../assets/img/categories/sneakers.png") },
  { name: "cat.sportswear" as TranslationKey, handle: "sport", image: require("../../assets/img/categories/sport.png") },
  { name: "cat.accessories" as TranslationKey, handle: "accessories", image: require("../../assets/img/categories/accessories.png") },
  { name: "cat.fashion" as TranslationKey, handle: "shirt", image: require("../../assets/img/categories/shirt.png") },
  { name: "cat.hair_beauty" as TranslationKey, handle: "beauty", image: require("../../assets/img/categories/hair-beauty.png") },
  { name: "cat.sandals" as TranslationKey, handle: "sandals", image: require("../../assets/img/categories/sandals.png") },
  { name: "cat.phones" as TranslationKey, handle: "phones", image: require("../../assets/img/categories/phones.png") },
  { name: "cat.electronics" as TranslationKey, handle: "electronics", image: require("../../assets/img/categories/electronics.png") },
  { name: "cat.home_living" as TranslationKey, handle: "home", image: require("../../assets/img/categories/home-living.png") },
];

export const CategoryTiles = () => {
  const { width } = useWindowDimensions();
  const t = useT();
  // web: flex 0 0 calc((100vw - 72px) / 5)  (72 = 24 padding + 48 gaps)
  const tile = (width - 72) / 5;

  return (
    <View style={styles.section}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
        style={{ height: tile + 34 }}
      >
        {CATEGORIES.map(c => (
          <Pressable
            key={c.handle}
            style={{ width: tile }}
            onPress={() => {
              if (c.route) {
                router.push(c.route as never);
                return;
              }
              const route = CATEGORY_ROUTE[c.handle];
              if (route) {
                router.push(`/category/${route}`);
              } else {
                router.push({
                  pathname: "/(tabs)/catalog",
                  params: { categoryName: t(c.name) },
                });
              }
            }}
          >
            <View
              style={[
                styles.tile,
                { width: tile, height: tile },
                c.bg ? { backgroundColor: c.bg } : null,
              ]}
            >
              <Image
                source={c.image}
                style={
                  c.icon ? styles.iconImage : StyleSheet.absoluteFill
                }
                contentFit={c.icon ? "contain" : "cover"}
              />
            </View>
            <Text style={styles.label} numberOfLines={2}>
              {t(c.name)}
            </Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  // web: -mt-3 inside the parent's 32px section gap => net 20px
  section: { marginTop: 20 },
  row: {
    flexDirection: "row",
    gap: 12,
    paddingHorizontal: 12,
  },
  tile: {
    borderRadius: 18,
    overflow: "hidden",
    backgroundColor: "#FFFFFF",
  },
  iconImage: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  label: {
    marginTop: 6,
    fontSize: 11,
    lineHeight: 14,
    color: "#090909",
    textAlign: "center",
  },
});
