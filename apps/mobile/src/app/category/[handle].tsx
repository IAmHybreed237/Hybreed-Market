import { useT, type TranslationKey } from "../../lib/i18n";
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

const SUB_LABEL: Record<string, TranslationKey> = {
  "Abayas & Modest Wear": "sub.abayas_modest_wear",
  "Agbada & Kaftan": "sub.agbada_kaftan",
  "Audio & Speakers": "sub.audio_speakers",
  "Baby (0-2 Years)": "sub.baby_0_2_years",
  "Baby Care & Feeding": "sub.baby_care_feeding",
  "Backpacks & School Supplies": "sub.backpacks_school_supplies",
  "Bags & Purses": "sub.bags_purses",
  "Barbershop & Men's Grooming": "sub.barbershop_men_s_grooming",
  "Basketball": "sub.basketball",
  "Bathrobes & Nightwear": "sub.bathrobes_nightwear",
  "Bedding & Mattresses": "sub.bedding_mattresses",
  "Belts": "sub.belts",
  "Big & Tall": "sub.big_tall",
  "Bikes & Accessories": "sub.bikes_accessories",
  "Blouses & Shirts": "sub.blouses_shirts",
  "Boots": "sub.boots",
  "Boxing & Martial Arts": "sub.boxing_martial_arts",
  "Boys' Clothing": "sub.boys_clothing",
  "Braiding Hair & Extensions": "sub.braiding_hair_extensions",
  "Bras & Underwear": "sub.bras_underwear",
  "Cables & Accessories": "sub.cables_accessories",
  "Chargers & Cables": "sub.chargers_cables",
  "Church & Occasion Wear": "sub.church_occasion_wear",
  "Cleaning & Household": "sub.cleaning_household",
  "Curtains & Blinds": "sub.curtains_blinds",
  "Dresses": "sub.dresses",
  "Earphones & Headsets": "sub.earphones_headsets",
  "Equipment & Machinery": "sub.equipment_machinery",
  "Fans & Air Conditioners": "sub.fans_air_conditioners",
  "Feature Phones": "sub.feature_phones",
  "Flats & Ballerinas": "sub.flats_ballerinas",
  "Football": "sub.football",
  "Football Boots": "sub.football_boots",
  "Formal & Office": "sub.formal_office",
  "Fragrances": "sub.fragrances",
  "Furniture": "sub.furniture",
  "Generators & Solar": "sub.generators_solar",
  "Gifts for Women": "sub.gifts_for_women",
  "Girls' Clothing": "sub.girls_clothing",
  "Gym Equipment": "sub.gym_equipment",
  "Hair Tools & Dryers": "sub.hair_tools_dryers",
  "Hats & Caps": "sub.hats_caps",
  "Head Wraps & Gele": "sub.head_wraps_gele",
  "Head Wraps & Scarves": "sub.head_wraps_scarves",
  "Heels & Pumps": "sub.heels_pumps",
  "High Tops": "sub.high_tops",
  "Home Appliances": "sub.home_appliances",
  "Home Clothing": "sub.home_clothing",
  "Home Decor": "sub.home_decor",
  "Hoodies & Sweatshirts": "sub.hoodies_sweatshirts",
  "Jackets & Outerwear": "sub.jackets_outerwear",
  "Jeans": "sub.jeans",
  "Jerseys & Fan Wear": "sub.jerseys_fan_wear",
  "Jewelry": "sub.jewelry",
  "Jumpers": "sub.jumpers",
  "Kids'": "sub.kids",
  "Kids' Shoes": "sub.kids_shoes",
  "Kitchen & Dining": "sub.kitchen_dining",
  "Kitchen Appliances": "sub.kitchen_appliances",
  "Laptops & Computers": "sub.laptops_computers",
  "Lifestyle": "sub.lifestyle",
  "Lighting": "sub.lighting",
  "Limited Editions": "sub.limited_editions",
  "Long Sleeve Shirts": "sub.long_sleeve_shirts",
  "Makeup": "sub.makeup",
  "Maternity": "sub.maternity",
  "Men's": "sub.men_s",
  "Men's Fashion": "sub.men_s_fashion",
  "Muslim Wear": "sub.muslim_wear",
  "Nails": "sub.nails",
  "Natural Hair Care": "sub.natural_hair_care",
  "Occasion Wear": "sub.occasion_wear",
  "Office Supplies": "sub.office_supplies",
  "Outdoor & Hiking": "sub.outdoor_hiking",
  "Outerwear": "sub.outerwear",
  "POS & Retail Supplies": "sub.pos_retail_supplies",
  "Packaging": "sub.packaging",
  "Petite": "sub.petite",
  "Phone Accessories": "sub.phone_accessories",
  "Phone Cases & Covers": "sub.phone_cases_covers",
  "Phone Repair Parts": "sub.phone_repair_parts",
  "Plus Size": "sub.plus_size",
  "Power Banks": "sub.power_banks",
  "Refurbished Phones": "sub.refurbished_phones",
  "Relaxers & Treatments": "sub.relaxers_treatments",
  "Religious Wear": "sub.religious_wear",
  "Running": "sub.running",
  "Running & Fitness": "sub.running_fitness",
  "Sandals & Slippers": "sub.sandals_slippers",
  "School Shoes": "sub.school_shoes",
  "School Uniforms": "sub.school_uniforms",
  "Screen Protectors": "sub.screen_protectors",
  "Shea Butter & Natural Products": "sub.shea_butter_natural_products",
  "Shirts": "sub.shirts",
  "Shoe Care & Accessories": "sub.shoe_care_accessories",
  "Shorts": "sub.shorts",
  "Skate": "sub.skate",
  "Skincare": "sub.skincare",
  "Skirts": "sub.skirts",
  "Smartphones": "sub.smartphones",
  "Sneakers": "sub.sneakers",
  "Sports Shoes": "sub.sports_shoes",
  "Sportswear": "sub.sportswear",
  "Storage & Organization": "sub.storage_organization",
  "Streetwear": "sub.streetwear",
  "Suits & Blazers": "sub.suits_blazers",
  "Sunglasses": "sub.sunglasses",
  "Swimwear": "sub.swimwear",
  "T-Shirts & Polos": "sub.t_shirts_polos",
  "TVs": "sub.tvs",
  "Tablets": "sub.tablets",
  "Tall": "sub.tall",
  "Team Sports Gear": "sub.team_sports_gear",
  "Toys & Games": "sub.toys_games",
  "Traditional & Ankara": "sub.traditional_ankara",
  "Traditional Sandals": "sub.traditional_sandals",
  "Traditional Wear": "sub.traditional_wear",
  "Trousers": "sub.trousers",
  "Trousers & Chinos": "sub.trousers_chinos",
  "Tunics": "sub.tunics",
  "Turtlenecks & Cardigans": "sub.turtlenecks_cardigans",
  "Underwear & Socks": "sub.underwear_socks",
  "Uniforms": "sub.uniforms",
  "Vintage & Thrift": "sub.vintage_thrift",
  "Wallets & Card Holders": "sub.wallets_card_holders",
  "Watches": "sub.watches",
  "Weaves & Closures": "sub.weaves_closures",
  "Wedding": "sub.wedding",
  "Wedding & Ceremonial": "sub.wedding_ceremonial",
  "Wholesale & Bulk": "sub.wholesale_bulk",
  "Wigs": "sub.wigs",
  "Women's": "sub.women_s",
  "Women's Fashion": "sub.women_s_fashion",
  "Work & Safety Clothing": "sub.work_safety_clothing",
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
const TITLES: Record<string, TranslationKey> = {
  men: "cat.men",
  kids: "cat.kids",
  phones: "cat.phones",
  electronics: "cat.electronics",
  "home-living": "cat.home_living",
  fashion: "cat.fashion",
  business: "cat.business",
};

export default function CategoryScreen() {
  const t = useT();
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
    (TITLES[key] ? t(TITLES[key]) : undefined) ??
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
          <Text style={styles.emptyTitle}>{t("catpage.not_found")}</Text>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.emptyLink}>{t("catpage.go_back")}</Text>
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
                  <Text style={styles.subRowText}>{t(SUB_LABEL[name])}</Text>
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
