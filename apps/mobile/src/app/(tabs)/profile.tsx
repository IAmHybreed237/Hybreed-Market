import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BackHandler,
  Image,
  Linking,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import {
  createAnimatedComponent,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Polyline } from "react-native-svg";
import { CssGradient } from "../../components/CssGradient";
import { SkeletonBox } from "../../components/Skeleton";
import {
  loadActiveItems,
  type ActiveItem,
} from "../../components/ActiveOrdersRow";
import { openPickupDrawer } from "../../components/PickupDrawer";
import { useT, type TranslationKey } from "../../lib/i18n";
import { WhatsAppGate } from "../../components/WhatsAppGate";
import { API_URL, setAuthToken } from "../../lib/api";
import {
  formatXafCompact,
  getCustomer,
  getCustomerName,
  getSellerState,
  getWalletStatement,
  getWishlistIds,
  type Customer,
  type SellerState,
  type WalletStatement,
  mediaAsset,
} from "../../lib/data";
import { getBanners, openBannerLink, slotBanners, type Banner } from "../../lib/banners";

const Chevron = ({ size = 16 }: { size?: number }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" stroke="#8A8A96">
    <Polyline
      points="9 18 15 12 9 6"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const BellIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" stroke="#2563EB">
    <Path
      d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"
      fill="none"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Path
      d="M13.7 21a2 2 0 0 1-3.4 0"
      fill="none"
      strokeWidth={1.9}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const PulseView = createAnimatedComponent(View as any);

const LiveDot = () => {
  const pulse = useSharedValue(0);
  useEffect(() => {
    pulse.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1100 }),
        withTiming(0, { duration: 1100 }),
      ),
      -1,
    );
  }, [pulse]);
  const ring = useAnimatedStyle(() => ({
    opacity: 0.35 * (1 - pulse.value),
    transform: [{ scale: 1 + pulse.value * 0.9 }],
  }));
  return (
    <View style={styles.liveDotWrap}>
      <PulseView style={[styles.liveDotRing, ring]} />
      <View style={styles.liveDot} />
    </View>
  );
};

const BurgerIcon = () => (
  <Svg width={28} height={28} viewBox="0 0 24 24" stroke="#2563EB">
    <Path
      d="M4 7h16M4 12h16M4 17h16"
      fill="none"
      strokeWidth={2.2}
      strokeLinecap="round"
    />
  </Svg>
);

