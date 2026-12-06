import { MaterialCommunityIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from "react-native";
import {
  createAnimatedComponent,
  Easing,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  deleteAuctionComment,
  getCustomer,
  listAuctionComments,
  postAuctionComment,
  type AuctionComment,
} from "../lib/data";
import { SkeletonBox } from "./Skeleton";
import { gt, useT } from "../lib/i18n";

const AnimatedView = createAnimatedComponent(View as any);

const slideIn = (y: SharedValue<number>) => {
  y.value = 900;
  y.value = withTiming(0, {
    duration: 260,
    easing: Easing.out(Easing.cubic),
  });
};

const slideOut = (y: SharedValue<number>, done: () => void) => {
  y.value = withTiming(
    900,
    { duration: 220, easing: Easing.in(Easing.cubic) },
    finished => {
      if (finished) runOnJS(done)();
    },
  );
};

const timeAgo = (iso?: string) => {
  if (!iso) return "";
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  const d = Math.floor(h / 24);
  if (d < 7) return `${d}d`;
  const w = Math.floor(d / 7);
  if (w < 5) return `${w}w`;
  return `${Math.floor(d / 30)}mo`;
};

const AVATAR_COLORS = ["#2563EB", "#7C3AED", "#DB2777", "#059669", "#D97706"];

const Avatar = ({ name, size = 36 }: { name: string; size?: number }) => {
  const color =
    AVATAR_COLORS[(name.charCodeAt(0) || 0) % AVATAR_COLORS.length];
  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: color,
        },
      ]}
    >
      <Text style={[styles.avatarText, { fontSize: size * 0.42 }]}>
        {name.charAt(0).toUpperCase()}
      </Text>
    </View>
  );
};

const CommentRow = ({
  comment,
  reply,
  onReply,
  onDelete,
}: {
  comment: AuctionComment;
  reply?: boolean;
  onReply: (c: AuctionComment) => void;
  onDelete: (c: AuctionComment) => void;
}) => {
  const t = useT();
  return (
  <View style={[styles.commentRow, reply && styles.replyRow]}>
    <Avatar name={comment.author.name} size={reply ? 28 : 36} />
    <View style={styles.commentBody}>
      {comment.removed ? (
        <Text style={styles.removedText}>{t("cmt.removed")}</Text>
      ) : (
        <>
          <Text style={styles.commentMeta}>
            {comment.author.name}
            <Text style={styles.commentTime}> · {timeAgo(comment.created_at)}</Text>
          </Text>
          <Text style={styles.commentText}>{comment.body}</Text>
          <View style={styles.commentActions}>
            <Pressable onPress={() => onReply(comment)} hitSlop={6}>
              <Text style={styles.actionText}>{t("cmt.reply")}</Text>
            </Pressable>
            {comment.is_own && (
              <Pressable onPress={() => onDelete(comment)} hitSlop={6}>
                <Text style={[styles.actionText, styles.deleteText]}>{t("cmt.delete")}</Text>
              </Pressable>
            )}
          </View>
        </>
      )}
      {comment.replies?.map(r => (
        <CommentRow
          key={r.id}
          comment={r}
          reply
          onReply={onReply}
          onDelete={onDelete}
        />
      ))}
    </View>
  </View>
  );
};

