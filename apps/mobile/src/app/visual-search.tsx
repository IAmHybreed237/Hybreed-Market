import { useT } from "../lib/i18n";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import { StatusBar } from "expo-status-bar";
import React, { useCallback, useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MobileProductCard } from "../components/MobileProductCard";
import { SkeletonBox } from "../components/Skeleton";
import { searchProductsByImage, type Product } from "../lib/data";
import { getPendingSearchImage } from "../lib/imageSearch";
import { theme } from "../theme";

type State =
  | { status: "loading" }
  | { status: "done"; products: Product[] }
  | { status: "error" };

export default function VisualSearchScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cardW = (width - 24 - 4) / 2;

  const [image] = useState(() => getPendingSearchImage());
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!image) return;
    let alive = true;
    searchProductsByImage(image)
      .then(products => alive && setState({ status: "done", products }))
      .catch(() => alive && setState({ status: "error" }));
    return () => {
      alive = false;
    };
  }, [image, attempt]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt(a => a + 1);
  }, []);

  const body = !image ? (
    <Message
      icon="image-search-outline"
      title={t("vs.no_photo_selected")}
      sub={t("vs.take_or_choose_a_photo_to_")}
      cta={t("vs.choose_photo")}
      onPress={() => {
        router.replace("/image-search");
      }}
    />
  ) : state.status === "loading" ? (
    <View style={styles.grid}>
      {[0, 1, 2, 3].map(i => (
        <View key={i} style={{ width: cardW, gap: 8 }}>
          <SkeletonBox style={{ width: cardW, height: cardW, borderRadius: 12 }} />
          <SkeletonBox style={{ width: "80%", height: 13 }} />
          <SkeletonBox style={{ width: "50%", height: 15 }} />
        </View>
      ))}
    </View>
  ) : state.status === "error" ? (
    <Message
      icon="wifi-alert"
      title={t("vs.couldn_t_search_this_photo")}
      sub={t("vs.check_your_connection_and_")}
      cta={t("vs.try_again")}
      onPress={retry}
    />
  ) : state.products.length === 0 ? (
    <Message
      icon="magnify-close"
      title={t("vs.no_similar_items_found")}
      sub={t("vs.try_a_clearer_photo_with_t")}
      cta={t("vs.try_another_photo")}
      onPress={() => {
        router.replace("/image-search");
      }}
    />
  ) : (
    <>
      <Text style={styles.count}>
        {state.products.length} similar item
        {state.products.length === 1 ? "" : "s"}
      </Text>
      <View style={styles.grid}>
        {state.products.map(p => (
          <MobileProductCard key={p.id} product={p} cardWidth={cardW} />
        ))}
      </View>
    </>
  );

  return (
    <View style={styles.page}>
      <StatusBar style="dark" />
      <View style={[styles.header, { paddingTop: insets.top + 2 }]}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)"))}
          hitSlop={8}
          style={styles.headerBtn}
          accessibilityLabel={t("vs.back")}
        >
          <MaterialCommunityIcons name="chevron-left" size={30} color={theme.colors.text} />
        </Pressable>
        <Text style={styles.headerTitle}>{t("vs.search_by_photo")}</Text>
        <View style={styles.headerBtn} />
      </View>

      <ScrollView
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        showsVerticalScrollIndicator={false}
      >
        {image ? (
          <View style={styles.preview}>
            <Image
              source={{ uri: `data:image/jpeg;base64,${image}` }}
              style={styles.previewImg}
              contentFit="cover"
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.previewTitle}>{t("vs.your_photo")}</Text>
              <Text style={styles.previewSub}>
                {t("vs.showing_items_that_look_si")}
              </Text>
            </View>
            <Pressable
              style={styles.changeBtn}
              onPress={() => router.replace("/image-search")}
            >
              <Text style={styles.changeText}>{t("vs.change")}</Text>
            </Pressable>
          </View>
        ) : null}
        {body}
      </ScrollView>
    </View>
  );
}

const Message = ({
  icon,
  title,
  sub,
  cta,
  onPress,
}: {
  icon: React.ComponentProps<typeof MaterialCommunityIcons>["name"];
  title: string;
  sub: string;
  cta: string;
  onPress: () => void;
}) => (
  <View style={styles.msg}>
    <MaterialCommunityIcons name={icon} size={48} color="#B4B4BE" />
    <Text style={styles.msgTitle}>{title}</Text>
    <Text style={styles.msgSub}>{sub}</Text>
    <Pressable style={styles.cta} onPress={onPress}>
      <Text style={styles.ctaText}>{cta}</Text>
    </Pressable>
  </View>
);

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: theme.colors.backgroundSecondary },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingBottom: 8,
    backgroundColor: theme.colors.background,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
  },
  headerBtn: { width: 40, height: 38, alignItems: "center", justifyContent: "center" },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "700",
    color: theme.colors.text,
  },
  preview: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    margin: 12,
    padding: 10,
    backgroundColor: "#fff",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  previewImg: { width: 56, height: 56, borderRadius: 10 },
  previewTitle: { fontSize: 14, fontWeight: "700", color: theme.colors.text },
  previewSub: { fontSize: 12, color: "#8A8A96", marginTop: 2 },
  changeBtn: {
    paddingHorizontal: 14,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(37,99,235,0.1)",
    alignItems: "center",
    justifyContent: "center",
  },
  changeText: { color: theme.colors.primary, fontSize: 13, fontWeight: "700" },
  count: {
    paddingHorizontal: 12,
    marginBottom: 10,
    fontSize: 14,
    fontWeight: "600",
    color: theme.colors.text,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 4,
    rowGap: 24,
    paddingHorizontal: 12,
  },
  msg: { alignItems: "center", gap: 8, paddingHorizontal: 32, paddingTop: 48 },
  msgTitle: { fontSize: 16, fontWeight: "700", color: "#111", marginTop: 8 },
  msgSub: { fontSize: 13, color: "#8A8A96", textAlign: "center" },
  cta: {
    marginTop: 14,
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 26,
    paddingVertical: 11,
    borderRadius: 20,
  },
  ctaText: { color: "#fff", fontSize: 14, fontWeight: "700" },
});
