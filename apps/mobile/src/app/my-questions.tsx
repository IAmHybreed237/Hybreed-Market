import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Polyline } from "react-native-svg";
import {
  createAnimatedComponent,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { SkeletonBox } from "../components/Skeleton";
import { StackTabBar } from "../components/WebTabBar";
import {
  answerSellerQuestion,
  listSellerQuestions,
  mediaAsset,
  type SellerQuestion,
} from "../lib/data";
import { gt, useT } from "../lib/i18n";

const C = {
  bg: "#F5F5F7",
  card: "#FFFFFF",
  text: "#1F1F23",
  muted: "#8A8A96",
  tile: "#F0F0F3",
  border: "#E4E4EA",
  blue: "#2563EB",
  green: "#16A34A",
  amber: "#B45309",
  red: "#DC2626",
};

const BackIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
    <Polyline
      points="15 18 9 12 15 6"
      stroke={C.muted}
      strokeWidth={2.4}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const QuestionIcon = () => (
  <Svg width={26} height={26} viewBox="0 0 24 24" stroke={C.muted}>
    <Path
      d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"
      fill="none"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const ProductGlyph = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24" stroke={C.muted}>
    <Path
      d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82zM7 7h.01"
      fill="none"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const Chevron = () => (
  <Svg width={16} height={16} viewBox="0 0 24 24" stroke={C.muted}>
    <Polyline
      points="9 18 15 12 9 6"
      fill="none"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const timeAgo = (iso?: string) => {
  if (!iso) return "";
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  const d = new Date(iso);
  return `${String(d.getDate()).padStart(2, "0")}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getFullYear()).slice(-2)}`;
};

const { height: SCREEN_H } = Dimensions.get("window");
const SheetPanel = createAnimatedComponent(View as any);

/** Same convention as the other sheets: static backdrop, panel slides up. */
const SlideSheet = ({
  style,
  children,
}: {
  style?: object;
  children: React.ReactNode;
}) => {
  const slideY = useSharedValue(SCREEN_H);
  useEffect(() => {
    slideY.value = withTiming(0, {
      duration: 280,
      easing: Easing.bezier(0.32, 0.72, 0, 1),
    });
  }, [slideY]);
  const anim = useAnimatedStyle(() => ({
    transform: [{ translateY: slideY.value }],
  }));
  return <SheetPanel style={[style, anim]}>{children}</SheetPanel>;
};

export default function MyQuestions() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const [questions, setQuestions] = useState<SellerQuestion[] | null>(null);
  const [tab, setTab] = useState<"pending" | "answered">("pending");
  const [refreshing, setRefreshing] = useState(false);

  const [selected, setSelected] = useState<SellerQuestion | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = async (refresh = false) => {
    if (refresh) setRefreshing(true);
    const list = await listSellerQuestions();
    setQuestions(list);
    setRefreshing(false);
  };

  useEffect(() => {
    let alive = true;
    listSellerQuestions().then(list => {
      if (alive) setQuestions(list);
    });
    return () => {
      alive = false;
    };
  }, []);

  const pending = (questions ?? []).filter(q => q.status === "pending");
  const answered = (questions ?? []).filter(q => q.status === "answered");
  const shown = tab === "pending" ? pending : answered;

  const open = (q: SellerQuestion) => {
    setSelected(q);
    setDraft("");
    setError(null);
  };

  const send = async () => {
    if (!selected || busy || draft.trim().length < 2) return;
    setBusy(true);
    setError(null);
    const res = await answerSellerQuestion(selected.id, draft.trim());
    setBusy(false);
    if (res.ok && res.question) {
      setQuestions(
        (questions ?? []).map(q =>
          q.id === selected.id ? { ...q, ...res.question } : q,
        ),
      );
      setSelected(null);
    } else {
      setError(res.message ?? gt("mq.send_fail"));
    }
  };

  const renderRow = (q: SellerQuestion) => (
    <Pressable key={q.id} style={styles.row} onPress={() => open(q)}>
      <View style={styles.thumbWrap}>
        {q.product_thumbnail ? (
          <Image
            source={{ uri: mediaAsset(q.product_thumbnail, "thumb") }}
            style={styles.thumb}
          />
        ) : (
          <ProductGlyph />
        )}
      </View>
      <View style={styles.rowText}>
        {q.product_title ? (
          <Text style={styles.productTitle} numberOfLines={1}>
            {q.product_title}
          </Text>
        ) : null}
        <Text style={styles.body} numberOfLines={2}>
          {q.body}
        </Text>
        <View style={styles.metaRow}>
          <Text style={styles.meta} numberOfLines={1}>
            {q.author_name} · {timeAgo(q.created_at)}
          </Text>
          <View
            style={[
              styles.chip,
              {
                backgroundColor:
                  q.status === "pending" ? `${C.amber}1A` : `${C.green}1A`,
              },
            ]}
          >
            <Text
              style={[
                styles.chipText,
                { color: q.status === "pending" ? C.amber : C.green },
              ]}
            >
              {q.status === "pending" ? gt("mq.waiting") : gt("mq.answered")}
            </Text>
          </View>
        </View>
      </View>
      <Chevron />
    </Pressable>
  );

  return (
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={[styles.headerBar, { paddingTop: insets.top }]}>
        <View style={styles.topBar}>
          <Pressable
            style={styles.backBtn}
            onPress={() =>
              router.canGoBack() ? router.back() : router.push("/(tabs)" as never)
            }
            hitSlop={8}
          >
            <BackIcon />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {t("mq.title")}
          </Text>
          <View style={styles.backBtn} />
        </View>
        <View style={styles.tabs}>
          {(
            [
              ["pending", t("mq.needs_reply", { count: pending.length })],
              ["answered", t("mq.answered_tab", { count: answered.length })],
            ] as const
          ).map(([key, label]) => (
            <Pressable
              key={key}
              style={[styles.tab, tab === key && styles.tabActive]}
              onPress={() => setTab(key)}
            >
              <Text
                style={[styles.tabText, tab === key && styles.tabTextActive]}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {questions === null ? (
        <View style={styles.list}>
          {[0, 1, 2].map(i => (
            <View key={i} style={styles.row}>
              <SkeletonBox style={{ width: 52, height: 52, borderRadius: 12 }} />
              <View style={styles.rowText}>
                <SkeletonBox style={{ width: 130, height: 12 }} />
                <SkeletonBox
                  style={{ width: "90%", height: 14, marginTop: 8 }}
                />
                <SkeletonBox
                  style={{ width: 110, height: 12, marginTop: 8 }}
                />
              </View>
            </View>
          ))}
        </View>
      ) : shown.length === 0 ? (
        <ScrollView
          contentContainerStyle={styles.emptyWrap}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load(true)}
              tintColor={C.blue}
            />
          }
        >
          <QuestionIcon />
          <Text style={styles.emptyTitle}>
            {tab === "pending" ? t("mq.empty_pending") : t("mq.empty_answered")}
          </Text>
          <Text style={styles.emptySub}>
            {tab === "pending"
              ? t("mq.empty_pending_sub")
              : t("mq.empty_answered_sub")}
          </Text>
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={styles.list}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => load(true)}
              tintColor={C.blue}
            />
          }
        >
          {shown.map(renderRow)}
        </ScrollView>
      )}

      <StackTabBar />

      {/* question detail + composer */}
      <Modal
        visible={!!selected}
        transparent
        animationType="none"
        onRequestClose={() => {
          if (!busy) setSelected(null);
        }}
      >
        <KeyboardAvoidingView
          style={styles.sheetWrap}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable
            style={styles.sheetBg}
            onPress={() => !busy && setSelected(null)}
          />
          {selected && (
            <SlideSheet
              style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}
            >
              <View style={styles.sheetHandle} />
              <View style={styles.sheetProduct}>
                <View style={styles.thumbWrap}>
                  {selected.product_thumbnail ? (
                    <Image
                      source={{
                        uri: mediaAsset(selected.product_thumbnail, "thumb"),
                      }}
                      style={styles.thumb}
                    />
                  ) : (
                    <ProductGlyph />
                  )}
                </View>
                <Text style={styles.sheetProductTitle} numberOfLines={2}>
                  {selected.product_title ?? t("mq.product_fallback")}
                </Text>
              </View>

              <View style={styles.qCard}>
                <Text style={styles.qMeta}>
                  {selected.author_name} · {timeAgo(selected.created_at)}
                </Text>
                <Text style={styles.qBody}>{selected.body}</Text>
              </View>

              {selected.status === "answered" ? (
                <View style={styles.aCard}>
                  <Text style={styles.aLabel}>{t("mq.your_answer")}</Text>
                  <Text style={styles.aBody}>{selected.answer}</Text>
                </View>
              ) : (
                <>
                  <TextInput
                    style={styles.input}
                    value={draft}
                    onChangeText={setDraft}
                    placeholder={t("mq.answer_ph")}
                    placeholderTextColor={C.muted}
                    multiline
                    maxLength={2000}
                    autoFocus
                  />
                  <Text style={styles.hint} numberOfLines={2}>
                    Keep it in the app — answers can’t include phone numbers,
                    emails, links or social handles.
                  </Text>
                  {error ? <Text style={styles.error}>{error}</Text> : null}
                  <Pressable
                    style={[
                      styles.sendBtn,
                      (draft.trim().length < 2 || busy) && { opacity: 0.5 },
                    ]}
                    onPress={send}
                    disabled={draft.trim().length < 2 || busy}
                  >
                    <Text style={styles.sendBtnText}>
                      {busy ? t("mq.sending") : t("mq.send")}
                    </Text>
                  </Pressable>
                </>
              )}
            </SlideSheet>
          )}
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  headerBar: {
    backgroundColor: C.card,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 17,
    fontWeight: "600",
    color: C.text,
  },
  tabs: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: C.tile,
  },
  tabActive: { backgroundColor: C.text },
  tabText: { fontSize: 13, fontWeight: "700", color: C.muted },
  tabTextActive: { color: "#fff" },
  list: { padding: 12, gap: 10, paddingBottom: 24 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 12,
  },
  thumbWrap: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: C.tile,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumb: { width: 52, height: 52 },
  rowText: { flex: 1, minWidth: 0 },
  productTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: C.muted,
    marginBottom: 2,
  },
  body: { fontSize: 14, fontWeight: "600", color: C.text, lineHeight: 19 },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
  },
  meta: { flex: 1, fontSize: 12, color: C.muted },
  chip: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  chipText: { fontSize: 11, fontWeight: "700" },
  emptyWrap: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    gap: 8,
  },
  emptyTitle: { fontSize: 17, fontWeight: "800", color: C.text, marginTop: 6 },
  emptySub: {
    fontSize: 13,
    color: C.muted,
    textAlign: "center",
    lineHeight: 19,
  },
  sheetWrap: { flex: 1 },
  sheetBg: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: C.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 16,
    maxHeight: SCREEN_H * 0.85,
  },
  sheetHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: C.border,
    alignSelf: "center",
    marginBottom: 12,
  },
  sheetProduct: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  sheetProductTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: "700",
    color: C.text,
  },
  qCard: {
    backgroundColor: C.tile,
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  qMeta: { fontSize: 12, color: C.muted, marginBottom: 4 },
  qBody: { fontSize: 15, color: C.text, lineHeight: 21 },
  aCard: {
    backgroundColor: `${C.green}12`,
    borderRadius: 14,
    padding: 12,
  },
  aLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: C.green,
    marginBottom: 4,
  },
  aBody: { fontSize: 15, color: C.text, lineHeight: 21 },
  input: {
    backgroundColor: C.tile,
    borderRadius: 14,
    padding: 12,
    minHeight: 90,
    fontSize: 15,
    color: C.text,
    textAlignVertical: "top",
  },
  hint: { fontSize: 12, color: C.muted, marginTop: 8, lineHeight: 17 },
  error: {
    fontSize: 13,
    color: C.red,
    marginTop: 8,
    lineHeight: 18,
    fontWeight: "600",
  },
  sendBtn: {
    backgroundColor: C.blue,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 12,
  },
  sendBtnText: { fontSize: 15, fontWeight: "800", color: "#fff" },
});