const strokeIconProps = {
  fill: "none",
  stroke: "#fff",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const ServiceIcon = ({ d }: { d: string }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" {...strokeIconProps}>
    <Path d={d} />
  </Svg>
);

const SERVICE_PATHS = {
  home: "M3 10.5L12 3l9 7.5M5 9.5V21h14V9.5",
  orders: "M6 2h12l2 6v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8l2-6zM6 8h12M9 12h6",
  heart: "M12 21C12 21 3 13.9 3 8.7a5.1 5.1 0 0 1 9-3.2 5.1 5.1 0 0 1 9 3.2C21 13.9 12 21 12 21z",
  historyBag: "M6 2h12l2 6v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8l2-6zM6 8h12M12 12v5M9.5 14.5L12 12l2.5 2.5",
  cart: "M6 2 3 7v14a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V7l-3-5M3 7h18M9 11v5M15 11v5",
  back: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  star: "M12 2l3 6.3L22 9.3l-5 4.9L18.2 21 12 17.8 5.8 21 7 14.2 2 9.3l7-1z",
  shop: "M4.5 9.5a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0M4 8.5L6 3.5h12l2 5M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5M9.5 21v-5.5h5V21",
};

const SERVICES: {
  id: string;
  tk: TranslationKey;
  bg: string;
  icon: keyof typeof SERVICE_PATHS;
  route?: string;
  image?: any;
}[] = [
  { id: "sell", tk: "profile.svc.sell" as TranslationKey, bg: "#1D4ED8", icon: "shop" },
  { id: "secondhand", tk: "profile.svc.secondhand" as TranslationKey, bg: "#57F9D1", icon: "back", route: "/catalog/secondhand?from=profile", image: require("../../../assets/img/secondhand/resale-badge.webp") },
  { id: "auctions", tk: "profile.svc.auctions" as TranslationKey, bg: "#E8EEF5", icon: "orders", route: "/auctions", image: require("../../../assets/img/auctions.png") },
  { id: "wanted", tk: "profile.svc.wanted" as TranslationKey, bg: "#2563EB", icon: "star", route: "/(tabs)/catalog" },
  { id: "deals", tk: "profile.svc.deals" as TranslationKey, bg: "#EF4444", icon: "cart", route: "/(tabs)/catalog" },
  { id: "track", tk: "profile.svc.track" as TranslationKey, bg: "#0EA5E9", icon: "home" },
];

// shop tools row — in-app routes where native screens exist, vendor
// portal deep-links for the rest until those screens land
const SHOP_TOOLS: {
  id: string;
  tk: TranslationKey;
  bg: string;
  d: string;
  path?: string;
  route?: string;
  image?: any;
}[] = [
  {
    id: "orders",
    tk: "profile.tool.orders" as TranslationKey,
    bg: "#1D4ED8",
    route: "/my-orders",
    d: "M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.27 6.96L12 12.01l8.73-5.05M12 22.08V12",
    image: require("../../../assets/img/about-orders.png"),
  },
  {
    id: "products",
    tk: "profile.tool.products" as TranslationKey,
    bg: "#57F9D1",
    route: "/my-products",
    d: "M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01",
  },
  {
    id: "questions",
    tk: "profile.tool.questions" as TranslationKey,
    bg: "#B45309",
    route: "/my-questions",
    d: "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z",
  },
  {
    id: "money",
    tk: "profile.tool.money" as TranslationKey,
    bg: "#16A34A",
    route: "/seller-money",
    d: "M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
  },
  {
    id: "settings",
    tk: "profile.tool.settings" as TranslationKey,
    bg: "#6B6B76",
    path: "/seller",
    d: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6",
  },
];

const card = {
  backgroundColor: "#fff",
  borderRadius: 24,
};

type Hub = {
  wishlistCount: number;
};

// Placeholder painted while the first fetch resolves — without it the buyer
// layout renders for a frame, then swaps to the seller layout for sellers.
const ProfileSkeleton = ({ cardW }: { cardW: number }) => (
  <>
    <View style={[card, styles.heroCard]}>
      <SkeletonBox style={{ width: 64, height: 64, borderRadius: 32 }} />
      <SkeletonBox style={{ width: 140, height: 16, marginTop: 10 }} />
      <SkeletonBox style={{ width: 90, height: 10, marginTop: 6 }} />
      <View style={styles.statsRow}>
        {[0, 1, 2, 3].map(i => (
          <SkeletonBox key={i} style={{ width: 48, height: 26 }} />
        ))}
      </View>
      <SkeletonBox
        style={{ width: "100%", height: 36, borderRadius: 10, marginTop: 8 }}
      />
    </View>
    <SkeletonBox style={{ width: "100%", height: 72, borderRadius: 14 }} />
    <SkeletonBox style={{ width: "100%", height: 96, borderRadius: 14 }} />
  </>
);

const qrIcon = require("../../../assets/img/qr-icon.png");
const qrGhost = require("../../../assets/img/profile/qr-ghost.png");

const QrGlyph = () => (
  <Image source={qrIcon} style={{ width: 30, height: 30 }} resizeMode="contain" />
);

export default function ProfileScreen() {
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [menuOpen, setMenuOpen] = useState(false);
  const [signinGateOpen, setSigninGateOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const logout = async () => {
    setLogoutOpen(false);
    await setAuthToken(null);
    // tabs never unmount, so replace() to the same screen won't reset
    // state — clear it by hand or the seller/buyer view stays stale
    setCustomer(null);
    setWallet(null);
    setSellerState(null);
    setActiveOrderItems([]);
    setHub({ wishlistCount: 0 });
    router.replace("/(tabs)/profile" as never);
  };
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [wallet, setWallet] = useState<WalletStatement | null>(null);
  const [hub, setHub] = useState<Hub>({
    wishlistCount: 0,
  });
  const [activeOrderItems, setActiveOrderItems] = useState<ActiveItem[]>([]);
  const [sellerState, setSellerState] = useState<SellerState | null>(null);
  const [loading, setLoading] = useState(true);
  const name = getCustomerName(customer);
  const cardW = (width - 16 - 10) / 3;

    // admin promo banner for the ad strip — fallback gradient when empty
  const [profilePromo, setProfilePromo] = useState<Banner | null>(null);
  useEffect(() => {
    let alive = true;
    void getBanners().then(feed => {
      if (!alive) return;
      setProfilePromo(slotBanners(feed, "profile_promo")[0] ?? null);
    });
    return () => {
      alive = false;
    };
  }, []);

  // reload on every focus — tabs stay mounted, so sign-in / logout elsewhere
  // must be picked up when the user comes back here
  useFocusEffect(useCallback(() => {
    let alive = true;
    void loadActiveItems().then(items => {
      if (alive) setActiveOrderItems(items);
    });
    Promise.all([
      getCustomer(),
      getWalletStatement(),
      getWishlistIds(),
      getSellerState(),
    ]).then(async ([c, w, wishlistIds, ss]) => {
      if (!alive) return;
      setCustomer(c);
      setWallet(w);
      setSellerState(ss);
      setLoading(false);
      setHub({
        wishlistCount: wishlistIds?.length ?? 0,
      });
    });
    return () => {
      alive = false;
    };
  }, []));

  const sellRoute =
    sellerState?.seller ||
    (sellerState?.application &&
      ["new", "confirmed"].includes(sellerState.application.status))
      ? "/become-seller"
      : "/sell";

  const liveSeller =
    sellerState?.seller?.status === "open" ? sellerState.seller : null;

  return (
    <SafeAreaView style={styles.safe} edges={[]}>
      {/* fixed header - stays white over the status bar in every scroll state */}
      <View style={[styles.headerBar, { paddingTop: insets.top }]}>
        <View style={styles.topBar}>
          {loading ? (
            <SkeletonBox style={{ width: 96, height: 18 }} />
          ) : liveSeller ? null : (
            <>
              <Pressable style={styles.nameWrap} onPress={() =>
                customer
                  ? router.push("/account" as never)
                  : setSigninGateOpen(true)
              }>
                <Text style={styles.name} numberOfLines={1}>
                  {name}
                </Text>
                <Chevron />
              </Pressable>
            </>
          )}
          <Pressable
            style={[
              styles.bellWrap,
              liveSeller && { marginLeft: 0, marginRight: "auto" },
            ]}
            onPress={() => router.push("/notifications")}
          >
            <BellIcon />
          </Pressable>
          <Pressable onPress={() => setMenuOpen(true)}>
            <BurgerIcon />
          </Pressable>
        </View>
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.page}
        showsVerticalScrollIndicator={false}
      >
        {/* quick cards live in a white panel at the top of the scroll content:
            they scroll away with the page while the top bar stays pinned.
            Sellers don't get them — their entries live in the hub card below. */}
        {!liveSeller && (
        <View style={[styles.cardsPanel, { paddingTop: insets.top + 52 }]}>
          {loading ? (
            <View style={styles.headerCards}>
              <SkeletonBox style={{ width: cardW, height: 78, borderRadius: 24 }} />
              <SkeletonBox style={{ width: cardW, height: 78, borderRadius: 24 }} />
              <SkeletonBox style={{ width: cardW, height: 78, borderRadius: 24 }} />
            </View>
          ) : (
            <View style={styles.headerCards}>
              <Pressable
                style={[card, styles.miniCard, styles.miniCardGrey, { width: cardW }]}
                onPress={() => router.push("/(tabs)/favorites" as never)}
              >
                <Svg width={24} height={24} viewBox="0 0 24 24">
                  <Path
                    fill="#949EAA"
                    d="M12 6.6C10.9 4.6 9 3.5 6.9 3.5C4.2 3.5 2 5.7 2 8.5C2 12.4 5.2 15.6 10.4 19.9Q12 21.3 13.6 19.9C18.8 15.6 22 12.4 22 8.5C22 5.7 19.8 3.5 17.1 3.5C15 3.5 13.1 4.6 12 6.6Z"
                  />
                </Svg>
                <Text style={styles.miniTitle} numberOfLines={1}>
                  {t("profile.mini.favorites")}
                </Text>
                {loading ? (
                  <SkeletonBox style={{ width: 50, height: 12 }} />
                ) : (
                  <Text style={styles.miniSub} numberOfLines={1}>
                    {t(hub.wishlistCount === 1 ? "profile.mini.products_one" : "profile.mini.products_many", { count: hub.wishlistCount })}
                  </Text>
                )}
              </Pressable>
              <Pressable
                style={[card, styles.miniCard, styles.miniCardGrey, { width: cardW }]}
                onPress={() => router.push("/history" as never)}
              >
                <Svg width={24} height={24} viewBox="0 0 24 24">
                  <Path
                    fill="#949EAA"
                    d="M6.5 8.5H17.5Q19.5 8.5 19.5 10.5V18Q19.5 22 15.5 22H8.5Q4.5 22 4.5 18V10.5Q4.5 8.5 6.5 8.5Z"
                  />
                  <Path
                    fill="#949EAA"
                    d="M7.5 9V7A4.5 4.5 0 0 1 16.5 7V9H14.5V7A2.5 2.5 0 0 0 9.5 7V9Z"
                  />
                </Svg>
                <Text style={styles.miniTitle} numberOfLines={1}>
                  {t("profile.hub.history")}
                </Text>
                {loading ? (
                  <SkeletonBox style={{ width: 50, height: 12 }} />
                ) : (
                  <Text style={styles.miniSub} numberOfLines={1}>
                    {t("profile.mini.order_again")}
                  </Text>
                )}
              </Pressable>
              <Pressable
                style={[card, styles.pssCard, styles.miniCardGrey, { width: cardW }]}
                onPress={() => router.push("/installments")}
              >
                <Image
                  source={require("../../../assets/img/profile/pay-small-small.png")}
                  style={styles.pssImg}
                />
                <Text style={styles.miniTitle} numberOfLines={1}>
                  Pay Small Small
                </Text>
                <Text style={styles.miniSub} numberOfLines={1}>
                  {t("profile.mini.installments")}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
        )}
        {/* sections */}
        <View
          style={[
            styles.sections,
            liveSeller && { paddingTop: insets.top + 52 },
          ]}
        >
          {loading ? (
            <ProfileSkeleton cardW={cardW} />
          ) : (
          <>
          {/* 1) SHOP HERO — sellers see their business first */}
          {liveSeller && (
            <>
              <View style={[card, styles.heroCard]}>
                <View style={styles.heroPhotoRow}>
                  <Pressable
                    style={styles.heroPhotoWrap}
                    onPress={() => router.push("/become-seller" as never)}
                  >
                    {liveSeller.logo ? (
                      <Image
                        source={{ uri: mediaAsset(liveSeller.logo.replace("/svg", "/png"), "thumb") }}
                        style={styles.heroPhoto}
                      />
                    ) : (
                      <Text style={styles.heroPhotoText}>
                        {liveSeller.name.charAt(0).toUpperCase()}
                      </Text>
                    )}
                  </Pressable>
                  <View style={styles.badgeStack} pointerEvents="none">
                    <Image
                      source={require("../../../assets/img/badge-chat.webp")}
                      style={styles.badgeIcon}
                    />
                    <Image
                      source={require("../../../assets/img/badge-ring.webp")}
                      style={[styles.badgeIcon, styles.badgeOverlap]}
                    />
                    <Image
                      source={require("../../../assets/img/badge-basket.webp")}
                      style={[styles.badgeIcon, styles.badgeOverlap]}
                    />
                  </View>
                </View>
                <Text style={styles.heroName} numberOfLines={1}>
                  {liveSeller.name}
                </Text>
                <View style={styles.liveRow}>
                  <LiveDot />
                  <Text style={styles.liveText}>{t("profile.shop_live")}</Text>
                </View>
                <View style={styles.statsRow}>
                  <Pressable
                    style={styles.statCell}
                    onPress={() => router.push("/my-orders" as never)}
                  >
                    <Text style={styles.statNum}>
                      {sellerState?.orders_total ?? 0}
                    </Text>
                    <Text style={styles.statLabel}>{t("profile.stat_orders")}</Text>
                  </Pressable>
                  <Pressable
                    style={styles.statCell}
                    onPress={() => router.push("/my-orders" as never)}
                  >
                    <Text style={[styles.statNum, styles.statNumAction]}>
                      {sellerState?.orders_to_ship ?? 0}
                    </Text>
                    <Text style={styles.statLabel}>{t("profile.stat_to_ship")}</Text>
                  </Pressable>
                  <Pressable
                    style={styles.statCell}
                    onPress={() => router.push("/my-questions" as never)}
                  >
                    <Text style={styles.statNum}>
                      {sellerState?.pending_questions ?? 0}
                    </Text>
                    <Text style={styles.statLabel}>{t("profile.stat_questions")}</Text>
                  </Pressable>
                  <Pressable
                    style={[styles.statCell, { flex: 1.25 }]}
                    onPress={() =>
                      Linking.openURL(`${API_URL}/seller/payouts`)
                    }
                  >
                    <Text style={styles.statNum} numberOfLines={1}>
                      {sellerState?.earnings_week != null
                        ? formatXafCompact(sellerState.earnings_week)
                        : "—"}
                    </Text>
                    <Text style={styles.statLabel}>{t("profile.stat_this_week")}</Text>
                  </Pressable>
                </View>
                <View style={styles.heroBtnRow}>
                  <Pressable
                    style={styles.listProductBtn}
                    onPress={() =>
                      Linking.openURL(
                        `https://wa.me/237654146237?text=${encodeURIComponent(
                          `Hi! I want to post an item for sale on my shop (${liveSeller.name}). Sending the details and photos now.`,
                        )}`,
                      )
                    }
                  >
                    <Text style={styles.listProductText}>{t("profile.add_product")}</Text>
                  </Pressable>
                  <Pressable
                    style={styles.settingsBtn}
                    onPress={() => Linking.openURL(`${API_URL}/seller`)}
                  >
                    <Svg
                      width={20}
                      height={20}
                      viewBox="0 0 24 24"
                      stroke="#6B6B76"
                    >
                      <Path
                        d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"
                        fill="none"
                        strokeWidth={1.8}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      <Circle
                        cx={12}
                        cy={12}
                        r={3}
                        fill="none"
                        strokeWidth={1.8}
                      />
                    </Svg>
                  </Pressable>
                </View>
              </View>

              <View style={[card, styles.servicesCard]}>
                <Text style={styles.servicesTitle}>{t("profile.shop_tools")}</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.servicesRow}
                >
                  {SHOP_TOOLS.map(tool => (
                    <Pressable
                      key={tool.id}
                      style={styles.serviceItem}
                      onPress={() =>
                        tool.route
                          ? router.push(tool.route as never)
                          : Linking.openURL(`${API_URL}${tool.path}`)
                      }
                    >
                      <View
                        style={[
                          styles.serviceIconBox,
                          { backgroundColor: tool.image ? "transparent" : tool.bg },
                        ]}
                      >
                        {tool.image ? (
                          <Image source={tool.image} style={styles.serviceIconImage} />
                        ) : (
                          <ServiceIcon d={tool.d} />
                        )}
                      </View>
                      <Text style={styles.serviceLabel} numberOfLines={1}>
                        {t(tool.tk)}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </>
          )}

          {/* 3) CASHBACK BANNER */}
          <Pressable
            style={styles.cashbackCard}
            onPress={() => router.push("/my-hybreed")}
          >
            <CssGradient
              angle={135}
              stops={[
                { offset: 0, color: "#DBEAFE" },
                { offset: 1, color: "#BFDBFE" },
              ]}
            />
            <View style={styles.cashbackBrand}>
              <Text style={styles.cashbackMy}>my</Text>
              <Image
                source={require("../../../assets/img/profile/brand-mark.png")}
                style={styles.brandMark}
              />
            </View>
            <View style={styles.cashbackLeft}>
              <View style={styles.pointsPill}>
                {loading ? (
                  <SkeletonBox
                    style={{ width: 40, height: 14 }}
                    color="rgba(255,255,255,0.5)"
                  />
                ) : (
                  <Text style={styles.pointsText}>
                    {String(Math.round(wallet?.points ?? 0)).replace(
                      /\B(?=(\d{3})+(?!\d))/g,
                      " ",
                    )}
                  </Text>
                )}
                <View style={styles.pillsRow}>
                  <Image
                    source={require("../../../assets/img/profile/pill-1.png")}
                    style={styles.pillImg}
                  />
                  <Image
                    source={require("../../../assets/img/profile/pill-2.png")}
                    style={[styles.pillImg, styles.pillImgOverlap]}
                  />
                </View>
              </View>
              <Text style={styles.cashbackSub}>
                {t("profile.cashback_sub")}
              </Text>
              <View style={styles.cashbackView}>
                <Text style={styles.cashbackViewText}>{t("profile.cashback_view")}</Text>
              </View>
            </View>
            <Image
              source={require("../../../assets/img/profile/cashback-image.png")}
              style={styles.cashbackMascot}
            />
          </Pressable>

          {/* 4) ORDERS (featured) */}
          <Pressable
            style={[card, styles.ordersCard]}
            onPress={() => router.push("/my-orders" as never)}
          >
            {loading ? (
              <SkeletonBox style={{ width: 150, height: 15 }} />
            ) : activeOrderItems.length === 0 ? (
              <>
                <Pressable
                  style={styles.ordersTitleBar}
                  onPress={() => router.push("/my-orders" as never)}
                  accessibilityLabel={t("profile.orders")}
                >
                  <Text style={styles.ordersTitle}>{t("profile.orders")}</Text>
                  <Chevron size={21} />
                </Pressable>
                <View style={styles.ordersEmptyRow}>
                  <View style={styles.ordersLeft}>
                    <Text style={styles.ordersSub}>{t("profile.orders_empty")}</Text>
                    <Text style={styles.pickupText}>
                      {t("profile.pickup_hint")}
                    </Text>
                  </View>
                  <Pressable
                    onPress={openPickupDrawer}
                    hitSlop={8}
                    accessibilityLabel={t("profile.pickup_code")}
                  >
                    <Image
                      source={qrGhost}
                      style={styles.qrGhostImg}
                      resizeMode="contain"
                    />
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <Pressable
                  style={styles.ordersTitleBar}
                  onPress={() => router.push("/my-orders" as never)}
                  accessibilityLabel={t("profile.orders")}
                >
                  <View style={styles.ordersTitleRow}>
                    <Text style={styles.ordersTitle}>{t("profile.orders")}</Text>
                    <View style={styles.upcomingBadge}>
                      <Text style={styles.upcomingText}>
                        {activeOrderItems.length}
                      </Text>
                    </View>
                  </View>
                  <Chevron size={21} />
                </Pressable>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.activeRow}
                >
                  <Pressable
                    style={styles.activeQrTile}
                    onPress={openPickupDrawer}
                    accessibilityLabel={t("profile.pickup_code")}
                  >
                    <QrGlyph />
                  </Pressable>
                  {activeOrderItems.map(it => (
                    <Pressable
                      key={it.id}
                      style={styles.activeCard}
                      onPress={() =>
                        router.push(`/order/${it.orderId}` as never)
                      }
                    >
                      {it.thumb ? (
                        <Image
                          source={{ uri: mediaAsset(it.thumb, "thumb") }}
                          style={styles.activeThumb}
                          resizeMode="cover"
                        />
                      ) : (
                        <View
                          style={[styles.activeThumb, styles.activeThumbEmpty]}
                        />
                      )}
                      <View style={styles.activeText}>
                        <Text
                          style={[
                            styles.activeStatus,
                            it.status === "ready"
                              ? styles.activeStatusReady
                              : styles.activeStatusPrep,
                          ]}
                          numberOfLines={1}
                        >
                          {it.status === "ready"
                            ? t("profile.ready_pickup")
                            : t("profile.getting_ready")}
                        </Text>
                        <Text style={styles.activePlace} numberOfLines={1}>
                          {it.place}
                        </Text>
                        <Text style={styles.activeDeadline} numberOfLines={1}>
                          {it.deadline}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </ScrollView>
              </>
            )}
          </Pressable>

          {/* 5) SERVICES */}
          <View style={[card, styles.servicesCard]}>
            <Text style={styles.servicesTitle}>{t("profile.services")}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.servicesRow}
            >
              {SERVICES.filter(
                s => !(liveSeller && s.id === "sell"),
              ).map(s => (
                <Pressable
                  key={s.id}
                  style={styles.serviceItem}
                  onPress={
                    s.id === "sell"
                      ? () => router.push(sellRoute as never)
                      : s.route
                        ? () => router.push(s.route as never)
                        : undefined
                  }
                >
                  <View style={[styles.serviceIconBox, { backgroundColor: s.bg }]}>
                    {s.image ? (
                      <Image source={s.image} style={styles.serviceIconImage} />
                    ) : (
                      <ServiceIcon d={SERVICE_PATHS[s.icon]} />
                    )}
                  </View>
                  <Text style={styles.serviceLabel} numberOfLines={1}>
                    {t(s.tk)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {/* 6) PROMO BANNER — admin artwork wins; the gradient placeholder
              is the fallback while the slot has no live banner */}
          {profilePromo?.image ? (
            <Pressable
              style={styles.promoCard}
              onPress={() => openBannerLink(profilePromo)}
            >
              <Image
                source={{ uri: mediaAsset(profilePromo.image, "card") }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
              <View style={styles.promoAd}>
                <Text style={styles.promoAdText}>{t("hero.ad")}</Text>
              </View>
            </Pressable>
          ) : (
            <View style={styles.promoCard}>
              <CssGradient
                angle={120}
                stops={[
                  { offset: 0, color: "#2563EB" },
                  { offset: 1, color: "#60A5FA" },
                ]}
              />
              <View style={styles.promoTextWrap}>
                <Text style={styles.promoText}>{t("profile.promo_deals")}</Text>
              </View>
              <View style={styles.promoAd}>
                <Text style={styles.promoAdText}>{t("hero.ad")}</Text>
              </View>
            </View>
          )}

          {/* 6b) ORDERS HUB — sellers also get the quick-card entries here
              since the header cards are hidden for them */}
          <View style={[card, styles.hubCard]}>
            {(
              (liveSeller
                ? [
                    {
                      id: "favorites",
                      label: t("profile.mini.favorites"),
                      sub: hub.wishlistCount > 0
                        ? t(hub.wishlistCount === 1 ? "profile.saved_one" : "profile.saved_many", { count: hub.wishlistCount })
                        : t("profile.hub.wishlist_sub"),
                      route: "/(tabs)/favorites",
                    },
                    {
                      id: "history",
                      label: t("profile.hub.history"),
                      sub: t("profile.hub.history_sub"),
                      route: "/history",
                    },
                    {
                      id: "pss",
                      label: "Pay Small Small",
                      sub: t("profile.mini.installments"),
                      route: "/installments",
                    },
                    {
                      id: "returns",
                      label: t("profile.hub.returns"),
                      sub: t("profile.hub.returns_sub"),
                      route: "/returns",
                    },
                    {
                      id: "reviews",
                      label: t("profile.hub.reviews"),
                      sub: t("profile.hub.reviews_sub"),
                    },
                  ]
                : [
                    {
                      id: "history",
                      label: t("profile.hub.history"),
                      sub: t("profile.hub.history_sub"),
                      route: "/history",
                    },
                    {
                      id: "wishlist",
                      label: t("profile.hub.wishlist"),
                      sub: loading
                        ? "…"
                        : hub.wishlistCount > 0
                          ? t(hub.wishlistCount === 1 ? "profile.saved_one" : "profile.saved_many", { count: hub.wishlistCount })
                          : t("profile.hub.wishlist_sub"),
                    },
                    {
                      id: "returns",
                      label: t("profile.hub.returns"),
                      sub: t("profile.hub.returns_sub"),
                      route: "/returns",
                    },
                    {
                      id: "reviews",
                      label: t("profile.hub.reviews"),
                      sub: t("profile.hub.reviews_sub"),
                    },
                  ])
            ).map((row, i) => (
              <View key={row.id}>
                {i > 0 && <View style={styles.hubDivider} />}
                <Pressable
                  style={styles.hubRow}
                  onPress={
                    "route" in row && row.route
                      ? () => router.push(row.route as never)
                      : undefined
                  }
                >
                  <View style={styles.hubRowText}>
                    <Text style={styles.hubRowLabel}>{row.label}</Text>
                    <Text style={styles.hubRowSub} numberOfLines={1}>
                      {row.sub}
                    </Text>
                  </View>
                  <Chevron />
                </Pressable>
              </View>
            ))}
          </View>

          {/* 6c) MY SHOP / SELL ON HYBREED */}
          {(() => {
            const shop = sellerState?.seller;
            const pending = sellerState?.application;
            const live = shop?.status === "open";
            const applying =
              pending && (pending.status === "new" || pending.status === "confirmed");
            if (live) return null; // live sellers get the shop block above
            if (!applying && shop?.status !== "suspended") {
              return (
                <Pressable
                  style={[card, styles.sellerCard]}
                  onPress={() => router.push("/sell" as never)}
                >
                  <View style={styles.sellerIconBox}>
                    <Text style={styles.sellerIconText}>+</Text>
                  </View>
                  <View style={styles.hubRowText}>
                    <Text style={styles.hubRowLabel}>{t("profile.svc.sell")}</Text>
                    <Text style={styles.hubRowSub} numberOfLines={1}>
                      {t("profile.sell_card_sub")}
                    </Text>
                  </View>
                  <Chevron />
                </Pressable>
              );
            }
            return (
              <Pressable
                style={[card, styles.sellerCard]}
                onPress={() => router.push("/become-seller" as never)}
              >
                <View style={[styles.sellerIconBox, live && styles.sellerIconLive]}>
                  {shop?.logo ? (
                    <Image
                      source={{ uri: mediaAsset(shop.logo.replace("/svg", "/png"), "thumb") }}
                      style={styles.sellerLogo}
                    />
                  ) : (
                    <Text style={styles.sellerIconText}>
                      {(shop?.name ?? pending?.business_name ?? "S")
                        .charAt(0)
                        .toUpperCase()}
                    </Text>
                  )}
                </View>
                <View style={styles.hubRowText}>
                  <Text style={styles.hubRowLabel} numberOfLines={1}>
                    {shop?.name ?? pending?.business_name ?? t("profile.my_shop")}
                  </Text>
                  <Text style={styles.hubRowSub} numberOfLines={1}>
                    {live
                      ? (sellerState?.pending_questions ?? 0) > 0
                        ? t(sellerState!.pending_questions === 1 ? "profile.question_waiting" : "profile.questions_waiting", { count: sellerState!.pending_questions }) + t("profile.shop_live")
                        : t("profile.shop_live")
                      : shop?.status === "suspended"
                        ? t("profile.shop_suspended")
                        : pending?.status === "confirmed"
                          ? pending.channel === "visit"
                            ? t("profile.agent_visit")
                            : t("profile.onboarding_call")
                          : t("profile.application_progress")}
                  </Text>
                </View>
                {(sellerState?.pending_questions ?? 0) > 0 && live ? (
                  <View style={styles.sellerBadge}>
                    <Text style={styles.sellerBadgeText}>
                      {sellerState!.pending_questions}
                    </Text>
                  </View>
                ) : null}
                <Chevron />
              </Pressable>
            );
          })()}
          </>
          )}

          {customer ? (
            <Pressable
              style={styles.logoutBtn}
              onPress={() => setLogoutOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={t("profile.logout")}
            >
              <Svg width={18} height={18} viewBox="0 0 24 24">
                <Path
                  d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"
                  stroke="#DC2626"
                  strokeWidth={2}
                  fill="none"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </Svg>
              <Text style={styles.logoutBtnText}>{t("profile.logout")}</Text>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>

      <Modal
        visible={logoutOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLogoutOpen(false)}
      >
        <Pressable
          style={styles.logoutBackdrop}
          onPress={() => setLogoutOpen(false)}
        >
          <Pressable style={styles.logoutSheet} onPress={() => {}}>
            <Text style={styles.logoutTitle}>{t("profile.logout_title")}</Text>
            <Text style={styles.logoutBody}>
              {t("prof.logout_hint")}
            </Text>
            <Pressable style={styles.logoutConfirm} onPress={logout}>
              <Text style={styles.logoutConfirmText}>{t("profile.logout")}</Text>
            </Pressable>
            <Pressable
              style={styles.logoutCancel}
              onPress={() => setLogoutOpen(false)}
            >
              <Text style={styles.logoutCancelText}>{t("profile.logout_stay")}</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {menuOpen && <MenuSheet onClose={() => setMenuOpen(false)} />}
      {signinGateOpen && (
        <WhatsAppGate
          visible
          reason={t("profile.gate_reason")}
          onClose={() => setSigninGateOpen(false)}
          onDone={c => {
            setSigninGateOpen(false);
            setCustomer(c);
            router.push("/account" as never);
          }}
        />
      )}

    </SafeAreaView>
  );
}

const MENU_SECTIONS: {
  items: { id: string; tk: TranslationKey; route?: string }[];
}[] = [
  {
    items: [
      { id: "achievements", tk: "profile.menu.achievements", route: "/my-hybreed" },
    ],
  },
  {
    items: [
      { id: "orders", tk: "profile.menu.orders", route: "/my-orders" },
      { id: "history", tk: "profile.menu.history", route: "/history" },
      { id: "returns", tk: "profile.menu.returns", route: "/returns" },
      { id: "waitlist", tk: "profile.menu.waitlist", route: "/waitlist" },
      { id: "favorite_brands", tk: "profile.menu.favorite_brands" },
      { id: "kids_mode", tk: "profile.menu.kids_mode", route: "/kids-mode" },
    ],
  },
  {
    items: [
      { id: "reviews", tk: "profile.menu.reviews", route: "/my-questions" },
      { id: "chats", tk: "profile.menu.chats" },
      { id: "about", tk: "profile.menu.about" },
    ],
  },
  {
    items: [
      { id: "shop_business", tk: "profile.menu.shop_business", route: "/sell" },
      { id: "pickup_point", tk: "profile.menu.pickup_point" },
      { id: "fulfillment", tk: "profile.menu.fulfillment" },
      { id: "jobs", tk: "profile.menu.jobs" },
    ],
  },
];

const MenuChevron = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="9 6 15 12 9 18"
      stroke="#B9B9C2"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const MenuCloseIcon = () => (
  <Svg width={24} height={24} viewBox="0 0 24 24" stroke="#6B6B76">
    <Path
      d="M6 6l12 12M18 6L6 18"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
    />
  </Svg>
);

const MI = ({ children }: { children: any }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    {children}
  </Svg>
);
const MS = {
  stroke: "#8E8E99",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const MENU_ICONS: Record<string, () => React.ReactElement> = {
  achievements: () => (
    <MI>
      <Path d="M7 4h10v6a5 5 0 0 1-10 0V4z" {...MS} />
      <Path d="M7 5.5H4.5a3 3 0 0 0 3 3.5" {...MS} />
      <Path d="M17 5.5h2.5a3 3 0 0 1-3 3.5" {...MS} />
      <Path d="M12 15v3.5" {...MS} />
      <Path d="M8 21h8" {...MS} />
      <Path d="M9.5 18.5h5" {...MS} />
    </MI>
  ),
  orders: () => (
    <MI>
      <Path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" {...MS} />
      <Path d="M4 7.5l8 4.5 8-4.5" {...MS} />
      <Path d="M12 12v9" {...MS} />
    </MI>
  ),
  history: () => (
    <MI>
      <Path
        d="M5.5 8h13l-1.2 12a2 2 0 0 1-2 1.8H8.7a2 2 0 0 1-2-1.8L5.5 8z"
        {...MS}
      />
      <Path d="M8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5" {...MS} />
    </MI>
  ),
  favorites: () => (
    <MI>
      <Path
        d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"
        {...MS}
      />
    </MI>
  ),
  waitlist: () => (
    <MI>
      <Circle cx={12} cy={12} r={9} {...MS} />
      <Path d="M12 7v5l3.5 2" {...MS} />
    </MI>
  ),
  favorite_brands: () => (
    <MI>
      <Path
        d="M12 2.5l3 6.1 6.7 1-4.85 4.7 1.15 6.7L12 17.9l-6 3.1L7.15 14.3 2.3 9.6l6.7-1 3-6.1z"
        {...MS}
      />
    </MI>
  ),
  kids_mode: () => (
    <MI>
      <Circle cx={6.8} cy={6.2} r={2.6} {...MS} />
      <Circle cx={17.2} cy={6.2} r={2.6} {...MS} />
      <Circle cx={12} cy={13} r={7.5} {...MS} />
      <Path d="M9.3 12h.01M14.7 12h.01" {...MS} strokeWidth={2.4} />
      <Path d="M12 14h.01" {...MS} strokeWidth={2.4} />
      <Path d="M9 15.2a4.2 4.2 0 0 0 6 0" {...MS} />
    </MI>
  ),
  reviews: () => (
    <MI>
      <Path
        d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
        {...MS}
      />
    </MI>
  ),
  returns: () => (
    <MI>
      <Path d="M12 4.5l7.5 4.2v7.8L12 20.7l-7.5-4.2V8.7L12 4.5z" {...MS} />
      <Path d="M4.5 8.7l7.5 4.2 7.5-4.2" {...MS} />
      <Path d="M12 12.9v7.8" {...MS} />
      <Path d="M9.5 6.2 7.3 4l2.2-2.2" {...MS} />
    </MI>
  ),
  chats: () => (
    <MI>
      <Path
        d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10z"
        {...MS}
      />
    </MI>
  ),
  about: () => (
    <MI>
      <Circle cx={12} cy={12} r={9} {...MS} />
      <Path d="M12 16v-4.5" {...MS} />
      <Path d="M12 8h.01" {...MS} strokeWidth={2.4} />
    </MI>
  ),
  shop_business: () => (
    <MI>
      <Path d="M3.5 9l1.5-5h14l1.5 5" {...MS} />
      <Path
        d="M3.5 9a2.7 2.7 0 0 0 5.4 0 2.7 2.7 0 0 0 3.1 0 2.7 2.7 0 0 0 3.1 0 2.7 2.7 0 0 0 5.4 0"
        {...MS}
      />
      <Path d="M5 12.5V21h14v-8.5" {...MS} />
      <Path d="M10 21v-5h4v5" {...MS} />
    </MI>
  ),
  pickup_point: () => (
    <MI>
      <Path d="M12 21.5s-7-5.9-7-11a7 7 0 0 1 14 0c0 5.1-7 11-7 11z" {...MS} />
      <Circle cx={12} cy={10.5} r={2.5} {...MS} />
    </MI>
  ),
  fulfillment: () => (
    <MI>
      <Path d="M3 21V9.5L12 4l9 5.5V21" {...MS} />
      <Path d="M3 21h18" {...MS} />
      <Path d="M8 21v-7h8v7" {...MS} />
      <Path d="M8 17.5h8" {...MS} />
    </MI>
  ),
  jobs: () => (
    <MI>
      <Path
        d="M20 7.5H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-9a2 2 0 0 0-2-2z"
        {...MS}
      />
      <Path d="M16 7.5V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2.5" {...MS} />
    </MI>
  ),
};

const MenuPanel = createAnimatedComponent(View as any);

const MenuSheet = ({ onClose }: { onClose: () => void }) => {
  const t = useT();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const y = useSharedValue(height);
  const dragY = useSharedValue(0);
  useEffect(() => {
    y.value = withTiming(0, {
      duration: 280,
      easing: Easing.bezier(0.32, 0.72, 0, 1),
    });
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onClose();
      return true;
    });
    return () => sub.remove();
  }, [y, onClose]);

  // pull-down-to-dismiss: plain responder negotiation — no native gesture
  // module involved. Only claims the touch when the list is at the top and
  // the finger moves clearly downward; scrolling otherwise is untouched.
  const scrollOffset = useRef(0);
  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_e, g) =>
          scrollOffset.current <= 1 &&
          g.dy > 6 &&
          g.dy > Math.abs(g.dx),
        onPanResponderMove: (_e, g) => {
          dragY.value = Math.max(0, g.dy);
        },
        onPanResponderRelease: (_e, g) => {
          if (g.dy > 90 || g.vy > 0.5) {
            dragY.value = withTiming(
              height,
              { duration: 200 },
              finished => {
                if (finished) runOnJS(onClose)();
              },
            );
          } else {
            dragY.value = withTiming(0, { duration: 180 });
          }
        },
        onPanResponderTerminate: () => {
          dragY.value = withTiming(0, { duration: 150 });
        },
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [height, onClose],
  );

  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: y.value + dragY.value }],
  }));

  return (
    <View
      style={[
        menuStyles.root,
        { top: -insets.top, bottom: -insets.bottom },
      ]}
    >
      <Pressable style={menuStyles.backdrop} onPress={onClose} />
        <MenuPanel style={[menuStyles.sheet, anim]}>
          <View style={menuStyles.handleAbove} pointerEvents="none">
            <View style={menuStyles.handle} />
          </View>
          <View
            {...panResponder.panHandlers}
            style={{
              flexShrink: 1,
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              overflow: "hidden",
            }}
          >
          <ScrollView
            style={menuStyles.scroll}
            contentContainerStyle={menuStyles.scrollContent}
            showsVerticalScrollIndicator={false}
            bounces={false}
            overScrollMode="never"
            onScroll={e => {
              scrollOffset.current = e.nativeEvent.contentOffset.y;
            }}
            scrollEventThrottle={16}
          >
            <View style={menuStyles.groups}>
              {MENU_SECTIONS.map((section, gi) => (
                <View key={gi} style={menuStyles.groupCard}>
                  {gi === 0 && (
                    <View style={menuStyles.cardHead}>
                      <Text style={menuStyles.title}>{t("profile.menu.title")}</Text>
                      <Pressable
                        style={menuStyles.closeBtn}
                        onPress={onClose}
                      >
                        <MenuCloseIcon />
                      </Pressable>
                    </View>
                  )}
                  {section.items.map(item => (
                    <Pressable
                      key={item.id}
                      style={menuStyles.row}
                      onPress={() => {
                        if (item.route) router.push(item.route as never);
                        onClose();
                      }}
                    >
                      {MENU_ICONS[item.id]?.()}
                      <Text style={menuStyles.rowLabel}>{t(item.tk)}</Text>
                      <MenuChevron />
                    </Pressable>
                  ))}
                </View>
              ))}
            </View>
          </ScrollView>
          </View>
        </MenuPanel>
    </View>
  );
};

const menuStyles = StyleSheet.create({
  root: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: "flex-end",
    zIndex: 50,
    elevation: 50,
  },
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheet: {
    backgroundColor: "#F5F5F7",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "85%",
    paddingTop: 0,
    paddingHorizontal: 0,
    paddingBottom: 32,
  },
  scroll: { flexGrow: 0 },
  scrollContent: { paddingTop: 0, paddingBottom: 8 },
  handleAbove: {
    position: "absolute",
    top: -13,
    left: 0,
    right: 0,
    alignItems: "center",
  },
  handle: {
    width: 40,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#E5E5EA",
  },
  cardHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1F1F23",
  },
  closeBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  groups: { gap: 4 },
  groupCard: {
    backgroundColor: "#fff",
    borderRadius: 20,
    padding: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowLabel: {
    fontSize: 16,
    fontWeight: "500",
    color: "#1F1F23",
    marginLeft: 12,
    flex: 1,
  },
});

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#f6f7fb" },
  page: {
    flexGrow: 1,
    backgroundColor: "#f6f7fb",
    paddingHorizontal: 8,
    paddingTop: 4,
    paddingBottom: 24,
  },
  logoutBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 20,
    marginBottom: 4,
    paddingVertical: 14,
  },
  logoutBtnText: {
    fontSize: 15,
    fontWeight: "600",
    color: "#DC2626",
    letterSpacing: -0.2,
  },
  logoutBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15,15,20,0.45)",
    justifyContent: "flex-end",
  },
  logoutSheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 28,
  },
  logoutTitle: {
    fontSize: 19,
    fontWeight: "700",
    color: "#1F1F23",
    letterSpacing: -0.3,
  },
  logoutBody: {
    fontSize: 14,
    color: "#6B6B76",
    marginTop: 8,
    lineHeight: 20,
  },
  logoutConfirm: {
    backgroundColor: "#DC2626",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 18,
  },
  logoutConfirmText: { fontSize: 16, fontWeight: "700", color: "#fff" },
  logoutCancel: {
    backgroundColor: "#F5F5F7",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 8,
  },
  logoutCancelText: { fontSize: 16, fontWeight: "600", color: "#1F1F23" },
  scroll: { flex: 1, backgroundColor: "#f6f7fb" },
  headerBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
    backgroundColor: "#fff",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  topBar: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
  },
  nameWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    flexShrink: 1,
    minWidth: 0,
  },
  name: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1F1F23",
    flexShrink: 1,
    maxWidth: 110,
  },
  bellWrap: { marginLeft: "auto" },
  sections: { marginTop: 4, gap: 8 },
  row: { flexDirection: "row", gap: 8 },
  quickRow: { flexDirection: "row", gap: 5 },
  headerCards: { flexDirection: "row", gap: 5, paddingBottom: 8 },
  cardsPanel: {
    backgroundColor: "#fff",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    marginHorizontal: -8,
    marginTop: -4,
    marginBottom: 4,
    paddingHorizontal: 8,
  },
  miniCardGrey: { backgroundColor: "#f6f7fb" },
  miniCard: {
    height: 78,
    padding: 10,
    flexDirection: "column",
  },
  miniTitle: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 17,
    color: "#1F1F23",
    marginTop: "auto",
  },
  miniSub: { fontSize: 12, lineHeight: 14, color: "#8A8A96", marginTop: 0 },
  pssCard: {
    height: 78,
    padding: 10,
    overflow: "hidden",
  },
  walletTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  balance: {
    fontSize: 18,
    fontWeight: "500",
    color: "#1F1F23",
    lineHeight: 18,
  },
  walletLabel: {
    fontSize: 15,
    color: "#8A8A96",
    marginTop: -2,
  },
  pssImg: {
    width: 24,
    height: 24,
    resizeMode: "contain",
  },
  cashbackCard: {
    ...card,
    height: 140,
    padding: 16,
    overflow: "hidden",
    marginHorizontal: -8,
  },
  cashbackBrand: {
    position: "absolute",
    top: 12,
    right: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  cashbackMy: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F1F23",
    lineHeight: 20,
  },
  brandMark: { height: 20, width: 33.5, resizeMode: "contain" },
  cashbackLeft: {
    width: "62%",
    height: "100%",
    justifyContent: "center",
  },
  pointsPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "#fff",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  pointsText: { fontSize: 18, fontWeight: "500", color: "#1F1F23" },
  pillsRow: { flexDirection: "row", alignItems: "center" },
  pillImg: { height: 22, width: 45, resizeMode: "contain" },
  pillImgOverlap: { width: 35, marginLeft: -8 },
  cashbackSub: {
    fontSize: 14,
    fontWeight: "300",
    color: "rgba(31,31,35,0.8)",
    marginTop: 8,
    lineHeight: 19,
  },
  cashbackView: {
    marginTop: 8,
    height: 36,
    width: 96,
    borderRadius: 14,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  cashbackViewText: { color: "#2563EB", fontSize: 14, fontWeight: "600" },
  cashbackMascot: {
    position: "absolute",
    bottom: 0,
    right: 12,
    height: 120,
    width: 162,
    resizeMode: "contain",
    transform: [{ scaleX: -1 }],
  },
  ordersCard: {
    paddingTop: 10,
    paddingBottom: 12,
    paddingHorizontal: 16,
    marginHorizontal: -8,
  },
  ordersLeft: { flex: 1, minWidth: 0 },
  ordersTitleBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  ordersTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  ordersTitle: { fontSize: 20, fontWeight: "700", color: "#1F1F23" },
  upcomingBadge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#EF4444",
    paddingHorizontal: 6,
    alignItems: "center",
    justifyContent: "center",
  },
  upcomingText: { color: "#fff", fontSize: 11, fontWeight: "700" },
  ordersSub: { fontSize: 13, color: "#8A8A96", marginTop: 2 },
  pickupText: {
    fontSize: 13,
    color: "#1F1F23",
    marginTop: 8,
    lineHeight: 18,
  },
  ordersEmptyRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  qrGhostImg: { width: 46, height: 45, opacity: 0.9, marginTop: 14 },
  activeRow: { gap: 8, marginTop: 12, paddingRight: 4 },
  activeQrTile: {
    width: 56,
    borderRadius: 12,
    backgroundColor: "#E9E9EE",
    alignItems: "center",
    justifyContent: "center",
  },
  activeCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#F0F0F4",
    borderRadius: 12,
    padding: 4,
    gap: 10,
    minWidth: 230,
    maxWidth: 260,
  },
  activeThumb: {
    width: 52,
    height: 64,
    borderRadius: 10,
    backgroundColor: "#E4E4EB",
  },
  activeThumbEmpty: { backgroundColor: "#E4E4EB" },
  activeText: { flex: 1, minWidth: 0, marginTop: 4 },
  activeStatus: { fontSize: 15, fontWeight: "700" },
  activeStatusReady: { color: "#16A34A" },
  activeStatusPrep: { color: "#D97706" },
  activePlace: { fontSize: 15, color: "#1F1F23", marginTop: 4 },
  activeDeadline: { fontSize: 14, color: "#8A8A96", marginTop: -1 },
  servicesCard: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
    paddingRight: 0,
    marginHorizontal: -8,
  },
  servicesTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#1F1F23",
  },
  servicesRow: {
    flexDirection: "row",
    gap: 12,
    marginTop: 12,
    paddingRight: 16,
    paddingBottom: 4,
  },
  serviceItem: { width: 66, alignItems: "center" },
  serviceIconBox: {
    width: 66,
    height: 66,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  serviceIconImage: {
    width: 58,
    height: 58,
    resizeMode: "contain",
  },
  serviceLabel: {
    fontSize: 12,
    fontWeight: "300",
    color: "#1F1F23",
    marginTop: 6,
    textAlign: "center",
    width: "100%",
  },
  promoCard: {
    height: 150,
    borderRadius: 24,
    overflow: "hidden",
  },
  promoTextWrap: {
    position: "absolute",
    left: 20,
    top: 20,
  },
  promoText: {
    color: "#fff",
    fontSize: 20,
    fontWeight: "300",
    lineHeight: 25,
  },
  promoAd: {
    position: "absolute",
    bottom: 8,
    right: 12,
    backgroundColor: "rgba(0,0,0,0.2)",
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  promoAdText: { color: "rgba(255,255,255,0.7)", fontSize: 11 },
  hubCard: {
    overflow: "hidden",
    marginHorizontal: -8,
  },
  hubDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0,0,0,0.06)",
    marginHorizontal: 16,
  },
  hubRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    height: 68,
    paddingHorizontal: 16,
  },
  hubRowText: { flex: 1, minWidth: 0 },
  heroCard: {
    paddingHorizontal: 20,
    paddingBottom: 6,
    paddingTop: 10,
    alignItems: "flex-start",
    marginHorizontal: -8,
  },
  heroPhotoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    alignSelf: "stretch",
  },
  badgeStack: {
    flexDirection: "row",
    alignItems: "center",
  },
  badgeIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: "#FFFFFF",
  },
  badgeOverlap: { marginLeft: -16 },
  heroPhotoWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#1F1F23",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  heroPhoto: { width: 64, height: 64, borderRadius: 32 },
  heroPhotoText: { fontSize: 26, fontWeight: "700", color: "#fff" },
  heroName: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1F1F23",
    marginTop: 6,
  },
  heroBtnRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    alignSelf: "stretch",
    marginTop: 8,
  },
  listProductBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: "#2563EB",
    alignItems: "center",
  },
  listProductText: { fontSize: 14, fontWeight: "700", color: "#fff" },
  settingsBtn: {
    width: 42,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
  },
  backWrap: { marginRight: "auto", padding: 4 },
  liveRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 1,
    marginTop: 3,
  },
  liveDotWrap: {
    width: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  liveDotRing: {
    position: "absolute",
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#16A34A",
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#16A34A",
  },
  liveText: { fontSize: 13, fontWeight: "600", color: "#16A34A" },
  statsRow: {
    flexDirection: "row",
    alignSelf: "stretch",
    marginTop: 4,
    paddingTop: 4,
  },
  statCell: { flex: 1, alignItems: "flex-start" },
  statNum: { fontSize: 16, fontWeight: "600", color: "#1F1F23" },
  statNumAction: { color: "#B45309" },
  statLabel: { fontSize: 12, color: "#8A8A96", marginTop: 2 },
  hubRowLabel: { fontSize: 16, fontWeight: "600", color: "#1F1F23" },
  hubRowSub: { fontSize: 13, color: "#8A8A96", marginTop: 2 },
  sellerCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    height: 68,
    paddingHorizontal: 16,
    marginHorizontal: -8,
    marginTop: 10,
  },
  sellerIconBox: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#1F1F23",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  sellerIconLive: { backgroundColor: "#2563EB" },
  sellerIconText: { fontSize: 18, fontWeight: "700", color: "#fff" },
  sellerLogo: { width: 40, height: 40, borderRadius: 20 },
  sellerBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: "#F59E0B",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  sellerBadgeText: { fontSize: 12, fontWeight: "700", color: "#fff" },
});
