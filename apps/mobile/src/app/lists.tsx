import { Image } from "expo-image";
import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useState } from "react";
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
import Svg, { Path, Polyline } from "react-native-svg";
import {
  getFavoriteListItems,
  getFavoriteLists,
  saveFavoriteListItems,
  saveFavoriteLists,
} from "../lib/favorite-lists";
import { useT } from "../lib/i18n";
import { StackTabBar } from "../components/WebTabBar";

const SheetPanel = createAnimatedComponent(View as any);

const emptyImg = require("../../assets/img/list-empty.png");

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

const DotsIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 5.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm0 8a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zm0 8a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z"
      fill="#1F1F23"
    />
  </Svg>
);

const PencilIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Path
      d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"
      stroke="#1F1F23"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const TrashIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Path
      d="M3 6h18M8 6V4a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14z"
      stroke="#E5484D"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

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

export default function ListsScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [lists, setLists] = useState<string[] | null>(null);
  const [counts, setCounts] = useState<Record<string, number>>({});

  // action sheet for one list; stage "confirm" turns it into a delete confirm
  const [action, setAction] = useState<{
    name: string;
    closing: boolean;
    stage: "menu" | "confirm";
  } | null>(null);

  const [rename, setRename] = useState<{
    from: string;
    closing: boolean;
  } | null>(null);
  const [renameText, setRenameText] = useState("");

  const load = useCallback(async () => {
    const [names, items] = await Promise.all([
      getFavoriteLists(),
      getFavoriteListItems(),
    ]);
    setLists(names);
    const next: Record<string, number> = {};
    for (const n of names) next[n] = items[n]?.length ?? 0;
    setCounts(next);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const closeAction = (then?: () => void) => {
    setAction(a => (a ? { ...a, closing: true } : a));
    setTimeout(() => {
      setAction(null);
      then?.();
    }, 260);
  };

  const openRename = (name: string) => {
    setRenameText(name);
    setRename({ from: name, closing: false });
  };

  const closeRename = () => {
    setRename(r => (r ? { ...r, closing: true } : r));
    setTimeout(() => setRename(null), 260);
  };

  const doRename = async () => {
    if (!rename) return;
    const to = renameText.trim();
    const from = rename.from;
    if (!to || to === from || (lists ?? []).includes(to)) {
      closeRename();
      return;
    }
    const next = (lists ?? []).map(n => (n === from ? to : n));
    setLists(next);
    void saveFavoriteLists(next);
    // carry the items over to the new key so nothing is lost
    const items = await getFavoriteListItems();
    if (items[from]) {
      items[to] = items[from];
      delete items[from];
      void saveFavoriteListItems(items);
    }
    closeRename();
  };

  const doDelete = async (name: string) => {
    const next = (lists ?? []).filter(n => n !== name);
    setLists(next);
    void saveFavoriteLists(next);
    const items = await getFavoriteListItems();
    if (items[name]) {
      delete items[name];
      void saveFavoriteListItems(items);
    }
  };

  return (
    <View style={styles.page}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <View style={styles.headerRow}>
          <Pressable
            style={styles.headerBtn}
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.push("/(tabs)/favorites" as never)
            }
            hitSlop={6}
          >
            <BackIcon />
          </Pressable>
          <View style={styles.headerTitleAbs} pointerEvents="none">
            <Text style={styles.title} numberOfLines={1}>
              {t("li.title")}
            </Text>
          </View>
          <View style={styles.headerSpacer} />
        </View>
      </View>

      {lists != null && lists.length === 0 ? (
        <View style={styles.center}>
          <Image
            source={emptyImg}
            style={styles.emptyImg}
            contentFit="contain"
          />
          <Text style={styles.emptyTitle}>{t("li.empty_title")}</Text>
          <Text style={styles.emptySub}>
            {t("li.empty_sub")}
          </Text>
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          {(lists ?? []).map(name => (
            <Pressable
              key={name}
              style={styles.listCard}
              onPress={() =>
                router.push(`/list/${encodeURIComponent(name)}` as never)
              }
            >
              <View style={styles.listText}>
                <Text style={styles.listName} numberOfLines={1}>
                  {name}
                </Text>
                <Text style={styles.listCount}>
                  {counts[name] ?? 0} {(counts[name] ?? 0) === 1 ? t("li.item_one") : t("li.item_many")}
                </Text>
              </View>
              <Pressable
                hitSlop={10}
                style={styles.dotsBtn}
                onPress={() =>
                  setAction({ name, closing: false, stage: "menu" })
                }
              >
                <DotsIcon />
              </Pressable>
            </Pressable>
          ))}
          <View style={{ height: insets.bottom + 24 }} />
        </ScrollView>
      )}

      {/* per-list action sheet — menu or delete confirm */}
      <Modal
        visible={action != null}
        transparent
        animationType="none"
        onRequestClose={() => closeAction()}
      >
        <KeyboardAvoidingView
          style={styles.sheetWrap}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <SheetScrim
            closing={action?.closing}
            onPress={() => closeAction()}
          />
          <SlideUpPanel
            closing={action?.closing}
            style={[styles.sheet, { paddingBottom: insets.bottom + 8 }]}
          >
            <View style={styles.sheetHandleWrap}>
              <View style={styles.sheetHandle} />
            </View>
            {action?.stage === "menu" ? (
              <>
                <Pressable
                  style={styles.sheetRow}
                  onPress={() => closeAction(() => openRename(action.name))}
                >
                  <PencilIcon />
                  <Text style={styles.sheetRowText}>{t("li.rename")}</Text>
                </Pressable>
                <Pressable
                  style={styles.sheetRow}
                  onPress={() =>
                    setAction(a => (a ? { ...a, stage: "confirm" } : a))
                  }
                >
                  <TrashIcon />
                  <Text style={[styles.sheetRowText, { color: "#E5484D" }]}>
                    {t("li.delete")}
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.confirmTitle}>
                  {t("li.delete_confirm", { name: action?.name ?? "" })}
                </Text>
                <Text style={styles.confirmSub}>
                  {t("li.delete_sub")}
                </Text>
                <Pressable
                  style={styles.deleteBtn}
                  onPress={() => {
                    const name = action?.name;
                    closeAction(() => {
                      if (name) void doDelete(name);
                    });
                  }}
                >
                  <Text style={styles.deleteBtnText}>{t("li.delete_btn")}</Text>
                </Pressable>
                <Pressable
                  style={styles.cancelBtn}
                  onPress={() => closeAction()}
                >
                  <Text style={styles.cancelBtnText}>{t("shared.cancel")}</Text>
                </Pressable>
              </>
            )}
          </SlideUpPanel>
        </KeyboardAvoidingView>
      </Modal>

      {/* rename sheet — same shape as the create-list sheet */}
      <Modal
        visible={rename != null}
        transparent
        animationType="none"
        onRequestClose={closeRename}
      >
        <KeyboardAvoidingView
          style={styles.sheetWrap}
          behavior={Platform.OS === "ios" ? "padding" : "height"}
        >
          <SheetScrim closing={rename?.closing} onPress={closeRename} />
          <SlideUpPanel
            closing={rename?.closing}
            style={[styles.sheet, { paddingBottom: insets.bottom + 2 }]}
          >
            <View style={styles.sheetHandleWrap}>
              <View style={styles.sheetHandle} />
            </View>
            <Text style={styles.renameTitle}>{t("li.rename")}</Text>
            <TextInput
              style={styles.listInput}
              placeholder={t("li.list_name")}
              placeholderTextColor="#8A8A96"
              value={renameText}
              onChangeText={setRenameText}
              autoFocus
              autoCapitalize="sentences"
              returnKeyType="done"
              onSubmitEditing={() => void doRename()}
            />
            <Pressable
              style={[
                styles.saveBtn,
                !renameText.trim() && { opacity: 0.45 },
              ]}
              disabled={!renameText.trim()}
              onPress={() => void doRename()}
            >
              <Text style={styles.saveBtnText}>{t("shared.save")}</Text>
            </Pressable>
          </SlideUpPanel>
        </KeyboardAvoidingView>
      </Modal>
      <StackTabBar />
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
  scroll: { flex: 1 },
  content: { paddingHorizontal: 12, paddingTop: 12, paddingBottom: 110 },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 32,
  },
  emptyImg: { width: 110, height: 90 },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F1F23",
    marginTop: 12,
  },
  emptySub: {
    fontSize: 14,
    color: "#8A8A96",
    textAlign: "center",
    marginTop: 6,
    lineHeight: 20,
  },
  listCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    paddingVertical: 16,
    paddingLeft: 16,
    paddingRight: 8,
    marginBottom: 8,
  },
  listText: { flex: 1, marginRight: 8 },
  listName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1F1F23",
    letterSpacing: -0.2,
  },
  listCount: { fontSize: 13, color: "#8A8A96", marginTop: 2 },
  dotsBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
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
  sheetRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
  },
  sheetRowText: { fontSize: 15, fontWeight: "500", color: "#1F1F23" },
  confirmTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F1F23",
    marginTop: 4,
  },
  confirmSub: {
    fontSize: 14,
    color: "#8A8A96",
    lineHeight: 20,
    marginTop: 6,
  },
  deleteBtn: {
    marginTop: 16,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#E5484D",
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtnText: { fontSize: 16, fontWeight: "600", color: "#FFFFFF" },
  cancelBtn: {
    marginTop: 8,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#F0F0F3",
    alignItems: "center",
    justifyContent: "center",
  },
  cancelBtnText: { fontSize: 16, fontWeight: "600", color: "#1F1F23" },
  renameTitle: { fontSize: 18, fontWeight: "600", color: "#1F1F23" },
  listInput: {
    marginTop: 8,
    height: 56,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#2563EB",
    paddingHorizontal: 14,
    fontSize: 16,
    color: "#1F1F23",
  },
  saveBtn: {
    marginTop: 14,
    height: 48,
    borderRadius: 14,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  saveBtnText: { fontSize: 16, fontWeight: "600", color: "#FFFFFF" },
});
