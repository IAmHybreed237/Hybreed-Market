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
import { TopUpSheet } from "../../components/TopUpSheet";
import { WhatsAppGate } from "../../components/WhatsAppGate";
import { API_URL, setAuthToken } from "../../lib/api";
import {
  formatXaf,
  formatXafCompact,
  getCustomer,
  getCustomerName,
  getSellerState,
  getWalletStatement,
  getWishlistIds,
  type Customer,
  type SellerState,
  type WalletStatement,
} from "../../lib/data";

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

const BackIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" stroke="#2563EB">
    <Path
      d="M19 12H5M12 19l-7-7 7-7"
      fill="none"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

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
  cart: "M6 2 3 7v14a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1V7l-3-5M3 7h18M9 11v5M15 11v5",
  back: "M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3",
  star: "M12 2l3 6.3L22 9.3l-5 4.9L18.2 21 12 17.8 5.8 21 7 14.2 2 9.3l7-1z",
  shop: "M4.5 9.5a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0 5 0M4 8.5L6 3.5h12l2 5M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5M9.5 21v-5.5h5V21",
};

const SERVICES: {
  label: string;
  bg: string;
  icon: keyof typeof SERVICE_PATHS;
  route?: string;
  image?: any;
}[] = [
  { label: "Sell on Hybreed", bg: "#1D4ED8", icon: "shop" },
  { label: "Secondhand", bg: "#57F9D1", icon: "back", route: "/catalog/secondhand?from=profile", image: require("../../../assets/img/secondhand/resale-badge.webp") },
  { label: "Auctions", bg: "#E8EEF5", icon: "orders", route: "/auctions", image: require("../../../assets/img/auctions.png") },
  { label: "Wanted", bg: "#2563EB", icon: "star", route: "/(tabs)/catalog" },
  { label: "Deals", bg: "#EF4444", icon: "cart", route: "/(tabs)/catalog" },
  { label: "Track order", bg: "#0EA5E9", icon: "home" },
];

// shop tools row — in-app routes where native screens exist, vendor
// portal deep-links for the rest until those screens land
const SHOP_TOOLS: {
  label: string;
  bg: string;
  d: string;
  path?: string;
  route?: string;
  image?: any;
}[] = [
  {
    label: "Orders",
    bg: "#1D4ED8",
    route: "/my-orders",
    d: "M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16zM3.27 6.96L12 12.01l8.73-5.05M12 22.08V12",
    image: require("../../../assets/img/about-orders.png"),
  },
  {
    label: "Products",
    bg: "#57F9D1",
    route: "/my-products",
    d: "M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01",
  },
  {
    label: "Questions",
    bg: "#B45309",
    route: "/my-questions",
    d: "M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z",
  },
  {
    label: "Money",
    bg: "#16A34A",
    route: "/seller-money",
    d: "M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6",
  },
  {
    label: "Settings",
    bg: "#6B6B76",
    path: "/seller",
    d: "M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6",
  },
];

