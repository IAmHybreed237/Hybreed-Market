import { useRouter } from "expo-router";
import React from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { CssGradient } from "../../../components/CssGradient";
import { startImageSearch } from "../../../lib/imageSearch";
import HeroFinds from "../../../../assets/img/catalog/hero-finds.svg";
import MascotGift from "../../../../assets/img/catalog/mascot-gift.svg";
import BottlePouch from "../../../../assets/img/catalog/bottle-pouch.svg";
import Parcel from "../../../../assets/img/catalog/parcel.svg";
import Sweater from "../../../../assets/img/catalog/sweater.svg";
import Coat from "../../../../assets/img/catalog/coat.svg";
import MiniBlocks from "../../../../assets/img/catalog/mini-blocks.svg";
import MiniBackpack from "../../../../assets/img/catalog/mini-backpack.svg";
import MiniRoller from "../../../../assets/img/catalog/mini-roller.svg";

const stroke = {
  fill: "none",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const MapPinIcon = () => (
  <Svg width={15} height={15} viewBox="0 0 24 24" stroke="#1F1F23" {...stroke}>
    <Path
      d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"
      strokeWidth={1.8}
    />
    <Circle cx={12} cy={10} r={3} strokeWidth={1.8} />
  </Svg>
);

const ArrowDownIcon = () => (
  <Svg width={12} height={12} viewBox="0 0 24 24">
    <Path
      fill="#1F1F23"
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 4.25C12.4142 4.25 12.75 4.58579 12.75 5V17.1893L18.4697 11.4697C18.7626 11.1768 19.2374 11.1768 19.5303 11.4697C19.8232 11.7626 19.8232 12.2374 19.5303 12.5303L12.5303 19.5303C12.2374 19.8232 11.7626 19.8232 11.4697 19.5303L4.46967 12.5303C4.17678 12.2374 4.17678 11.7626 4.46967 11.4697C4.76256 11.1768 5.23744 11.1768 5.53033 11.4697L11.25 17.1893V5C11.25 4.58579 11.5858 4.25 12 4.25Z"
    />
  </Svg>
);

const BellGlyph = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" stroke="#2563EB" {...stroke}>
    <Path
      d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"
      strokeWidth={1.8}
    />
    <Path
      d="M13.7 21a2 2 0 0 1-3.4 0"
      strokeWidth={1.8}
    />
  </Svg>
);

type FeatureTile = {
  id: string;
  label: string;
  subtitle?: string;
  img: "second-hand.png" | "mascot-gift" | "deals.png" | "my-hybreed.png";
  art: { width: `${number}%`; right?: `${number}%`; bottom?: `${number}%` };
  aspect: number;
  icon?: {
    bg: string;
    border?: string;
    text?: string;
    glyph?: "swap" | "cross";
    img?: any;
  };
};

const FEATURE_IMGS: Record<string, number> = {
  "second-hand.png": require("../../../../assets/img/catalog/second-hand.png"),
  "deals.png": require("../../../../assets/img/catalog/deals.png"),
  "my-hybreed.png": require("../../../../assets/img/catalog/my-hybreed.png"),
};

const FEATURES: FeatureTile[] = [
  {
    id: "secondhand",
    label: "secondhand",
    subtitle: "A second life for your things",
    img: "second-hand.png",
    art: { width: "65%", right: "-24%", bottom: "-8%" },
    aspect: 1,
    icon: {
      bg: "#57F9D1",
      img: require("../../../../assets/img/secondhand/resale-badge.webp"),
    },
  },
  {
    id: "sell",
    label: "sell on\nhybreed",
    img: "mascot-gift",
    art: { width: "66%", right: "-4%", bottom: "-22%" },
    aspect: 1,
  },
  {
    id: "deals",
    label: "deals",
    subtitle: "New offers every day",
    img: "deals.png",
    art: { width: "52%", right: "0%", bottom: "0%" },
    aspect: 440 / 352,
  },
  {
    id: "myhybreed",
    label: "my Hybreed",
    subtitle: "Benefits every day",
    img: "my-hybreed.png",
    art: { width: "50%", right: "0%", bottom: "0%" },
    aspect: 1,
  },
];

