import { useT, type TranslationKey } from "../../lib/i18n";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Polyline } from "react-native-svg";
import { SkeletonBox } from "../../components/Skeleton";
import { setAuthToken } from "../../lib/api";
import {
  getCustomer,
  getCustomerName,
  type Customer,
} from "../../lib/data";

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

const UserSilhouette = () => (
  <Svg width={40} height={40} viewBox="0 0 24 24">
    <Path
      d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"
      fill="none"
      stroke="#8A8A96"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <Circle cx={12} cy={7} r={4} fill="none" stroke="#8A8A96" strokeWidth={1.6} />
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

const ICONS = {
  user: "M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z",
  phone:
    "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z",
  mail: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM22 6l-10 7L2 6",
  logout:
    "M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9",
};

export default function AccountDetailsScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCustomer().then(c => {
      setCustomer(c);
      setLoading(false);
    });
  }, []);

  const name = getCustomerName(customer);
  const phone =
    customer?.phone ??
    (typeof customer?.metadata?.whatsapp === "string"
      ? (customer.metadata.whatsapp as string)
      : null);
  const email = customer?.email ?? null;

  const rows: { icon: keyof typeof ICONS; label: TranslationKey; value: string | null }[] = [
    { icon: "user", label: "acc.full_name", value: name !== "Guest" ? name : null },
    { icon: "phone", label: "acc.phone", value: phone },
    { icon: "mail", label: "acc.email", value: email },
  ];

  const logout = async () => {
    await setAuthToken(null);
    router.replace("/(tabs)/profile" as never);
  };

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
        <Text style={styles.title}>{t("acc.details")}</Text>
      </View>

      <ScrollView contentContainerStyle={styles.page} showsVerticalScrollIndicator={false}>
        <View style={styles.avatarWrap}>
          <View style={styles.avatar}>
            <UserSilhouette />
          </View>
        </View>

        <View style={styles.card}>
          {rows.map((r, i) => (
            <View key={t(r.label)}>
              {i > 0 && <View style={styles.divider} />}
              <View style={styles.row}>
                <RowIcon d={ICONS[r.icon]} />
                <Text style={styles.rowLabel}>{t(r.label)}</Text>
                {loading ? (
                  <SkeletonBox
                    style={{ flex: 1, height: 15, alignSelf: "center" }}
                  />
                ) : (
                  <Text style={styles.rowValue} numberOfLines={1}>
                    {r.value ?? t("acc.not_provided")}
                  </Text>
                )}
              </View>
            </View>
          ))}
        </View>

        {customer && (
          <Pressable style={[styles.card, styles.logoutCard]} onPress={logout}>
            <RowIcon d={ICONS.logout} />
            <Text style={styles.logoutText}>{t("acc.logout")}</Text>
          </Pressable>
        )}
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
  avatarWrap: { alignItems: "center", marginBottom: 16 },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: "#F0F0F3",
    alignItems: "center",
    justifyContent: "center",
  },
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
    minHeight: 52,
    paddingHorizontal: 14,
  },
  rowLabel: { fontSize: 15, color: "#6B6B76", width: 120 },
  rowValue: { flex: 1, fontSize: 15, fontWeight: "600", color: "#1F1F23", textAlign: "right" },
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
