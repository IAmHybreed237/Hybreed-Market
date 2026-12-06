import { useT } from "../lib/i18n";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  getFavoriteListItems,
  getFavoriteLists,
  saveFavoriteListItems,
  saveFavoriteLists,
} from "../lib/favorite-lists";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  createAnimatedComponent,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Line, Polyline } from "react-native-svg";
import { StackTabBar } from "../components/WebTabBar";


const SheetPanel = createAnimatedComponent(View as any);

const SheetScrim = ({
  closing,
  onPress,
}: {
  closing?: boolean;
  onPress?: () => void;
}) => {
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (closing) opacity.value = withTiming(0, { duration: 220 });
  }, [closing, opacity]);
  const anim = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <SheetPanel
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: "rgba(0,0,0,0.4)" },
        anim,
      ]}
    >
      <Pressable style={StyleSheet.absoluteFill} onPress={onPress} />
    </SheetPanel>
  );
};

const SlideUpPanel = ({
  style,
  children,
  closing,
}: {
  style?: object;
  children: React.ReactNode;
  closing?: boolean;
}) => {
  const { height } = useWindowDimensions();
  const slideY = useSharedValue(height);
  useEffect(() => {
    slideY.value = withTiming(closing ? height : 0, {
      duration: closing ? 240 : 280,
      easing: closing
        ? Easing.bezier(0.5, 0, 0.75, 0)
        : Easing.bezier(0.32, 0.72, 0, 1),
    });
  }, [closing, slideY, height]);
  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: slideY.value }],
  }));
  return <SheetPanel style={[style, anim]}>{children}</SheetPanel>;
};

const BackIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="15 18 9 12 15 6"
      stroke="#1F1F23"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const RadioDot = ({ on }: { on: boolean }) => (
  <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
    <Circle
      cx={12}
      cy={12}
      r={9}
      stroke={on ? "#2563EB" : "#C9C9D1"}
      strokeWidth={2}
    />
    {on && <Circle cx={12} cy={12} r={5} fill="#2563EB" />}
  </Svg>
);

const PlusIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Line x1={12} y1={5} x2={12} y2={19} stroke="#2563EB" strokeWidth={2} strokeLinecap="round" />
    <Line x1={5} y1={12} x2={19} y2={12} stroke="#2563EB" strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