type PartnerTile = {
  id: string;
  label: string;
  sub?: string;
  img: string;
  art: { width: `${number}%`; right?: `${number}%`; bottom?: `${number}%` };
  aspect: number;
  icon?: {
    bg: string;
    border?: string;
    text?: string;
    glyph?: "swap" | "cross";
    img?: any;
  };
};

const PARTNER_IMGS: Record<string, number> = {
  "beauty.png": require("../../../../assets/img/catalog/beauty.png"),
  "hyve.webp": require("../../../../assets/img/catalog/hyve.webp"),
};

const PARTNERS: PartnerTile[] = [
  {
    id: "beauty",
    label: "Beauty",
    img: "beauty.png",
    art: { width: "46%", right: "0%", bottom: "0%" },
    aspect: 1,
    icon: { bg: "#0F172A", border: "#F97316", text: "HB" },
  },
  {
    id: "hyve",
    label: "Hyve",
    sub: "Coming soon",
    img: "hyve.webp",
    art: { width: "58%", right: "1%", bottom: "-1%" },
    aspect: 593 / 238,
  },
];

const CAT_IMGS: Record<string, number> = {
  "women.png": require("../../../../assets/img/catalog/women.png"),
  "shoes.png": require("../../../../assets/img/catalog/shoes.png"),
  "kids.png": require("../../../../assets/img/catalog/kids.png"),
  "phones.png": require("../../../../assets/img/catalog/phones.png"),
  "electronics.png": require("../../../../assets/img/catalog/electronics.png"),
  "business.png": require("../../../../assets/img/catalog/business.png"),
  "sneakers.png": require("../../../../assets/img/catalog/sneakers.png"),
  "men.png": require("../../../../assets/img/catalog/men.png"),
  "sports.png": require("../../../../assets/img/catalog/sports.png"),
  "home-living.png": require("../../../../assets/img/catalog/home-living.png"),
  "services.png": require("../../../../assets/img/catalog/services.png"),
  "protection.png": require("../../../../assets/img/catalog/protection.png"),
  "gift.png": require("../../../../assets/img/catalog/gift.png"),
  "hair-beauty.png": require("../../../../assets/img/catalog/hair-beauty.png"),
  "accessories.png": require("../../../../assets/img/catalog/accessories.png"),
  "wishlist.png": require("../../../../assets/img/catalog/wishlist.png"),
  "job.png": require("../../../../assets/img/catalog/job.png"),
};

const CAT_SVGS: Record<string, React.ComponentType<{ width?: number | string; height?: number | string }>> = {
  "bottle-pouch": BottlePouch,
  parcel: Parcel,
  sweater: Sweater,
  coat: Coat,
};

const REMAINING_CATEGORIES = 20;

type CatItem = {
  id: string;
  label: string;
  img?: string;
  aspect?: number;
};

// tile id -> backend product-category handle (only categories that exist)
const CATEGORY_ROUTE: Record<string, string> = {
  women: "women",
  men: "men",
  kids: "kids",
  shoes: "shoes",
  sneakers: "sneakers",
  sport: "sport",
  hairbeauty: "beauty-hair",
  accessories: "accessories",
  phones: "phones",
  electronics: "electronics",
  home: "home-living",
  fashion: "fashion",
  business: "business",
};