export default function AuctionCommentsSheet({
  auctionId,
  onClose,
  onCount,
}: {
  auctionId: string;
  onClose: () => void;
  onCount?: (count: number) => void;
}) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [comments, setComments] = useState<AuctionComment[] | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [replyTo, setReplyTo] = useState<AuctionComment | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sheetY = useSharedValue(900);
  const inputRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  const load = useCallback(async () => {
    if (!auctionId) return;
    const [res, customer] = await Promise.all([
      listAuctionComments(auctionId),
      getCustomer(),
    ]);
    setComments(res.comments);
    setSignedIn(!!customer);
    onCount?.(res.count);
  }, [auctionId, onCount]);

  useEffect(() => {
    Promise.all([listAuctionComments(auctionId), getCustomer()]).then(
      ([res, customer]) => {
        setComments(res.comments);
        setSignedIn(!!customer);
        onCount?.(res.count);
      },
    );
    slideIn(sheetY);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = useCallback(() => {
    slideOut(sheetY, onClose);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [onClose]);

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: sheetY.value }],
  }));
  const scrimStyle = useAnimatedStyle(() => ({
    opacity: 1 - Math.min(Math.max(sheetY.value / 900, 0), 1),
  }));

  const send = async () => {
    const body = draft.trim();
    if (!body || !auctionId || sending) return;
    setSending(true);
    setError(null);
    const res = await postAuctionComment(auctionId, body, replyTo?.id);
    setSending(false);
    if (!res.ok) {
      setError(res.message ?? gt("auc.post_fail"));
      return;
    }
    setDraft("");
    const c = res.comment!;
    setComments(prev => {
      if (!prev) return [c];
      if (!replyTo) return [c, ...prev];
      return prev.map(root =>
        root.id === replyTo.id
          ? { ...root, replies: [...(root.replies ?? []), c] }
          : root,
      );
    });
    setReplyTo(null);
    onCount?.(
      (comments?.length ?? 0) +
        (comments ?? []).reduce((n, r) => n + (r.replies?.length ?? 0), 0) +
        1,
    );
  };

  const remove = async (c: AuctionComment) => {
    if (!auctionId) return;
    const ok = await deleteAuctionComment(auctionId, c.id);
    if (ok) {
      // Reload so removed roots with replies collapse into a placeholder.
      load();
    }
  };

  const onReply = (c: AuctionComment) => {
    setReplyTo(c);
    inputRef.current?.focus();
  };

  const sheetH = Math.round(height * 0.72);

  return (
    <Modal transparent visible animationType="none" onRequestClose={close}>
      <View style={styles.modalRoot}>
        <AnimatedView style={[styles.scrim, scrimStyle]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={close} />
        </AnimatedView>

        <AnimatedView style={[styles.sheet, { height: sheetH }, sheetStyle]}>
          <View style={styles.grabber} />
          <View style={styles.header}>
            <Text style={styles.title}>{t("cmt.title")}</Text>
            <Pressable onPress={close} style={styles.closeBtn} hitSlop={8}>
              <MaterialCommunityIcons name="close" size={22} color="#111" />
            </Pressable>
          </View>

          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === "ios" ? "padding" : undefined}
            keyboardVerticalOffset={0}
          >
            {comments === null ? (
              <View style={styles.listPad}>
                {[0, 1, 2, 3].map(i => (
                  <View key={i} style={styles.skeletonRow}>
                    <SkeletonBox style={styles.skeletonAvatar} />
                    <View style={{ flex: 1, gap: 8 }}>
                      <SkeletonBox style={{ height: 12, width: "40%" }} />
                      <SkeletonBox style={{ height: 12, width: "85%" }} />
                    </View>
                  </View>
                ))}
              </View>
            ) : comments.length === 0 ? (
              <View style={styles.emptyWrap}>
                <MaterialCommunityIcons
                  name="comment-text-outline"
                  size={44}
                  color="#C7C7CC"
                />
                <Text style={styles.emptyTitle}>{t("cmt.empty_title")}</Text>
                <Text style={styles.emptySub}>{t("cmt.empty_sub")}</Text>
              </View>
            ) : (
              <FlatList
                data={comments}
                keyExtractor={c => c.id}
                renderItem={({ item }) => (
                  <CommentRow
                    comment={item}
                    onReply={onReply}
                    onDelete={remove}
                  />
                )}
                contentContainerStyle={styles.listPad}
                showsVerticalScrollIndicator={false}
              />
            )}

            {signedIn === false ? (
              <View
                style={[
                  styles.signInBar,
                  { paddingBottom: Math.max(insets.bottom, 12) },
                ]}
              >
                <Text style={styles.signInText}>
                  {t("cmt.signin")}
                </Text>
                <Pressable
                  style={styles.signInBtn}
                  onPress={() => {
                    close();
                    router.push("/account" as never);
                  }}
                >
                  <Text style={styles.signInBtnText}>{t("auc.signin")}</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.composerWrap}>
                {replyTo && (
                  <View style={styles.replyChip}>
                    <Text style={styles.replyChipText} numberOfLines={1}>
                      Replying to {replyTo.author.name}
                    </Text>
                    <Pressable onPress={() => setReplyTo(null)} hitSlop={6}>
                      <MaterialCommunityIcons
                        name="close"
                        size={16}
                        color="#555"
                      />
                    </Pressable>
                  </View>
                )}
                {error ? <Text style={styles.errorText}>{error}</Text> : null}
                <View
                  style={[
                    styles.composer,
                    { paddingBottom: Math.max(insets.bottom, 10) },
                  ]}
                >
                  <TextInput
                    ref={inputRef}
                    style={styles.input}
                    placeholder={
                      replyTo ? t("auc.reply_ph") : t("auc.comment_ph")
                    }
                    placeholderTextColor="#8E8E93"
                    value={draft}
                    onChangeText={setDraft}
                    maxLength={500}
                    multiline
                    returnKeyType="send"
                    onSubmitEditing={send}
                    blurOnSubmit
                  />
                  <Pressable
                    onPress={send}
                    disabled={!draft.trim() || sending}
                    style={[
                      styles.sendBtn,
                      (!draft.trim() || sending) && styles.sendBtnOff,
                    ]}
                    accessibilityLabel={t("cmt.send")}
                  >
                    {sending ? (
                      <ActivityIndicator size={16} color="#fff" />
                    ) : (
                      <MaterialCommunityIcons
                        name="send"
                        size={18}
                        color="#fff"
                      />
                    )}
                  </Pressable>
                </View>
              </View>
            )}
          </KeyboardAvoidingView>
        </AnimatedView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: { flex: 1, justifyContent: "flex-end" },
  scrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.35)",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: "hidden",
  },
  grabber: {
    alignSelf: "center",
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#D1D1D6",
    marginTop: 8,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E5E5EA",
  },
  title: { fontSize: 15, fontWeight: "700", color: "#111" },
  closeBtn: { position: "absolute", right: 14 },
  listPad: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 16 },
  skeletonRow: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 12,
  },
  skeletonAvatar: { width: 36, height: 36, borderRadius: 18 },
  emptyWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  emptyTitle: { fontSize: 15, fontWeight: "700", color: "#111", marginTop: 6 },
  emptySub: { fontSize: 13, color: "#8E8E93" },
  commentRow: { flexDirection: "row", gap: 12, paddingVertical: 10 },
  replyRow: { paddingVertical: 8, paddingLeft: 2 },
  commentBody: { flex: 1 },
  commentMeta: { fontSize: 13, fontWeight: "600", color: "#111" },
  commentTime: { fontWeight: "400", color: "#8E8E93" },
  commentText: { fontSize: 14, color: "#1a1a1a", lineHeight: 20, marginTop: 2 },
  commentActions: { flexDirection: "row", gap: 16, marginTop: 6 },
  actionText: { fontSize: 12, fontWeight: "600", color: "#8E8E93" },
  deleteText: { color: "#ef4444" },
  removedText: {
    fontSize: 13,
    fontStyle: "italic",
    color: "#8E8E93",
    paddingVertical: 4,
  },
  avatar: { alignItems: "center", justifyContent: "center" },
  avatarText: { color: "#fff", fontWeight: "700" },
  signInBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#E5E5EA",
  },
  signInText: { fontSize: 13, color: "#555" },
  signInBtn: {
    backgroundColor: "#2563EB",
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 18,
  },
  signInBtnText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  composerWrap: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#E5E5EA",
  },
  replyChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginHorizontal: 16,
    marginTop: 10,
    alignSelf: "flex-start",
    backgroundColor: "#F2F2F7",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  replyChipText: { fontSize: 12, color: "#555", maxWidth: 240 },
  errorText: {
    fontSize: 12,
    color: "#ef4444",
    marginHorizontal: 16,
    marginTop: 8,
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
  },
  input: {
    flex: 1,
    minHeight: 38,
    maxHeight: 96,
    backgroundColor: "#F2F2F7",
    borderRadius: 19,
    paddingHorizontal: 14,
    paddingTop: 9,
    paddingBottom: 9,
    fontSize: 14,
    color: "#111",
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnOff: { backgroundColor: "#C7C7CC" },
});
