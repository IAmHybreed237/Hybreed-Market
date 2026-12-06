import { useT } from "../lib/i18n";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { theme } from "../theme";

const styles_list = [
  { id: 1, name: "LUXURY" },
  { id: 2, name: "VINTAGE" },
  { id: 3, name: "CASUAL" },
  { id: 4, name: "STREETWEAR" },
  { id: 5, name: "Y2K" },
];

export const ShopByStyle = () => {
  const t = useT();
  return (
  <View style={wrap.container}>
    <Text style={wrap.heading}>{t("style.title")}</Text>
    <View style={wrap.box}>
      {styles_list.map(s => (
        <Pressable
          key={s.id}
          style={wrap.row}
          onPress={() => router.push("/(tabs)/catalog")}
        >
          <Text style={wrap.name}>{s.name}</Text>
          <Ionicons name="arrow-forward" size={18} color={theme.colors.text} />
        </Pressable>
      ))}
    </View>
  </View>
  );
};

const wrap = StyleSheet.create({
  container: { paddingHorizontal: 12, marginTop: 24 },
  heading: {
    fontSize: 20,
    fontWeight: "800",
    color: theme.colors.text,
    marginBottom: 20,
    letterSpacing: 0.3,
  },
  box: {
    borderWidth: 1,
    borderColor: theme.colors.neutral[200],
    borderRadius: 4,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.colors.neutral[100],
  },
  name: { fontSize: 22, fontWeight: "800", color: theme.colors.text, letterSpacing: 0.5 },
});
