import { useT, type TranslationKey } from "../../lib/i18n";
import { router } from "expo-router";
import React from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Polyline } from "react-native-svg";
import { setAuthToken } from "../../lib/api";

const BackChevron = () => (
  <Svg width={28} height={28} viewBox="0 0 24 24">
    <Polyline
      points="15 18 9 12 15 6"
      fill="none"
      stroke="#2563EB"
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const RowIcon = ({ d }: { d: string }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24">
    <Path
      d={d}
      fill="none"
      stroke="#6B6B76"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const Chevron = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24">
    <Polyline
      points="9 18 15 12 9 6"
      fill="none"
      stroke="#8A8A96"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const ICONS = {
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0",
  card: "M2 8.5A2.5 2.5 0 0 1 4.5 6h15A2.5 2.5 0 0 1 22 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 17.5zM2 10h20M6 15h4",
  help: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01",
  logout:
    "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
};

const SUPPORT_WA = "https://wa.me/237654146237";

export default function AccountSettingsScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();

  const logout = async () => {
    await setAuthToken(null);
    router.replace("/(tabs)/profile" as never);
  };

  const rows: {
    icon: keyof typeof ICONS;
    label: TranslationKey;
    sub?: TranslationKey;
    onPress?: () => void;
    danger?: boolean;
  }[] = [
    {
      icon: "bell",
      label: "acc.notifs",
      onPress: () => router.push("/notifications" as never),
    },
    {
      icon: "card",
      label: "acc.wallet_pay",
      onPress: () => router.push("/(tabs)/wallet" as never),
    },
    {
      icon: "help",
      label: "acc.help",
      sub: "acc.help_sub",
      onPress: () => Linking.openURL(SUPPORT_WA),
    },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.backRow}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.push("/account" as never))}
            style={styles.backBtn}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={t("shared.back")}
          >
            <BackChevron />
          </Pressable>
        </View>
        <Text style={styles.title}>{t("acc.settings")}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        <View style={styles.card}>
          {rows.map((r, i) => (
            <View key={t(r.label)}>
              {i > 0 && <View style={styles.divider} />}
              <Pressable style={styles.row} onPress={r.onPress}>
                <RowIcon d={ICONS[r.icon]} />
                <View style={styles.rowText}>
                  <Text style={styles.rowLabel}>{t(r.label)}</Text>
                  {r.sub ? <Text style={styles.rowSub}>{t(r.sub)}</Text> : null}
                </View>
                <Chevron />
              </Pressable>
            </View>
          ))}
        </View>

        <Pressable style={[styles.card, styles.logoutCard]} onPress={logout}>
          <RowIcon d={ICONS.logout} />
          <Text style={styles.logoutText}>{t("acc.logout")}</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: "#F5F5F7" },
  header: {
    backgroundColor: "#FFFFFF",
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    paddingBottom: 12,
  },
  backRow: { height: 44, justifyContent: "center", paddingHorizontal: 8 },
  backBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  title: {
    fontSize: 22,
    fontWeight: "600",
    color: "#1F1F23",
    textAlign: "center",
    paddingBottom: 8,
  },
  page: { padding: 16, paddingBottom: 40 },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    minHeight: 56,
    paddingHorizontal: 14,
  },
  rowText: { flex: 1 },
  rowLabel: { fontSize: 16, fontWeight: "600", color: "#1F1F23" },
  rowSub: { fontSize: 13, color: "#8A8A96", marginTop: 1 },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: "#ECECF0", marginLeft: 50 },
  logoutCard: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  logoutText: { fontSize: 16, fontWeight: "600", color: "#DC2626" },
});