const CATEGORIES: CatItem[] = [
  { id: "catalog", label: "Catalog" },
  { id: "women", label: "Women", img: "women.png", aspect: 1 },
  { id: "shoes", label: "Shoes", img: "shoes.png", aspect: 1 },
  { id: "kids", label: "Kids", img: "kids.png", aspect: 1 },
  { id: "phones", label: "Phones", img: "phones.png", aspect: 354 / 371 },
  { id: "electronics", label: "Electronics", img: "electronics.png", aspect: 446 / 358 },
  { id: "business", label: "For Business", img: "business.png", aspect: 430 / 378 },
  { id: "express", label: "Brands", img: "bottle-pouch", aspect: 1 },
  { id: "sneakers", label: "Sneakers", img: "sneakers.png", aspect: 417 / 302 },
  { id: "track", label: "Track", img: "parcel", aspect: 1 },
  { id: "men", label: "Men", img: "men.png", aspect: 1 },
  { id: "sport", label: "Sport", img: "sports.png", aspect: 1 },
  { id: "brands", label: "Brands", img: "sweater", aspect: 1 },
  { id: "home", label: "Home & living", img: "home-living.png", aspect: 452 / 378 },
  { id: "services", label: "Services", img: "services.png", aspect: 1 },
  { id: "protection", label: "Protection", img: "protection.png", aspect: 1 },
  { id: "gifts", label: "Gifts", img: "gift.png", aspect: 1 },
  { id: "hairbeauty", label: "Hair & beauty", img: "hair-beauty.png", aspect: 419 / 369 },
  { id: "accessories", label: "Accessories", img: "accessories.png", aspect: 452 / 387 },
  { id: "wishlists", label: "Wishlists", img: "wishlist.png", aspect: 372 / 373 },
  { id: "fashion", label: "Fashion", img: "coat", aspect: 1 },
  { id: "jobs", label: "Jobs", img: "job.png", aspect: 1 },
];

const CatArt = ({ img, size = 59 }: { img: string; size?: number }) => {
  if (img.endsWith(".png")) {
    const cat = CATEGORIES.find((c) => c.img === img);
    return (
      <Image
        source={CAT_IMGS[img]}
        style={{ height: size, aspectRatio: cat?.aspect ?? 1 }}
        resizeMode="contain"
      />
    );
  }
  const SvgComp = CAT_SVGS[img];
  return SvgComp ? <SvgComp width={size} height={size} /> : null;
};

const CatalogMiniGrid = () => (
  <View style={styles.miniGrid}>
    {[MiniBlocks, MiniBackpack, MiniRoller].map((Mini, i) => (
      <View key={i} style={styles.miniCell}>
        <Mini width={24} height={24} />
      </View>
    ))}
    <View style={styles.miniCell}>
      <Text style={styles.miniMore}>+{REMAINING_CATEGORIES}</Text>
    </View>
  </View>
);

const SwapGlyph = () => (
  <Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <Path d="M17 2l4 4-4 4" />
    <Path d="M3 11V9a4 4 0 0 1 4-4h14" />
    <Path d="M7 22l-4-4 4-4" />
    <Path d="M21 13v2a4 4 0 0 1-4 4H3" />
  </Svg>
);

const CrossGlyph = () => (
  <Svg width={15} height={15} viewBox="0 0 24 24">
    <Path fill="#fff" d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z" />
  </Svg>
);

const TileIcon = ({
  icon,
}: {
  icon: {
    bg: string;
    border?: string;
    text?: string;
    glyph?: "swap" | "cross";
    img?: any;
  };
}) => (
  <View
    style={[
      styles.tileIcon,
      { backgroundColor: icon.bg },
      icon.border ? { borderWidth: 2, borderColor: icon.border } : null,
      icon.img ? styles.tileIconClip : null,
    ]}
  >
    {icon.img ? (
      <Image source={icon.img} style={styles.tileIconImg} />
    ) : icon.glyph === "swap" ? (
      <SwapGlyph />
    ) : icon.glyph === "cross" ? (
      <CrossGlyph />
    ) : (
      <Text style={styles.tileIconText}>{icon.text}</Text>
    )}
  </View>
);

const SearchGlyph = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24" stroke="#8A8A96" {...stroke}>
    <Circle cx={11} cy={11} r={7} strokeWidth={1.9} />
    <Line x1={21} y1={21} x2={16.5} y2={16.5} strokeWidth={1.9} />
  </Svg>
);

