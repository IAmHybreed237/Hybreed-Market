import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Polyline } from "react-native-svg";
import {
  createAnimatedComponent,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { SkeletonBox } from "../../../../../components/Skeleton";
import { WhatsAppGate } from "../../../../../components/WhatsAppGate";
import { getAuthToken } from "../../../../../lib/api";
import { useCart } from "../../../../../lib/cart";
import {
  askProductQuestion,
  formatXaf,
  getBuyboxWinner,
  getProductByHandle,
  getProductPrice,
  getRegion,
  listOffers,
  listProductQuestions,
  mediaAsset,
  translateText,
  voteProductQuestion,
  type Offer,
  type Product,
  type ProductQuestion,
} from "../../../../../lib/data";

const C = {
  bg: "#F5F5F7",
  card: "#FFFFFF",
  text: "#1F1F23",
  muted: "#8A8A96",
  tile: "#F0F0F3",
  blue: "#2563EB",
  green: "#16A34A",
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

const TranslateIcon = () => (
  <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
    <Path
      d="M5 8l6 6M4 14l6-6 2-3M2 5h12M7 2h1M22 22l-5-10-5 10M14 18h6"
      stroke={C.blue}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const ThumbIcon = ({ up, active }: { up: boolean; active: boolean }) => {
  const color = active ? (up ? C.blue : C.red) : C.muted;
  return (
    <Svg width={21} height={21} viewBox="0 0 24 24" fill={active ? color : "none"}>
      <Path
        d={
          up
            ? "M7 10v12M15 5.88L14 10h5.83a2 2 0 0 1 1.92 2.54l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2a3.13 3.13 0 0 1 3 3.88z"
            : "M17 14V2M9 18.12L10 14H4.17a2 2 0 0 1-1.92-2.54l2.33-8A2 2 0 0 1 6.5 2H20a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2h-2.76a2 2 0 0 0-1.79 1.11L12 22a3.13 3.13 0 0 1-3-3.88z"
        }
        stroke={color}
        strokeWidth={1.7}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
};

const ChatIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
    <Path
      d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"
      stroke={C.muted}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);

const when = (iso?: string | null) => {
  if (!iso) return "";
  const d = new Date(iso);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  const hh = d.getHours();
  const min = String(d.getMinutes()).padStart(2, "0");
  const ampm = hh >= 12 ? "pm" : "am";
  return `${dd}.${mm}.${yy} · ${hh % 12 || 12}:${min}${ampm}`;
};

const { height: SCREEN_H } = Dimensions.get("window");

const SheetPanel = createAnimatedComponent(View as any);

/** Same convention as the PDP sheets: static backdrop, panel slides up. */
const AskSheetPanel = ({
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

/** Tapping translate swaps in the English version; tapping again restores. */
const TranslatableText = ({
  text,
  style,
}: {
  text: string;
  style: object;
}) => {
  const [translated, setTranslated] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    if (translated != null) {
      setTranslated(null);
      return;
    }
    setBusy(true);
    const out = await translateText(text, "en");
    setBusy(false);
    if (out) setTranslated(out);
  };
  return (
    <View>
      <Text style={style}>{translated ?? text}</Text>
      <Pressable style={styles.translateRow} onPress={toggle} disabled={busy}>
        <TranslateIcon />
        <Text style={styles.translateText}>
          {busy ? "Translating…" : translated != null ? "Original" : "Translate"}
        </Text>
      </Pressable>
    </View>
  );
};

const QuestionCard = ({
  q,
  authed,
  onVote,
}: {
  q: ProductQuestion;
  authed: boolean;
  onVote: (id: string, vote: "up" | "down") => void;
}) => (
  <View style={styles.qCard}>
    <View style={styles.qHead}>
      <View style={styles.avatar}>
        <Text style={styles.avatarText}>
          {(q.author_name || "C").charAt(0).toUpperCase()}
        </Text>
      </View>
      <View style={styles.qHeadText}>
        <Text style={styles.qName} numberOfLines={1}>
          {q.author_name || "Customer"}
        </Text>
        <Text style={styles.qWhen}>{when(q.created_at)}</Text>
      </View>
      {q.status === "pending" && (
        <View style={styles.pendingPill}>
          <Text style={styles.pendingPillText}>Awaiting reply</Text>
        </View>
      )}
    </View>
    <TranslatableText text={q.body} style={styles.qBody} />
    {q.answer ? (
      <View style={styles.answerCard}>
        <Text style={styles.answerLabel}>Seller’s answer</Text>
        <TranslatableText text={q.answer} style={styles.answerBody} />
        <View style={styles.helpfulRow}>
          <Text style={styles.helpfulLabel}>Was this helpful?</Text>
          <Pressable
            style={styles.thumbBtn}
            onPress={() => authed && onVote(q.id, "up")}
          >
            <ThumbIcon up active={q.my_vote === "up"} />
            {(q.helpful_up ?? 0) > 0 && (
              <Text style={styles.thumbCount}>{q.helpful_up}</Text>
            )}
          </Pressable>
          <Pressable
            style={styles.thumbBtn}
            onPress={() => authed && onVote(q.id, "down")}
          >
            <ThumbIcon up={false} active={q.my_vote === "down"} />
            {(q.helpful_down ?? 0) > 0 && (
              <Text style={styles.thumbCount}>{q.helpful_down}</Text>
            )}
          </Pressable>
        </View>
      </View>
    ) : null}
  </View>
);

export default function ProductQuestions() {
  const insets = useSafeAreaInsets();
  const { handle } = useLocalSearchParams<{ handle: string }>();
  const { addItem, loading: cartLoading } = useCart();

  const [product, setProduct] = useState<Product | null>(null);
  const [offers, setOffers] = useState<Offer[]>([]);
  const [questions, setQuestions] = useState<ProductQuestion[] | null>(null);
  const [authed, setAuthed] = useState(false);
  const [askOpen, setAskOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [askError, setAskError] = useState<string | null>(null);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    void getAuthToken().then(t => setAuthed(!!t));
  }, []);

  const loadQuestions = (productId: string) =>
    Promise.all([
      listProductQuestions(productId, "answered"),
      listProductQuestions(productId, "pending"),
    ]).then(([answered, pending]) => {
      const merged = [...pending, ...answered].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
      setQuestions(merged);
    });

  useEffect(() => {
    if (!handle) return;
    (async () => {
      const region = await getRegion();
      const p = await getProductByHandle(String(handle), region?.id ?? "");
      if (!p) {
        setQuestions([]);
        return;
      }
      setProduct(p);
      void loadQuestions(p.id);
      if (region) {
        const { offers } = await listOffers({
          productId: p.id,
          regionId: region.id,
        });
        setOffers(offers ?? []);
      }
    })();
  }, [handle]);

  const offer = offers[0] ?? getBuyboxWinner(offers) ?? null;
  const price = getProductPrice(product);
  const thumbUrl = product?.thumbnail ?? product?.images?.[0]?.url ?? null;
  const thumb = thumbUrl ? mediaAsset(thumbUrl, "thumb") : null;

  const vote = async (id: string, v: "up" | "down") => {
    const res = await voteProductQuestion(id, v);
    if (!res) return;
    setQuestions(prev =>
      (prev ?? []).map(q =>
        q.id === id
          ? {
              ...q,
              helpful_up: res.helpful_up,
              helpful_down: res.helpful_down,
              my_vote: res.my_vote,
            }
          : q,
      ),
    );
  };

  const sendQuestion = async () => {
    if (!product?.id || draft.trim().length < 5) return;
    setBusy(true);
    setAskError(null);
    const res = await askProductQuestion(product.id, draft.trim());
    setBusy(false);
    if (res.ok) {
      setAskOpen(false);
      setDraft("");
      void loadQuestions(product.id);
    } else {
      setAskError(res.message ?? "Could not send question");
    }
  };

  const openAsk = async () => {
    if (await getAuthToken()) setAskOpen(true);
    else setGateOpen(true);
  };

  const buy = async (go: boolean) => {
    if (!offer?.id) return;
    await addItem(offer.id, 1);
    if (go) router.push("/checkout" as never);
    else setAdded(true);
  };

  const count = questions?.length ?? 0;

  return (
    <View style={styles.safe}>
      {/* header — second row retracts as the list scrolls */}
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={styles.headerRow}>
          <Pressable style={styles.headerBtn} onPress={() => router.back()}>
            <BackIcon />
          </Pressable>
          <Text style={styles.headerTitle} numberOfLines={1}>
            Questions About This Item
          </Text>
          <View style={styles.headerBtn} />
        </View>
        <View style={styles.headerRow2}>
          <Text style={styles.qCount}>
            {count} {count === 1 ? "question" : "questions"}
          </Text>
          <Pressable style={styles.askBtn} onPress={openAsk}>
            <Text style={styles.askBtnText}>Ask Question</Text>
          </Pressable>
        </View>
      </View>

      {questions === null ? (
        <View style={[styles.list, styles.listFill]}>
          {[0, 1, 2].map(i => (
            <View key={i} style={styles.qCard}>
              <View style={styles.qHead}>
                <SkeletonBox style={{ width: 38, height: 38, borderRadius: 19 }} />
                <View style={{ flex: 1, gap: 6 }}>
                  <SkeletonBox style={{ width: 110, height: 14 }} />
                  <SkeletonBox style={{ width: 80, height: 11 }} />
                </View>
              </View>
              <SkeletonBox style={{ width: "90%", height: 15, marginTop: 12 }} />
              <SkeletonBox style={{ width: "65%", height: 15, marginTop: 6 }} />
              <SkeletonBox
                style={{
                  width: "100%",
                  height: 72,
                  borderRadius: 14,
                  marginTop: 12,
                }}
              />
            </View>
          ))}
        </View>
      ) : questions.length === 0 ? (
        <View style={styles.empty}>
          <ChatIcon />
          <Text style={styles.emptyTitle}>No questions yet</Text>
          <Text style={styles.emptySub}>
            Ask the seller anything about this item — they usually reply fast.
          </Text>
          <Pressable style={styles.askBtn} onPress={openAsk}>
            <Text style={styles.askBtnText}>Ask Question</Text>
          </Pressable>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.list, { paddingBottom: 16 }]}
          showsVerticalScrollIndicator={false}
        >
          {questions.map(q => (
            <QuestionCard key={q.id} q={q} authed={authed} onVote={vote} />
          ))}
        </ScrollView>
      )}

      {/* product buy bar — docked just above the footer nav */}
      <View style={styles.buyBar}>
        <View style={styles.buyThumb}>
          {product == null ? (
            <SkeletonBox style={{ flex: 1 }} />
          ) : thumb ? (
            <Image source={{ uri: thumb }} style={styles.buyImg} contentFit="cover" />
          ) : null}
        </View>
        <View style={styles.buyInfo}>
          {product == null ? (
            <>
              <SkeletonBox style={{ width: 72, height: 15 }} />
              <SkeletonBox style={{ width: 48, height: 11, marginTop: 5 }} />
            </>
          ) : (
            <>
              <Text style={styles.buyPrice} numberOfLines={1}>
                {price?.amount != null ? formatXaf(price.amount) : ""}
              </Text>
              <Text style={styles.buyDelivery}>2–5 days</Text>
            </>
          )}
        </View>
        <Pressable
          style={styles.buyNowBtn}
          onPress={() => buy(true)}
          disabled={cartLoading || !offer}
        >
          <Text style={styles.buyNowText}>Buy Now</Text>
        </Pressable>
        {added ? (
          <Pressable
            style={styles.addBtn}
            onPress={() => router.push("/(tabs)/cart" as never)}
          >
            <Text style={styles.addBtnText}>Go to cart</Text>
          </Pressable>
        ) : (
          <Pressable
            style={styles.addBtn}
            onPress={() => buy(false)}
            disabled={cartLoading || !offer}
          >
            <Text style={styles.addBtnText}>Add to cart</Text>
          </Pressable>
        )}
      </View>

      {/* ask composer */}
      <Modal
        visible={askOpen}
        transparent
        animationType="none"
        onRequestClose={() => {
          if (!busy) setAskOpen(false);
        }}
      >
        <KeyboardAvoidingView
          style={styles.sheetWrap}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable
            style={styles.sheetBg}
            onPress={() => !busy && setAskOpen(false)}
          />
          <AskSheetPanel
            style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]}
          >
            <Text style={styles.sheetTitle}>Ask the seller</Text>
            <TextInput
              style={styles.sheetInput}
              value={draft}
              onChangeText={setDraft}
              placeholder="Type your question…"
              placeholderTextColor={C.muted}
              multiline
              maxLength={1000}
              autoFocus
            />
            {askError ? (
              <Text style={styles.askError}>{askError}</Text>
            ) : null}
            <Pressable
              style={[
                styles.sendBtn,
                (draft.trim().length < 5 || busy) && { opacity: 0.5 },
              ]}
              onPress={sendQuestion}
              disabled={draft.trim().length < 5 || busy}
            >
              <Text style={styles.sendBtnText}>
                {busy ? "Sending…" : "Send question"}
              </Text>
            </Pressable>
          </AskSheetPanel>
        </KeyboardAvoidingView>
      </Modal>

      <WhatsAppGate
        visible={gateOpen}
        reason="So the seller knows who to reply to - and so we can tell you when they answer."
        onClose={() => setGateOpen(false)}
        onDone={() => {
          setGateOpen(false);
          setAskOpen(true);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  header: {
    backgroundColor: C.card,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: "hidden",
  },
  headerRow: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
  },
  headerBtn: { width: 34 },
  headerTitle: {
    flex: 1,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "700",
    color: C.text,
  },
  headerRow2: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
  },
  qCount: { fontSize: 14, fontWeight: "600", color: C.muted },
  askBtn: {
    backgroundColor: C.blue,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 12,
  },
  askBtnText: { fontSize: 14, fontWeight: "700", color: "#FFFFFF" },
  list: { padding: 12, gap: 10 },
  listFill: { flex: 1, overflow: "hidden" },
  qCard: {
    backgroundColor: C.card,
    borderRadius: 18,
    padding: 14,
    marginHorizontal: -12,
  },
  qHead: { flexDirection: "row", alignItems: "center", gap: 10 },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: C.tile,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 16, fontWeight: "700", color: C.muted },
  qHeadText: { flex: 1, minWidth: 0 },
  qName: { fontSize: 15, fontWeight: "700", color: C.text },
  qWhen: { fontSize: 13, color: C.muted, marginTop: 1 },
  pendingPill: {
    backgroundColor: "#B453091A",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  pendingPillText: { fontSize: 11, fontWeight: "700", color: "#B45309" },
  qBody: { fontSize: 15, color: C.text, marginTop: 10, lineHeight: 21 },
  translateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 6,
    alignSelf: "flex-start",
  },
  translateText: { fontSize: 13, fontWeight: "600", color: C.blue },
  answerCard: {
    backgroundColor: C.tile,
    borderRadius: 14,
    padding: 12,
    marginTop: 10,
  },
  answerLabel: { fontSize: 13, fontWeight: "700", color: C.green },
  answerBody: { fontSize: 15, color: C.text, marginTop: 4, lineHeight: 21 },
  helpfulRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
  },
  helpfulLabel: { fontSize: 14, color: C.muted, marginRight: "auto" },
  thumbBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    padding: 8,
  },
  thumbCount: { fontSize: 13, fontWeight: "600", color: C.muted },
  empty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    padding: 24,
  },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: C.text },
  emptySub: { fontSize: 14, color: C.muted, textAlign: "center" },
  buyBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: C.card,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(0,0,0,0.08)",
  },
  buyThumb: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: C.tile,
    overflow: "hidden",
  },
  buyImg: { width: 46, height: 46 },
  buyInfo: { flex: 1, minWidth: 0 },
  buyPrice: { fontSize: 15, fontWeight: "700", color: C.text },
  buyDelivery: { fontSize: 12, color: C.muted, marginTop: 1 },
  buyNowBtn: {
    backgroundColor: C.blue,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
  },
  buyNowText: { fontSize: 13, fontWeight: "700", color: "#FFFFFF" },
  addBtn: {
    borderWidth: 1.5,
    borderColor: C.blue,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
  },
  addBtnText: { fontSize: 13, fontWeight: "700", color: C.blue },
  sheetWrap: { flex: 1, justifyContent: "flex-end" },
  sheetBg: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  sheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  sheetTitle: { fontSize: 17, fontWeight: "700", color: C.text },
  sheetInput: {
    backgroundColor: C.tile,
    borderRadius: 14,
    minHeight: 100,
    padding: 12,
    marginTop: 12,
    fontSize: 15,
    color: C.text,
    textAlignVertical: "top",
  },
  sendBtn: {
    backgroundColor: C.blue,
    borderRadius: 12,
    alignItems: "center",
    paddingVertical: 13,
    marginTop: 12,
  },
  sendBtnText: { fontSize: 15, fontWeight: "700", color: "#FFFFFF" },
  askError: {
    fontSize: 13,
    color: "#DC2626",
    marginTop: 10,
    lineHeight: 18,
    fontWeight: "600",
  },
});
