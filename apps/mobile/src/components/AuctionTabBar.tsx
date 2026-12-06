import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ICONS } from "./WebTabBar";

export type AuctionTab = "home" | "auctions" | "feed" | "bids" | "profile";

type Item = {
  key: AuctionTab;
  label: string;
  route: string;
  icon?: string;
};

const ITEMS: Item[] = [
  { key: "home", label: "Home", route: "/(tabs)" },
  { key: "auctions", label: "tab.auctions" as const, route: "/auctions", icon: "gavel" },
  {
    key: "feed",
    label: "Feed",
    route: "/auction-feed",
    icon: "play-circle-outline",
  },
  {
    key: "bids",
    label: "My Bids",
    route: "/my-bids",
    icon: "hand-coin-outline",
  },
  { key: "profile", label: "tab.profile" as const, route: "/(tabs)/profile" },
];

/**
 * Footer for auction screens only (landing + My Bids). The main app tabs
 * keep WebTabBar.
 */
export const AuctionTabBar = ({
  active,
  badge,
}: {
  active: AuctionTab;
  badge?: Partial<Record<AuctionTab, number>>;
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.nav, { paddingBottom: insets.bottom }]}>
      <View style={styles.row}>
        {ITEMS.map(item => {
          const focused = item.key === active;
          const color = focused ? "#2563EB" : "#6B7280";
          const count = badge?.[item.key] ?? 0;
          const Icon =
            item.key === "home" ? ICONS.index : item.key === "profile" ? ICONS.profile : null;
          return (
            <Pressable
              key={item.key}
              onPress={() => !focused && router.navigate(item.route as never)}
              style={({ pressed }) => [
                styles.item,
                pressed && { opacity: 0.8, transform: [{ scale: 0.92 }] },
              ]}
              accessibilityRole="button"
              accessibilityState={focused ? { selected: true } : {}}
              accessibilityLabel={item.label}
            >
              <View style={styles.iconWrap}>
                {Icon ? (
                  <Icon color={color} active={focused} />
                ) : (
                  <MaterialCommunityIcons
                    name={item.icon as never}
                    size={27}
                    color={color}
                  />
                )}
                {count > 0 && (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {count > 9 ? "9+" : count}
                    </Text>
                  </View>
                )}
              </View>
              <Text style={[styles.label, { color }]} numberOfLines={1}>
                {item.label}
              </Text>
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
    shadowOpacity: 0.06,
    elevation: 6,
  },
  row: {
    flexDirection: "row",
    alignItems: "stretch",
    justifyContent: "space-around",
    height: 60,
  },
  item: {
    flex: 1,
    minWidth: 48,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  iconWrap: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontSize: 10.5, fontWeight: "600" },
  badge: {
    position: "absolute",
    top: -2,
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
    fontSize: 11,
    fontWeight: "600",
    color: "#FFFFFF",
    lineHeight: 13,
  },
});