export default function CatalogScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const catItemWidth = (width - 32 - 27) / 4;

  return (
    <SafeAreaView style={styles.safe} edges={["top"]}>
      {/* A. sticky top block */}
      <View style={styles.topBlock}>
        <View style={styles.topRow}>
          <Pressable style={styles.location}>
            <MapPinIcon />
            <Text style={styles.locationText}>Buea</Text>
            <ArrowDownIcon />
          </Pressable>
          <View style={styles.topRight}>
            <View style={styles.plusPill}>
              <Text style={styles.plusText}>Hybreed+</Text>
              <View style={styles.plusGlow}>
                <CssGradient
                  angle={90}
                  stops={[
                    { offset: 0, color: "#60A5FA" },
                    { offset: 1, color: "#2563EB" },
                  ]}
                />
              </View>
            </View>
            <Pressable
              style={styles.bellBtn}
              onPress={() => router.push("/notifications")}
            >
              <BellGlyph />
            </Pressable>
          </View>
        </View>
        <Pressable
          style={styles.searchBar}
          onPress={() => router.push("/search-input")}
        >
          <SearchGlyph />
          <Text style={styles.searchText}>Search</Text>
          <Pressable
            onPress={startImageSearch}
            hitSlop={8}
            accessibilityLabel="Search by image"
          >
            <Image
              source={require("../../../../assets/img/icons/camera-search.png")}
              style={styles.cameraIcon}
            />
          </Pressable>
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* B. hero banner */}
        <Pressable style={styles.heroBanner}>
          <Text style={styles.heroTitle}>
            {"Fresh\nfinds"}
          </Text>
          <View style={styles.heroArt}>
            <HeroFinds width="100%" height="100%" />
          </View>
        </Pressable>

        {/* C. feature tiles */}
        <View style={styles.tileGrid}>
          {FEATURES.map((t) => (
            <Pressable
              key={t.id}
              style={styles.featureTile}
              onPress={
                t.id === "myhybreed"
                  ? () => router.push("/my-hybreed" as never)
                  : t.id === "secondhand"
                    ? () => router.push("/catalog/secondhand" as never)
                    : undefined
              }
            >
              <View style={styles.featureLabelWrap}>
                <Text style={styles.featureLabel}>{t.label}</Text>
                {t.subtitle ? (
                  <Text style={styles.featureSubtitle} numberOfLines={2}>
                    {t.subtitle}
                  </Text>
                ) : null}
              </View>
              {t.icon ? <TileIcon icon={t.icon} /> : null}
              <View style={[styles.featureArt, t.art, { aspectRatio: t.aspect }]}>
                {t.img === "mascot-gift" ? (
                  <MascotGift width="100%" height="100%" />
                ) : (
                  <Image
                    source={FEATURE_IMGS[t.img]}
                    style={styles.featureArtImg}
                    resizeMode="contain"
                  />
                )}
              </View>
            </Pressable>
          ))}
        </View>

        {/* D. partner tiles */}
        <View style={styles.tileGrid}>
          {PARTNERS.map((t) => (
            <Pressable key={t.id} style={styles.partnerTile}>
              <View style={styles.partnerLabelWrap}>
                <Text style={styles.partnerLabel}>{t.label}</Text>
                {t.sub ? (
                  <Text style={styles.partnerSub}>{t.sub}</Text>
                ) : null}
              </View>
              {t.icon ? <TileIcon icon={t.icon} /> : null}
              <View style={[styles.featureArt, t.art, { aspectRatio: t.aspect }]}>
                <Image
                  source={PARTNER_IMGS[t.img]}
                  style={styles.featureArtImg}
                  resizeMode="contain"
                />
              </View>
            </Pressable>
          ))}
        </View>

        {/* E. category grid */}
        <View style={styles.catGrid}>
          {CATEGORIES.map((c) => (
            <View key={c.id} style={[styles.catItem, { width: catItemWidth }]}>
              <Pressable
                style={styles.catTile}
                onPress={() => {
                  if (c.id === "gifts") {
                    router.push("/gift-certificates" as never);
                    return;
                  }
                  const route = CATEGORY_ROUTE[c.id];
                  if (route) router.push(`/category/${route}`);
                }}
              >
                {c.id === "catalog" ? (
                  <CatalogMiniGrid />
                ) : c.img ? (
                  <CatArt img={c.img} />
                ) : null}
              </Pressable>
              <Text style={styles.catLabel} numberOfLines={1}>
                {c.label}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F5F5F7" },
  scroll: { flex: 1, backgroundColor: "#F5F5F7" },
  content: {
    paddingHorizontal: 16,
    paddingBottom: 72,
    gap: 9,
  },
  topBlock: {
    backgroundColor: "#F5F5F7",
    paddingHorizontal: 16,
    paddingBottom: 17,
  },
  topRow: {
    height: 44,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  location: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  locationText: {
    fontSize: 18,
    fontWeight: "500",
    color: "#1F1F23",
  },
  topRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  plusPill: {
    height: 25,
    minWidth: 56,
    paddingHorizontal: 10,
    borderRadius: 13,
    backgroundColor: "#0F172A",
    alignItems: "center",
    justifyContent: "center",
  },
  plusText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  plusGlow: {
    position: "absolute",
    bottom: -4,
    left: 8,
    right: 8,
    height: 6,
    borderRadius: 3,
    overflow: "hidden",
    opacity: 0.8,
  },
  bellBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  bellDot: {
    position: "absolute",
    top: 8,
    right: 10,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#EF4444",
  },
  searchBar: {
    marginTop: 9,
    height: 54,
    borderRadius: 20,
    backgroundColor: "#F0F0F3",
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  searchText: {
    flex: 1,
    fontSize: 18,
    color: "#8A8A96",
  },
  cameraIcon: { height: 26, width: 33.7, resizeMode: "contain" },
  heroBanner: {
    height: 142,
    borderRadius: 32,
    backgroundColor: "#C13B38",
    overflow: "hidden",
    alignItems: "flex-start",
  },
  heroTitle: {
    position: "absolute",
    left: 17,
    top: 22,
    maxWidth: "50%",
    fontSize: 31,
    fontWeight: "800",
    lineHeight: 26.35,
    letterSpacing: -0.6,
    color: "#EBCFCB",
  },
  heroArt: {
    position: "absolute",
    bottom: 0,
    right: "6%",
    width: "56%",
    aspectRatio: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  tileGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
  },
  featureTile: {
    width: "48.5%",
    height: 123,
    borderRadius: 28,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  featureLabelWrap: {
    position: "absolute",
    left: 16,
    top: 14,
    maxWidth: "62%",
    zIndex: 2,
  },
  featureLabel: {
    fontSize: 17,
    fontWeight: "600",
    lineHeight: 18.7,
    letterSpacing: -0.3,
    color: "#1F1F23",
  },
  featureSubtitle: {
    marginTop: 2,
    fontSize: 14,
    lineHeight: 15,
    color: "#8A8A96",
  },
  tileIcon: {
    position: "absolute",
    left: 15,
    bottom: 13,
    width: 27,
    height: 27,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    zIndex: 2,
  },
  tileIconClip: { overflow: "hidden" },
  tileIconImg: { width: "100%", height: "100%" },
  tileIconText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },
  featureArt: {
    position: "absolute",
    zIndex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  featureArtImg: { width: "100%" },
  partnerTile: {
    width: "48.5%",
    height: 86,
    borderRadius: 28,
    backgroundColor: "#FFFFFF",
    overflow: "hidden",
  },
  partnerLabelWrap: {
    position: "absolute",
    left: 16,
    top: 14,
    maxWidth: "62%",
    zIndex: 2,
  },
  partnerLabel: {
    fontSize: 17,
    fontWeight: "600",
    lineHeight: 18.7,
    letterSpacing: -0.3,
    color: "#1F1F23",
  },
  partnerSub: {
    fontSize: 11,
    fontWeight: "500",
    color: "#F97316",
  },
  catGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 9,
  },
  catItem: {
    marginBottom: 9,
    alignItems: "center",
  },
  catTile: {
    width: "100%",
    height: 63,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  catLabel: {
    marginTop: 4,
    height: 22,
    fontSize: 13,
    fontWeight: "500",
    color: "#1F1F23",
    textAlign: "center",
  },
  miniGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 2,
    padding: 3,
    width: "100%",
    height: "100%",
  },
  miniCell: {
    width: "48%",
    height: "48%",
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  miniMore: {
    fontSize: 14,
    color: "#8A8A96",
  },
});
