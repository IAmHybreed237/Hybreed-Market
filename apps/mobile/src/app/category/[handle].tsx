import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Polyline } from "react-native-svg";
import { SkeletonBox } from "../../components/Skeleton";
import { StackTabBar } from "../../components/WebTabBar";
import { listCategories, type Category } from "../../lib/data";

const BackIcon = () => (
  <Svg width={28} height={28} viewBox="0 0 24 24" stroke="#1F1F23">
    <Polyline
      points="15 18 9 12 15 6"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const RowChevron = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24" stroke="#8A8A96">
    <Polyline
      points="9 18 15 12 9 6"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

// Curated subcategories per category handle — tuned to the Cameroonian market.
const SUBCATS: Record<string, string[]> = {
  women: [
    "Blouses & Shirts",
    "Dresses",
    "Trousers",
    "Outerwear",
    "Jumpers",
    "Turtlenecks & Cardigans",
    "Jeans",
    "Long Sleeve Shirts",
    "Hoodies & Sweatshirts",
    "Tunics",
    "Bathrobes & Nightwear",
    "Skirts",
    "Bras & Underwear",
    "Traditional & Ankara",
    "Abayas & Modest Wear",
    "Church & Occasion Wear",
    "Wedding",
    "Plus Size",
    "Tall",
    "Petite",
    "Religious Wear",
    "Uniforms",
    "Work & Safety Clothing",
    "Maternity",
    "Home Clothing",
    "Head Wraps & Gele",
    "Gifts for Women",
  ],
  men: [
    "T-Shirts & Polos",
    "Shirts",
    "Trousers & Chinos",
    "Jeans",
    "Shorts",
    "Suits & Blazers",
    "Traditional Wear",
    "Agbada & Kaftan",
    "Hoodies & Sweatshirts",
    "Jackets & Outerwear",
    "Underwear & Socks",
    "Sportswear",
    "Muslim Wear",
    "Wedding & Ceremonial",
    "Work & Safety Clothing",
    "Uniforms",
    "Big & Tall",
  ],
  shoes: [
    "Sneakers",
    "Heels & Pumps",
    "Flats & Ballerinas",
    "Sandals & Slippers",
    "Boots",
    "School Shoes",
    "Formal & Office",
    "Sports Shoes",
    "Kids' Shoes",
    "Traditional Sandals",
    "Shoe Care & Accessories",
  ],
  sneakers: [
    "Running",
    "Basketball",
    "Lifestyle",
    "High Tops",
    "Skate",
    "Football Boots",
    "Men's",
    "Women's",
    "Kids'",
    "Limited Editions",
  ],
  sport: [
    "Football",
    "Basketball",
    "Running & Fitness",
    "Gym Equipment",
    "Boxing & Martial Arts",
    "Outdoor & Hiking",
    "Team Sports Gear",
    "Jerseys & Fan Wear",
    "Swimwear",
    "Bikes & Accessories",
  ],
  "beauty-hair": [
    "Wigs",
    "Braiding Hair & Extensions",
    "Weaves & Closures",
    "Natural Hair Care",
    "Relaxers & Treatments",
    "Hair Tools & Dryers",
    "Skincare",
    "Makeup",
    "Fragrances",
    "Nails",
    "Barbershop & Men's Grooming",
    "Shea Butter & Natural Products",
  ],
  accessories: [
    "Bags & Purses",
    "Jewelry",
    "Watches",
    "Sunglasses",
    "Belts",
    "Hats & Caps",
    "Head Wraps & Scarves",
    "Phone Accessories",
    "Wallets & Card Holders",
  ],
  kids: [
    "Baby (0-2 Years)",
    "Girls' Clothing",
    "Boys' Clothing",
    "School Uniforms",
    "School Shoes",
    "Kids' Shoes",
    "Toys & Games",
    "Baby Care & Feeding",
    "Backpacks & School Supplies",
  ],
  phones: [
    "Smartphones",
    "Feature Phones",
    "Refurbished Phones",
    "Phone Cases & Covers",
    "Chargers & Cables",
    "Earphones & Headsets",
    "Power Banks",
    "Screen Protectors",
    "Phone Repair Parts",
  ],
  electronics: [
    "TVs",
    "Audio & Speakers",
    "Laptops & Computers",
    "Tablets",
    "Home Appliances",
    "Generators & Solar",
    "Fans & Air Conditioners",
    "Kitchen Appliances",
    "Cables & Accessories",
  ],
  "home-living": [
    "Furniture",
    "Bedding & Mattresses",
    "Kitchen & Dining",
    "Home Decor",
    "Curtains & Blinds",
    "Storage & Organization",
    "Lighting",
    "Cleaning & Household",
  ],
  fashion: [
    "Women's Fashion",
    "Men's Fashion",
    "Traditional Wear",
    "Occasion Wear",
    "Streetwear",
    "Vintage & Thrift",
  ],
  business: [
    "Office Supplies",
    "Wholesale & Bulk",
    "Equipment & Machinery",
    "Packaging",
    "POS & Retail Supplies",
  ],
};

// Per-category header tint — soft pastels that keep dark text readable.
export const HEADER_COLORS: Record<string, string> = {
  women: "#FADCE8",
  men: "#D6E2F0",
  kids: "#FFE9C7",
  shoes: "#F1E6DC",
  sneakers: "#FFE0D2",
  sport: "#DDF0E2",
  "beauty-hair": "#F4E1F3",
  accessories: "#F3EAD9",
  phones: "#E2E8F0",
  electronics: "#E0E7EF",
  "home-living": "#F0EAD9",
  fashion: "#EEE0F4",
  business: "#E8ECF0",
};
export const HEADER_DEFAULT = "#DBEAFE";

// Display titles for handles that have no backend category.
const TITLES: Record<string, string> = {
  men: "Men",
  kids: "Kids",
  phones: "Phones",
  electronics: "Electronics",
  "home-living": "Home & Living",
  fashion: "Fashion",
  business: "For Business",
};

export default function CategoryScreen() {
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const insets = useSafeAreaInsets();

  const [category, setCategory] = useState<Category | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    listCategories().then(cats => {
      if (!alive) return;
      setCategory(cats.find(c => c.handle === handle) ?? null);
      setLoading(false);
    });
    return () => {
      alive = false;
    };
  }, [handle]);

  const key = category?.handle ?? handle ?? "";
  const subcats = SUBCATS[key] ?? [];
  const headerBg = HEADER_COLORS[key] ?? HEADER_DEFAULT;
  const title =
    category?.name ??
    TITLES[key] ??
    key.replace(/-/g, " ").replace(/\b\w/g, c => c.toUpperCase());
  // a handle is "found" if it maps to a backend category or has curated subcats
  const notFound = !loading && !category && subcats.length === 0;

  return (
    <View style={styles.safe}>
      <View
        style={[
          styles.header,
          { paddingTop: insets.top + 4, backgroundColor: headerBg },
        ]}
      >
        <Pressable
          style={styles.backBtn}
          onPress={() => router.back()}
          hitSlop={8}
        >
          <BackIcon />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      {loading ? (
        <View style={styles.content}>
          <SkeletonBox style={{ height: 52, borderRadius: 12, marginTop: 16 }} />
          <SkeletonBox style={{ height: 52, borderRadius: 12, marginTop: 10 }} />
          <SkeletonBox style={{ height: 52, borderRadius: 12, marginTop: 10 }} />
        </View>
      ) : notFound ? (
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>Category not found</Text>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.emptyLink}>Go back</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {subcats.length > 0 && (
            <View style={styles.subCard}>
              {subcats.map((name, i) => (
                <Pressable
                  key={name}
                  style={[
                    styles.subRow,
                    i < subcats.length - 1 && styles.subRowBorder,
                  ]}
                  onPress={() =>
                    router.push({ pathname: "/search", params: { q: name } })
                  }
                >
                  <View style={styles.subThumb} />
                  <Text style={styles.subRowText}>{name}</Text>
                  <RowChevron />
                </Pressable>
              ))}
            </View>
          )}
        </ScrollView>
      )}

      <StackTabBar active="catalog" />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#fff" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  backBtn: {
    width: 44,
    height: 44,
    marginLeft: -10,
    justifyContent: "center",
    alignItems: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "600",
    color: "#1F1F23",
  },
  headerSpacer: { width: 44 },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 16, paddingVertical: 16, paddingBottom: 40 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 60,
  },
  emptyTitle: { fontSize: 18, fontWeight: "600", color: "#1F1F23" },
  emptyLink: { fontSize: 15, fontWeight: "600", color: "#2563EB" },
  subCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    overflow: "hidden",
    marginHorizontal: -16,
  },
  subThumb: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#F6F6F9",
  },
  subRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  subRowBorder: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#EEEEEE",
  },
  subRowText: { flex: 1, fontSize: 17, color: "#1F1F23" },
});
