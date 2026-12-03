import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Line } from "react-native-svg";
import { redeemPoints } from "../lib/data";

const XIcon = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24">
    <Line x1={6} y1={6} x2={18} y2={18} stroke="#8A8A96" strokeWidth={2} strokeLinecap="round" />
    <Line x1={18} y1={6} x2={6} y2={18} stroke="#8A8A96" strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

const groupNum = (n: number) =>
  Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");

export const RedeemSheet = ({
  visible,
  points,
  onClose,
  onRedeemed,
}: {
  visible: boolean;
  points: number;
  onClose: () => void;
  onRedeemed?: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<number | null>(null);

  useEffect(() => {
    if (visible) {
      setBusy(false);
      setError(null);
      setDone(null);
    }
  }, [visible]);

  const redeemable = Math.floor(points);
  const canRedeem = redeemable >= 100 && !busy && done == null;

  const submit = async () => {
    if (!canRedeem) return;
    setBusy(true);
    setError(null);
    const res = await redeemPoints();
    setBusy(false);
    if (res.ok) {
      setDone(res.redeemed ?? redeemable);
      onRedeemed?.();
    } else {
      setError(res.message ?? "Redemption failed - try again");
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.header}>
          <Text style={styles.title}>Cash in your points</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <XIcon />
          </Pressable>
        </View>

        {done != null ? (
          <View style={styles.center}>
            <Text style={styles.doneAmount}>+{groupNum(done)} XAF</Text>
            <Text style={styles.doneSub}>
              Added to your wallet balance.{"\n"}Spend it on any order.
            </Text>
            <Pressable style={styles.primaryBtn} onPress={onClose}>
              <Text style={styles.primaryBtnText}>Done</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.balanceRow}>
              <Text style={styles.balanceLabel}>Your points</Text>
              <Text style={styles.balanceValue}>{groupNum(points)}</Text>
            </View>
            <View style={styles.rateBox}>
              <Text style={styles.rateText}>
                100 points = 100 XAF. Points become wallet money you can spend
                on any order - no expiry, no conditions.
              </Text>
            </View>
            {redeemable < 100 ? (
              <Text style={styles.tooFew}>
                You need at least 100 points to redeem. Pay with your wallet
                to earn double points on every order.
              </Text>
            ) : (
              <Text style={styles.preview}>
                You'll get {groupNum(redeemable)} XAF in your wallet
              </Text>
            )}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Pressable
              style={[styles.primaryBtn, !canRedeem && styles.primaryBtnOff]}
              onPress={submit}
              disabled={!canRedeem}
            >
              {busy ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryBtnText}>
                  Redeem {redeemable >= 100 ? `${groupNum(redeemable)} pts` : "points"}
                </Text>
              )}
            </Pressable>
          </>
        )}
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.4)" },
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#fff",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 18,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  title: { fontSize: 18, fontWeight: "600", color: "#1F1F23" },
  balanceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  balanceLabel: { fontSize: 15, color: "#8A8A96" },
  balanceValue: { fontSize: 24, fontWeight: "700", color: "#1F1F23" },
  rateBox: {
    backgroundColor: "#EFF6FF",
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  rateText: { fontSize: 13, lineHeight: 19, color: "#1E40AF" },
  preview: { fontSize: 14, color: "#16A34A", fontWeight: "500", marginBottom: 12 },
  tooFew: { fontSize: 13, lineHeight: 19, color: "#8A8A96", marginBottom: 12 },
  error: { fontSize: 13, color: "#DC2626", marginBottom: 10 },
  primaryBtn: {
    backgroundColor: "#2563EB",
    borderRadius: 16,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnOff: { backgroundColor: "#C7CBD6" },
  primaryBtnText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  center: { alignItems: "center", paddingVertical: 8 },
  doneAmount: { fontSize: 34, fontWeight: "700", color: "#16A34A", marginBottom: 8 },
  doneSub: {
    fontSize: 14,
    lineHeight: 20,
    color: "#8A8A96",
    textAlign: "center",
    marginBottom: 18,
  },
});