const Badge = ({ top, right }: { top: number; right: number }) => (
  <View style={[styles.badge, { top, right }]}>
    <Text style={styles.badgeText}>1</Text>
  </View>
);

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
    <View style={styles.row}>
      <SkeletonBox style={{ width: cardW, height: 108, borderRadius: 14 }} />
      <SkeletonBox style={{ width: cardW, height: 108, borderRadius: 14 }} />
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
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [menuOpen, setMenuOpen] = useState(false);
  const [topUpOpen, setTopUpOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);

  const logout = async () => {
    setLogoutOpen(false);
    await setAuthToken(null);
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
  const [signinGateOpen, setSigninGateOpen] = useState(false);
  const name = getCustomerName(customer);
  const cardW = (width - 16 - 8) / 2;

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
          ) : liveSeller ? (
            <Pressable
              style={styles.backWrap}
              onPress={() =>
                router.canGoBack()
                  ? router.back()
                  : router.push("/(tabs)" as never)
              }
            >
              <BackIcon />
            </Pressable>
          ) : (
            <>
              <Pressable style={styles.nameWrap} onPress={() => router.push("/account" as never)}>
                <Text style={styles.name} numberOfLines={1}>
                  {name}
                </Text>
                <Chevron />
              </Pressable>
              <View style={styles.plusBadge}>
                <Text style={styles.plusText}>Hybreed+</Text>
                <Badge top={-6} right={-6} />
              </View>
            </>
          )}
          <Pressable
            style={styles.bellWrap}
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
        {/* sections */}
        <View style={styles.sections}>
          {loading ? (
            <ProfileSkeleton cardW={cardW} />
          ) : (
          <>
          {/* 0) GUEST SIGN-IN — the one place the app proactively offers
              login: visible, benefit-led, never forced */}
          {!customer && (
            <View style={[card, styles.guestCard]}>
              <Text style={styles.guestTitle}>Sign in with WhatsApp</Text>
              <Text style={styles.guestSub}>
                One code, no password - and everything stays yours on any
                phone:
              </Text>
              {[
                "Your wallet and escrow protection",
                "Orders, pickups and delivery confirmations",
                "Favorites that follow you, even if you change phones",
              ].map(text => (
                <View style={styles.guestBenefitRow} key={text}>
                  <Svg width={15} height={15} viewBox="0 0 24 24">
                    <Path
                      d="M20 6L9 17l-5-5"
                      stroke="#16A34A"
                      strokeWidth={2.5}
                      fill="none"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                  <Text style={styles.guestBenefitText}>{text}</Text>
                </View>
              ))}
              <Pressable
                style={styles.guestCta}
                onPress={() => setSigninGateOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Continue with WhatsApp"
              >
                <Text style={styles.guestCtaText}>Continue with WhatsApp</Text>
              </Pressable>
            </View>
          )}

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
                        source={{ uri: liveSeller.logo.replace("/svg", "/png") }}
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
                  <Text style={styles.liveText}>Your shop is live</Text>
                </View>
                <View style={styles.statsRow}>
                  <Pressable
                    style={styles.statCell}
                    onPress={() => router.push("/my-orders" as never)}
                  >
                    <Text style={styles.statNum}>
                      {sellerState?.orders_total ?? 0}
                    </Text>
                    <Text style={styles.statLabel}>orders</Text>
                  </Pressable>
                  <Pressable
                    style={styles.statCell}
                    onPress={() => router.push("/my-orders" as never)}
                  >
                    <Text style={[styles.statNum, styles.statNumAction]}>
                      {sellerState?.orders_to_ship ?? 0}
                    </Text>
                    <Text style={styles.statLabel}>to ship</Text>
                  </Pressable>
                  <Pressable
                    style={styles.statCell}
                    onPress={() => router.push("/my-questions" as never)}
                  >
                    <Text style={styles.statNum}>
                      {sellerState?.pending_questions ?? 0}
                    </Text>
                    <Text style={styles.statLabel}>questions</Text>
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
                    <Text style={styles.statLabel}>this week</Text>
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
                    <Text style={styles.listProductText}>+ Add a new product</Text>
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
                <Text style={styles.servicesTitle}>Shop tools</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.servicesRow}
                >
                  {SHOP_TOOLS.map(t => (
                    <Pressable
                      key={t.label}
                      style={styles.serviceItem}
                      onPress={() =>
                        t.route
                          ? router.push(t.route as never)
                          : Linking.openURL(`${API_URL}${t.path}`)
                      }
                    >
                      <View
                        style={[
                          styles.serviceIconBox,
                          { backgroundColor: t.image ? "transparent" : t.bg },
                        ]}
                      >
                        {t.image ? (
                          <Image source={t.image} style={styles.serviceIconImage} />
                        ) : (
                          <ServiceIcon d={t.d} />
                        )}
                      </View>
                      <Text style={styles.serviceLabel} numberOfLines={1}>
                        {t.label}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>
            </>
          )}

          {/* 2) WALLET + INSTALLMENTS */}
          <View style={styles.row}>
            <View style={[card, styles.walletCard, { width: cardW }]}>
              <Pressable
                style={styles.walletTop}
                onPress={() => router.push("/(tabs)/wallet")}
              >
                {loading ? (
                  <SkeletonBox style={{ width: 90, height: 18 }} />
                ) : (
                  <Text style={styles.balance}>
                    {formatXaf(wallet?.balance)}
                  </Text>
                )}
                <Chevron />
              </Pressable>
              <Text style={styles.walletLabel}>Hybreed Wallet</Text>
              <Pressable
                style={styles.topUpBtn}
                onPress={() => setTopUpOpen(true)}
              >
                <Text style={styles.topUpText}>Top up</Text>
              </Pressable>
            </View>
            <Pressable
              style={[card, styles.pssCard, { width: cardW }]}
              onPress={() => router.push("/installments")}
            >
              <View style={styles.walletTop}>
                <Text style={styles.balance}>Pay Small Small</Text>
                <Chevron />
              </View>
              <Text style={styles.walletLabel}>Wallet installments</Text>
              <Image
                source={require("../../../assets/img/profile/pay-small-small.png")}
                style={styles.pssImg}
              />
            </Pressable>
          </View>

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
                Cashback points and{"\n"}other perks
              </Text>
              <View style={styles.cashbackView}>
                <Text style={styles.cashbackViewText}>View</Text>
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
                  accessibilityLabel="My orders"
                >
                  <Text style={styles.ordersTitle}>Orders</Text>
                  <Chevron size={21} />
                </Pressable>
                <View style={styles.ordersEmptyRow}>
                  <View style={styles.ordersLeft}>
                    <Text style={styles.ordersSub}>Upcoming: No Orders</Text>
                    <Text style={styles.pickupText}>
                      Pick up your orders using this QR code
                      {"\n"}or pickup code
                    </Text>
                  </View>
                  <Pressable
                    onPress={openPickupDrawer}
                    hitSlop={8}
                    accessibilityLabel="Pickup code"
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
                  accessibilityLabel="My orders"
                >
                  <View style={styles.ordersTitleRow}>
                    <Text style={styles.ordersTitle}>Orders</Text>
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
                    accessibilityLabel="Pickup code"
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
                          source={{ uri: it.thumb }}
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
                            ? "Ready For Pickup"
                            : "Getting ready"}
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
            <Text style={styles.servicesTitle}>Services</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.servicesRow}
            >
              {SERVICES.filter(
                s => !(liveSeller && s.label === "Sell on Hybreed"),
              ).map(s => (
                <Pressable
                  key={s.label}
                  style={styles.serviceItem}
                  onPress={
                    s.label === "Sell on Hybreed"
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
                    {s.label}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
          </View>

          {/* 6) PROMO BANNER */}
          <View style={styles.promoCard}>
            <CssGradient
              angle={120}
              stops={[
                { offset: 0, color: "#2563EB" },
                { offset: 1, color: "#60A5FA" },
              ]}
            />
            <View style={styles.promoTextWrap}>
              <Text style={styles.promoText}>Fresh deals{"\n"}every day</Text>
            </View>
            <View style={styles.promoAd}>
              <Text style={styles.promoAdText}>Ad</Text>
            </View>
          </View>

          {/* 6b) ORDERS HUB */}
          <View style={[card, styles.hubCard]}>
            {(
              [
                {
                  label: "History",
                  sub: "Repeat purchases and view previous orders",
                },
                {
                  label: "Wishlist",
                  sub: loading
                    ? "…"
                    : hub.wishlistCount > 0
                      ? `${hub.wishlistCount} saved item${hub.wishlistCount === 1 ? "" : "s"}`
                      : "Save items for later",
                },
                { label: "Favorites", sub: "Your liked items" },
                {
                  label: "Reviews & Questions",
                  sub: "Your reviews, questions and seller replies",
                },
              ] as const
            ).map((row, i) => (
              <View key={row.label}>
                {i > 0 && <View style={styles.hubDivider} />}
                <Pressable
                  style={styles.hubRow}
                  onPress={row.label === "History" ? () => router.push("/history") : undefined}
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
                    <Text style={styles.hubRowLabel}>Sell on Hybreed</Text>
                    <Text style={styles.hubRowSub} numberOfLines={1}>
                      We set up your shop with you - visit or call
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
                      source={{ uri: shop.logo.replace("/svg", "/png") }}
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
                    {shop?.name ?? pending?.business_name ?? "My Shop"}
                  </Text>
                  <Text style={styles.hubRowSub} numberOfLines={1}>
                    {live
                      ? (sellerState?.pending_questions ?? 0) > 0
                        ? `${sellerState!.pending_questions} question${sellerState!.pending_questions === 1 ? "" : "s"} waiting · Your shop is live`
                        : "Your shop is live"
                      : shop?.status === "suspended"
                        ? "Shop suspended - contact support"
                        : pending?.status === "confirmed"
                          ? pending.channel === "visit"
                            ? "Agent visit confirmed"
                            : "Onboarding call confirmed"
                          : "Seller application in progress"}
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
              accessibilityLabel="Log out"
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
              <Text style={styles.logoutBtnText}>Log out</Text>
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
            <Text style={styles.logoutTitle}>Log out?</Text>
            <Text style={styles.logoutBody}>
              You will need your WhatsApp number to sign back in.
            </Text>
            <Pressable style={styles.logoutConfirm} onPress={logout}>
              <Text style={styles.logoutConfirmText}>Log out</Text>
            </Pressable>
            <Pressable
              style={styles.logoutCancel}
              onPress={() => setLogoutOpen(false)}
            >
              <Text style={styles.logoutCancelText}>Stay</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {menuOpen && <MenuSheet onClose={() => setMenuOpen(false)} />}
      {signinGateOpen && (
        <WhatsAppGate
          visible
          reason="Your wallet, orders and favorites all live on your WhatsApp number."
          onClose={() => setSigninGateOpen(false)}
          onDone={c => {
            setSigninGateOpen(false);
            setCustomer(c);
          }}
        />
      )}
      <TopUpSheet
        visible={topUpOpen}
        onClose={() => setTopUpOpen(false)}
        onSubmitted={() =>
          getWalletStatement().then(w => {
            if (w) setWallet(w);
          })
        }
      />
    </SafeAreaView>
  );
}

const MENU_SECTIONS: {
  label: string;
  items: { label: string; route?: string }[];
}[] = [
  {
    label: "Achievements",
    items: [{ label: "Achievements", route: "/my-hybreed" }],
  },
  {
    label: "",
    items: [
      { label: "Orders", route: "/my-orders" },
      { label: "History", route: "/history" },
      { label: "Favorites", route: "/(tabs)/favorites" },
      { label: "Waitlist", route: "/waitlist" },
      { label: "Favorite Brands And Sellers" },
      { label: "Kids Mode", route: "/kids-mode" },
    ],
  },
  {
    label: "",
    items: [
      { label: "Reviews and questions", route: "/my-questions" },
      { label: "Returns" },
      { label: "Chats" },
      { label: "About Hybreed" },
    ],
  },
  {
    label: "",
    items: [
      { label: "Shop As A business", route: "/sell" },
      { label: "Open a pickup point" },
      { label: "Open Fulfillment center" },
      { label: "Jobs At hybreed" },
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
  Achievements: () => (
    <MI>
      <Path d="M7 4h10v6a5 5 0 0 1-10 0V4z" {...MS} />
      <Path d="M7 5.5H4.5a3 3 0 0 0 3 3.5" {...MS} />
      <Path d="M17 5.5h2.5a3 3 0 0 1-3 3.5" {...MS} />
      <Path d="M12 15v3.5" {...MS} />
      <Path d="M8 21h8" {...MS} />
      <Path d="M9.5 18.5h5" {...MS} />
    </MI>
  ),
  Orders: () => (
    <MI>
      <Path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" {...MS} />
      <Path d="M4 7.5l8 4.5 8-4.5" {...MS} />
      <Path d="M12 12v9" {...MS} />
    </MI>
  ),
  History: () => (
    <MI>
      <Path
        d="M5.5 8h13l-1.2 12a2 2 0 0 1-2 1.8H8.7a2 2 0 0 1-2-1.8L5.5 8z"
        {...MS}
      />
      <Path d="M8.5 10.5V7a3.5 3.5 0 0 1 7 0v3.5" {...MS} />
    </MI>
  ),
  Favorites: () => (
    <MI>
      <Path
        d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"
        {...MS}
      />
    </MI>
  ),
  Waitlist: () => (
    <MI>
      <Circle cx={12} cy={12} r={9} {...MS} />
      <Path d="M12 7v5l3.5 2" {...MS} />
    </MI>
  ),
  "Favorite Brands And Sellers": () => (
    <MI>
      <Path
        d="M12 2.5l3 6.1 6.7 1-4.85 4.7 1.15 6.7L12 17.9l-6 3.1L7.15 14.3 2.3 9.6l6.7-1 3-6.1z"
        {...MS}
      />
    </MI>
  ),
  "Kids Mode": () => (
    <MI>
      <Circle cx={6.8} cy={6.2} r={2.6} {...MS} />
      <Circle cx={17.2} cy={6.2} r={2.6} {...MS} />
      <Circle cx={12} cy={13} r={7.5} {...MS} />
      <Path d="M9.3 12h.01M14.7 12h.01" {...MS} strokeWidth={2.4} />
      <Path d="M12 14h.01" {...MS} strokeWidth={2.4} />
      <Path d="M9 15.2a4.2 4.2 0 0 0 6 0" {...MS} />
    </MI>
  ),
  "Reviews and questions": () => (
    <MI>
      <Path
        d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
        {...MS}
      />
    </MI>
  ),
  Returns: () => (
    <MI>
      <Path d="M12 4.5l7.5 4.2v7.8L12 20.7l-7.5-4.2V8.7L12 4.5z" {...MS} />
      <Path d="M4.5 8.7l7.5 4.2 7.5-4.2" {...MS} />
      <Path d="M12 12.9v7.8" {...MS} />
      <Path d="M9.5 6.2 7.3 4l2.2-2.2" {...MS} />
    </MI>
  ),
  Chats: () => (
    <MI>
      <Path
        d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v10z"
        {...MS}
      />
    </MI>
  ),
  "About Hybreed": () => (
    <MI>
      <Circle cx={12} cy={12} r={9} {...MS} />
      <Path d="M12 16v-4.5" {...MS} />
      <Path d="M12 8h.01" {...MS} strokeWidth={2.4} />
    </MI>
  ),
  "Shop As A business": () => (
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
  "Open a pickup point": () => (
    <MI>
      <Path d="M12 21.5s-7-5.9-7-11a7 7 0 0 1 14 0c0 5.1-7 11-7 11z" {...MS} />
      <Circle cx={12} cy={10.5} r={2.5} {...MS} />
    </MI>
  ),
  "Open Fulfillment center": () => (
    <MI>
      <Path d="M3 21V9.5L12 4l9 5.5V21" {...MS} />
      <Path d="M3 21h18" {...MS} />
      <Path d="M8 21v-7h8v7" {...MS} />
      <Path d="M8 17.5h8" {...MS} />
    </MI>
  ),
  "Jobs At hybreed": () => (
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
          <View {...panResponder.panHandlers} style={{ flexShrink: 1 }}>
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
                      <Text style={menuStyles.title}>Menu</Text>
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
                      key={item.label}
                      style={menuStyles.row}
                      onPress={() => {
                        if (item.route) router.push(item.route as never);
                        onClose();
                      }}
                    >
                      {MENU_ICONS[item.label]?.()}
                      <Text style={menuStyles.rowLabel}>{item.label}</Text>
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
  safe: { flex: 1, backgroundColor: "#F5F5F7" },
  page: {
    flexGrow: 1,
    backgroundColor: "#F5F5F7",
    paddingHorizontal: 8,
    paddingTop: 4,
    paddingBottom: 24,
  },
  guestCard: {
    paddingHorizontal: 18,
    paddingVertical: 18,
    marginBottom: 4,
  },
  guestTitle: { fontSize: 17, fontWeight: "700", color: "#1F1F23" },
  guestSub: {
    fontSize: 13,
    color: "#5A5A66",
    lineHeight: 19,
    marginTop: 4,
    marginBottom: 12,
  },
  guestBenefitRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 7,
  },
  guestBenefitText: { fontSize: 13, color: "#1F1F23", flex: 1 },
  guestCta: {
    backgroundColor: "#1F1F23",
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    marginTop: 10,
  },
  guestCtaText: { color: "#fff", fontSize: 14, fontWeight: "700" },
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
  scroll: { flex: 1, backgroundColor: "#F5F5F7" },
  headerBar: {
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
  plusBadge: {
    backgroundColor: "#2563EB",
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  plusText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  bellWrap: { marginLeft: "auto" },
  badge: {
    position: "absolute",
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 2,
  },
  badgeText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  sections: { marginTop: 4, gap: 8 },
  row: { flexDirection: "row", gap: 8 },
  walletCard: {
    height: 130,
    padding: 16,
    flexDirection: "column",
  },
  pssCard: {
    height: 130,
    padding: 16,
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
  topUpBtn: {
    marginTop: "auto",
    height: 48,
    borderRadius: 16,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  topUpText: { color: "#fff", fontSize: 20, fontWeight: "400" },
  pssImg: {
    position: "absolute",
    bottom: 8,
    right: 8,
    width: 48,
    height: 48,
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
