import { Image } from "expo-image";
import { router } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Line, Path } from "react-native-svg";
import { useCart } from "../lib/cart";
import { useTabBarHidden } from "../lib/tab-bar";

type TabRoute = { key: string; name: string };

type WebTabBarProps = {
  state: { index: number; routes: TabRoute[] };
  emitter: {
    emit: (e: {
      type: "tabPress";
      target?: string;
      canPreventDefault: true;
    }) => { defaultPrevented: boolean };
  };
  navigateToTab: (routeKey: string) => void;
};

const strokeProps = {
  fill: "none",
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const homeTabIcon = require("../../assets/img/home-nav.png");

const HomeSearchIcon = ({ color }: { color: string; active: boolean }) => (
  <Image
    source={homeTabIcon}
    style={{ width: 24, height: 24, tintColor: color }}
    contentFit="contain"
  />
);

const MenuIcon = ({ color, active }: { color: string; active: boolean }) => (
  <Svg width={28} height={28} viewBox="0 0 24 24" stroke={color} {...strokeProps}>
    <Line x1={4} y1={7} x2={20} y2={7} strokeWidth={active ? 2.25 : 1.9} />
    <Line x1={4} y1={12} x2={20} y2={12} strokeWidth={active ? 2.25 : 1.9} />
    <Line x1={4} y1={17} x2={20} y2={17} strokeWidth={active ? 2.25 : 1.9} />
  </Svg>
);

const walletTabIcon = require("../../assets/img/wallet-tab-icon.png");

const WalletIcon = ({ color }: { color: string; active: boolean }) => (
  <Image
    source={walletTabIcon}
    style={{ width: 24, height: 24, tintColor: color }}
    contentFit="contain"
  />
);

const HeartTabIcon = ({ color, active }: { color: string; active: boolean }) => (
  <Svg width={24} height={24} viewBox="0 0 24 24" stroke={color} {...strokeProps}>
    <Path
      d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21.2l7.8-7.8 1-1a5.5 5.5 0 0 0 0-7.8z"
      strokeWidth={active ? 2.25 : 1.9}
    />
  </Svg>
);

const cartTabIcon = require("../../assets/img/cart-nav.png");

const CartIcon = ({ color }: { color: string; active: boolean }) => (
  <Image
    source={cartTabIcon}
    style={{ width: 24, height: 24, tintColor: color }}
    contentFit="contain"
  />
);

const profileTabIcon = require("../../assets/img/profile-nav.png");

const ProfileIcon = ({ color }: { color: string; active: boolean }) => (
  <Image
    source={profileTabIcon}
    style={{ width: 24, height: 24, tintColor: color }}
    contentFit="contain"
  />
);

export const ICONS: Record<string, React.ComponentType<{ color: string; active: boolean }>> = {
  index: HomeSearchIcon,
  "(home)": HomeSearchIcon,
  catalog: MenuIcon,
  wallet: WalletIcon,
  favorites: HeartTabIcon,
  cart: CartIcon,
  profile: ProfileIcon,
};

export const WebTabBar = ({ state, emitter, navigateToTab }: WebTabBarProps) => {
  const insets = useSafeAreaInsets();
  const { itemCount } = useCart();
  const tabBarHidden = useTabBarHidden();

  if (tabBarHidden) return null;

  return (
    <View
      style={[
        styles.nav,
        {
          paddingBottom: insets.bottom,
          shadowOpacity: 0.06,
        },
      ]}
    >
      <View style={styles.row}>
        {state.routes.map((route, index) => {
          const Icon = ICONS[route.name];
          if (!Icon) return null;
          const focused = state.index === index;
          const color = focused ? "#2563EB" : "#6B7280";
          const badge = route.name === "cart" ? itemCount : route.name === "profile" ? 1 : 0;

          const onPress = () => {
            const event = emitter.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!focused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              style={({ pressed }) => [
                styles.item,
                pressed && { opacity: 0.8, transform: [{ scale: 0.92 }] },
              ]}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={route.name}
            >
              <View style={styles.iconWrap}>
                <Icon color={color} active={focused} />
                {badge > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {badge > 9 ? "9+" : badge}
                    </Text>
                  </View>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const TAB_ORDER = [
  "index",
  "catalog",
  "favorites",
  "wallet",
  "cart",
  "profile",
] as const;

/**
 * Same footer as WebTabBar, for stack screens that live outside (tabs).
 * `active` highlights one tab (e.g. "wallet"); tapping navigates to it.
 */
export const StackTabBar = ({ active }: { active?: string }) => {
  const insets = useSafeAreaInsets();
  const { itemCount } = useCart();

  return (
    <View
      style={[styles.nav, { paddingBottom: insets.bottom, shadowOpacity: 0.06 }]}
    >
      <View style={styles.row}>
        {TAB_ORDER.map(name => {
          const focused = active === name;
          const color = focused ? "#2563EB" : "#6B7280";
          const Icon = ICONS[name];
          const badge = name === "cart" ? itemCount : name === "profile" ? 1 : 0;
          return (
            <Pressable
              key={name}
              onPress={() =>
                router.dismissTo(
                  (name === "index" ? "/(tabs)" : `/(tabs)/${name}`) as never,
                )
              }
              style={({ pressed }) => [
                styles.item,
                pressed && { opacity: 0.8, transform: [{ scale: 0.92 }] },
              ]}
              accessibilityRole="button"
              accessibilityLabel={name}
            >
              <View style={styles.iconWrap}>
                <Icon color={color} active={focused} />
                {badge > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {badge > 9 ? "9+" : badge}
                    </Text>
                  </View>
                )}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  nav: {
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.08)",
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: -2 },
    shadowRadius: 12,
    elevation: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "space-around",
    height: 56,
  },
  item: {
    flex: 1,
    minWidth: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  iconWrap: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: 4,
    right: -8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#EF4444",
    borderWidth: 2,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 3,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
    lineHeight: 14,
  },
});