export default function AddToListScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ product?: string; products?: string }>();
  const productIds = (params.products ?? params.product ?? "")
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);

  const [lists, setLists] = useState<string[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  const [sheetOpen, setSheetOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [name, setName] = useState("");

  useEffect(() => {
    (async () => {
      const names = await getFavoriteLists();
      const map = await getFavoriteListItems();
      const c: Record<string, number> = {};
      for (const n of names) c[n] = (map[n] ?? []).length;
      setLists(names);
      setCounts(c);
    })();
  }, []);

  const openSheet = () => {
    setName("");
    setSheetOpen(true);
  };

  const closeSheet = () => {
    setClosing(true);
    setTimeout(() => {
      setSheetOpen(false);
      setClosing(false);
    }, 260);
  };

  const createList = () => {
    const n = name.trim();
    if (!n || lists == null) return;
    const next = [...lists, n];
    setLists(next);
    setCounts(c => ({ ...c, [n]: 0 }));
    setSelected(n);
    void saveFavoriteLists(next);
    closeSheet();
  };

  const confirm = async () => {
    if (!selected || !productIds.length || added) return;
    setAdded(true);
    try {
      const map = await getFavoriteListItems();
      const arr = map[selected] ?? [];
      const next = [...arr];
      for (const id of productIds) {
        if (!next.includes(id)) next.push(id);
      }
      map[selected] = next;
      await saveFavoriteListItems(map);
    } catch {
    }
    router.back();
  };

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerRow}>
          <Pressable
            style={styles.headerBtn}
            onPress={() =>
              router.canGoBack() ? router.back() : router.push("/(tabs)/favorites" as never)
            }
            hitSlop={6}
          >
            <BackIcon />
          </Pressable>
          <View style={styles.headerTitleAbs} pointerEvents="none">
            <Text style={styles.title}>{t("al.add_to_list")}</Text>
          </View>
          <View style={styles.headerSpacer} />
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {lists == null ? (
          <Text style={styles.loading}>{t("al.loading")}</Text>
        ) : (
          <>
            {lists.map(n => {
              const isSel = selected === n;
              return (
                <Pressable
                  key={n}
                  style={[styles.listCard, isSel && styles.listCardSel]}
                  onPress={() => setSelected(n)}
                >
                  <View style={styles.listCardBody}>
                    <Text style={styles.listCardName} numberOfLines={1}>
                      {n}
                    </Text>
                    <Text style={styles.listCardCount}>
                      {counts[n] ?? 0} item{(counts[n] ?? 0) === 1 ? "" : "s"}
                    </Text>
                  </View>
                  <RadioDot on={isSel} />
                </Pressable>
              );
            })}
            <Pressable style={styles.newListBtn} onPress={openSheet}>
              <PlusIcon />
              <Text style={styles.newListText}>{t("al.create_new_list")}</Text>
            </Pressable>
          </>
        )}
        <View style={{ height: insets.bottom + 90 }} />
      </ScrollView>

      {/* bottom action bar — sits above the tab bar */}
      <View style={styles.actionBar}>
        <Pressable
          style={[styles.confirmBtn, !selected && { opacity: 0.45 }]}
          disabled={!selected || added}
          onPress={() => void confirm()}
        >
          <Text style={styles.confirmText}>
            {added ? "Added" : t("al.add_to_list")}
          </Text>
        </Pressable>
      </View>

      <StackTabBar />

      {/* create-list sheet */}
      <Modal
        visible={sheetOpen}
        transparent
        animationType="none"
        onRequestClose={closeSheet}
      >
        <KeyboardAvoidingView
          style={styles.sheetWrap}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <SheetScrim closing={closing} onPress={closeSheet} />
          <SlideUpPanel
            closing={closing}
            style={[styles.sheet, { paddingBottom: insets.bottom + 2 }]}
          >
            <View style={styles.sheetHandleWrap}>
              <View style={styles.sheetHandle} />
            </View>
            <Text style={styles.sheetTitle}>{t("al.choose_a_name")}</Text>
            <TextInput
              style={styles.sheetInput}
              placeholder={t("al.list_name")}
              placeholderTextColor="#8A8A96"
              value={name}
              onChangeText={setName}
              autoFocus
              autoCapitalize="sentences"
              returnKeyType="done"
              onSubmitEditing={createList}
            />
            <Pressable
              style={[styles.sheetBtn, !name.trim() && { opacity: 0.45 }]}
              disabled={!name.trim()}
              onPress={createList}
            >
              <Text style={styles.sheetBtnText}>{t("al.create_list")}</Text>
            </Pressable>
          </SlideUpPanel>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F5F5F7" },
  header: {
    paddingHorizontal: 12,
    paddingBottom: 14,
    backgroundColor: "#FFFFFF",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    gap: 12,
  },
  headerRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  headerBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitleAbs: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  headerSpacer: { width: 40 },
  title: { fontSize: 20, fontWeight: "500", color: "#1F1F23" },
  scroll: { flex: 1, backgroundColor: "#F5F5F7" },
  content: {
    flexGrow: 1,
    paddingTop: 8,
    paddingHorizontal: 12,
    backgroundColor: "#F5F5F7",
    gap: 8,
  },
  loading: { textAlign: "center", color: "#8A8A96", marginTop: 40 },
  listCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "transparent",
    paddingHorizontal: 20,
    paddingVertical: 26,
    marginHorizontal: -12,
  },
  listCardSel: {
    borderColor: "#2563EB",
    backgroundColor: "#EFF6FF",
  },
  listCardBody: { flex: 1 },
  listCardName: { fontSize: 17, fontWeight: "600", color: "#1F1F23" },
  listCardCount: { fontSize: 14, color: "#8A8A96", marginTop: 3 },
  newListBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: "#D4D4DB",
    borderStyle: "dashed",
    paddingVertical: 18,
    marginTop: 4,
    marginHorizontal: -12,
  },
  newListText: { fontSize: 15, fontWeight: "600", color: "#2563EB" },
  actionBar: {
    backgroundColor: "#FFFFFF",
    borderTopWidth: 1,
    borderTopColor: "rgba(0,0,0,0.08)",
    paddingHorizontal: 12,
    paddingTop: 12,
    paddingBottom: 12,
  },
  confirmBtn: {
    height: 48,
    borderRadius: 14,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  confirmText: { fontSize: 16, fontWeight: "600", color: "#FFFFFF" },
  sheetWrap: { flex: 1, justifyContent: "flex-end" },
  sheetHandleWrap: { alignItems: "center", paddingVertical: 8 },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D4D4DB",
  },
  sheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 14,
    paddingTop: 8,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F1F23",
    marginTop: 6,
  },
  sheetInput: {
    marginTop: 8,
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#2563EB",
    paddingHorizontal: 14,
    fontSize: 16,
    color: "#1F1F23",
  },
  sheetBtn: {
    marginTop: 14,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  sheetBtnText: { fontSize: 16, fontWeight: "600", color: "#FFFFFF" },
});
