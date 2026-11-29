import { useEffect, useRef, useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Linking,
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
import { Image as ExpoImage } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import * as ImageManipulator from "expo-image-manipulator";
import Svg, { Line } from "react-native-svg";
import {
  createAnimatedComponent,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import {
  getWalletStatement,
  requestWalletTopUp,
  uploadTopUpReceipt,
  type FundingSource,
} from "../lib/data";

// Same config as the storefront TopUpSheet.
const TOPUP_NUMBER = "+237 654 146 237";
const TOPUP_NAME = "Ayuketang Eyong Agbornoh";
const MTN_USSD = "*126#";
const MTN_USSD_TEL = "tel:*126%23";
const WHATSAPP_NUMBER = "237654146237";

const STEPS = [
  "Select MTN MoMo and enter the amount",
  "Tap the MoMo code to send the money, then confirm your details",
];

type Flow = "idle" | "mtn-amount" | "mtn-details";

const SheetPanel = createAnimatedComponent(View as any);

const XIcon = () => (
  <Svg width={22} height={22} viewBox="0 0 24 24">
    <Line x1={6} y1={6} x2={18} y2={18} stroke="#8A8A96" strokeWidth={2} strokeLinecap="round" />
    <Line x1={18} y1={6} x2={6} y2={18} stroke="#8A8A96" strokeWidth={2} strokeLinecap="round" />
  </Svg>
);

const ChevronRight = () => (
  <Svg width={18} height={18} viewBox="0 0 24 24">
    <Line x1={9} y1={6} x2={15} y2={12} stroke="#8A8A96" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    <Line x1={15} y1={12} x2={9} y2={18} stroke="#8A8A96" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

const groupNum = (n: number) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");

export const TopUpSheet = ({
  visible,
  onClose,
  onSubmitted,
}: {
  visible: boolean;
  onClose: () => void;
  onSubmitted?: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const [flow, setFlow] = useState<Flow>("idle");
  const [amount, setAmount] = useState("");
  const [phone, setPhone] = useState("");
  const [ref, setRef] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [fundingSources, setFundingSources] = useState<FundingSource[]>([]);
  const [receipt, setReceipt] = useState<{
    uri: string;
    base64?: string | null;
    fileName?: string;
    mimeType?: string;
  } | null>(null);
  const slideY = useSharedValue(0);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!visible) return;
    slideY.value = 900;
    slideY.value = withTiming(0, {
      duration: 280,
      easing: Easing.bezier(0.32, 0.72, 0, 1),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  // Load verified funding sources on open; prefill the most recent MoMo number.
  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    getWalletStatement().then((st) => {
      if (cancelled || !st) return;
      const sources = [...st.funding_sources].sort((a, b) =>
        b.last_used_at.localeCompare(a.last_used_at),
      );
      setFundingSources(sources);
      if (sources.length && !phone.trim()) {
        setPhone(sources[0].phone.replace(/\D/g, "").replace(/^237/, ""));
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const panelAnim = useAnimatedStyle(() => ({
    transform: [{ translateY: slideY.value }],
  }));

  const showToast = (msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1600);
  };

  const reset = () => {
    setFlow("idle");
    setAmount("");
    setRef("");
    setReceipt(null);
    setError(null);
    setBusy(false);
  };

  const handleClose = () => {
    reset();
    onClose();
  };

  const tapMethod = (id: string, enabled: boolean) => {
    if (!enabled) {
      showToast("Coming soon");
      return;
    }
    if (id === "mtn") {
      setError(null);
      setFlow("mtn-amount");
    }
  };

  const parsedAmount = Number(amount.replace(/\s/g, ""));

  const continueToDetails = () => {
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Enter a valid amount");
      return;
    }
    setError(null);
    setFlow("mtn-details");
  };

  const pickReceipt = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });
    if (res.canceled || !res.assets?.[0]) return;
    const a = res.assets[0];
    // Downscale before base64 — a raw phone photo can be 3-5MB; 1200px JPEG
    // stays readable for staff verification at a fraction of the size.
    let base64: string | null = null;
    try {
      const manipulated = await ImageManipulator.manipulateAsync(
        a.uri,
        [{ resize: { width: 1200 } }],
        {
          compress: 0.75,
          format: ImageManipulator.SaveFormat.JPEG,
          base64: true,
        },
      );
      base64 = manipulated.base64 ?? null;
    } catch {}
    setReceipt({
      uri: a.uri,
      base64,
      fileName: a.fileName ?? "receipt.jpg",
      mimeType: "image/jpeg",
    });
  };

  const submitTopUp = async () => {
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Enter a valid amount");
      return;
    }
    if (phone.replace(/\D/g, "").length < 8) {
      setError("Enter the MoMo number you sent from");
      return;
    }
    setBusy(true);
    setError(null);

    let receiptUrl: string | undefined;
    if (receipt?.base64) {
      const up = await uploadTopUpReceipt({
        base64: receipt.base64,
        contentType: receipt.mimeType,
        filename: receipt.fileName,
      });
      if (!up.ok) {
        setBusy(false);
        setError(up.message || "Couldn't upload the receipt - try again");
        return;
      }
      receiptUrl = up.url;
    }

    const res = await requestWalletTopUp({
      amount: parsedAmount,
      sender_phone: phone.trim(),
      momo_reference: ref.trim() || undefined,
      receipt_url: receiptUrl,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message || "Couldn't submit the request");
      return;
    }

    const lines = [
      "Hybreed Wallet top-up request",
      `Amount: ${groupNum(parsedAmount)} XAF`,
      `Sent from: ${phone.trim()}`,
      ref.trim() ? `Reference: ${ref.trim()}` : null,
      receiptUrl ? `Receipt: ${receiptUrl}` : null,
    ]
      .filter(Boolean)
      .join("\n");
    Linking.openURL(
      `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines)}`,
    );

    showToast("Opening WhatsApp - tap send to finish");
    setAmount("");
    setPhone("");
    setRef("");
    setReceipt(null);
    setFlow("idle");
    onSubmitted?.();
    setTimeout(handleClose, 1500);
  };

  if (!visible) return null;

  return (
    <Modal transparent animationType="none" visible onRequestClose={handleClose}>
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={styles.scrim} onPress={handleClose} />
        <SheetPanel style={[styles.panel, { maxHeight: "92%" }, panelAnim]}>
          {/* floating drag handle above the sheet edge */}
          <View style={styles.handleFloat} pointerEvents="none">
            <View style={styles.handleBar} />
          </View>
          <ScrollView
            style={styles.scroll}
            contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* CARD 1 */}
            <View style={styles.card1}>
              <View style={styles.card1Head}>
                <Text style={styles.card1Title}>
                  How to top up Hybreed Wallet
                </Text>
                <Pressable style={styles.closeBtn} onPress={handleClose} hitSlop={8}>
                  <XIcon />
                </Pressable>
              </View>

              <Pressable
                style={styles.upgradeBanner}
                onPress={() => showToast("Coming soon")}
              >
                <Image
                  source={require("../../assets/img/wallet/wallet.png")}
                  style={styles.upgradeImg}
                />
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={styles.upgradeTitle}>Enjoy easier top-up</Text>
                  <Text style={styles.upgradeSub} numberOfLines={2}>
                    Upgrade your Hybreed Wallet to top it up directly in the
                    app
                  </Text>
                </View>
                <ChevronRight />
              </Pressable>

              <View style={styles.steps}>
                {STEPS.map((s, i) => (
                  <View key={i} style={styles.stepRow}>
                    <View style={styles.stepNum}>
                      <Text style={styles.stepNumText}>{i + 1}</Text>
                    </View>
                    <Text style={styles.stepText}>{s}</Text>
                  </View>
                ))}
              </View>
            </View>

            {/* CARD 2 */}
            <View style={styles.card2}>
              <Text style={styles.card2Title}>Payment method</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.methodsRow}
              >
                {/* MTN MoMo */}
                <Pressable
                  style={[styles.methodTile, { backgroundColor: "#FFF4C2" }]}
                  onPress={() => tapMethod("mtn", true)}
                >
                  <ExpoImage
                    source={require("../../assets/img/payments/mtn-momo.png")}
                    style={styles.methodLogo}
                    contentFit="contain"
                  />
                  <Text style={styles.methodLabel} numberOfLines={2}>
                    MTN MoMo
                  </Text>
                </Pressable>
                {/* Orange Money */}
                <Pressable
                  style={[styles.methodTile, { backgroundColor: "#FFE3CC" }]}
                  onPress={() => tapMethod("om", false)}
                >
                  <View style={styles.methodBadge}>
                    <Text style={styles.methodBadgeText}>Coming soon</Text>
                  </View>
                  <ExpoImage
                    source={require("../../assets/img/payments/orange-money.png")}
                    style={styles.methodLogo}
                    contentFit="contain"
                  />
                  <Text style={styles.methodLabel} numberOfLines={2}>
                    Orange Money
                  </Text>
                </Pressable>
              </ScrollView>
            </View>

            {/* CARD 3 - MTN MoMo flow */}
            <View style={styles.card3}>
              {flow === "idle" && (
                <>
                  <Text style={styles.flowTitle}>
                    Top up with Mobile Money
                  </Text>
                  <Text style={styles.flowSub}>
                    Select MTN MoMo above to start. Send the money to{" "}
                    {TOPUP_NUMBER} ({TOPUP_NAME}), then send us the details -
                    your balance is credited once we confirm the transfer.
                  </Text>
                </>
              )}

              {flow === "mtn-amount" && (
                <>
                  <Text style={styles.flowTitle}>1. Enter amount</Text>
                  <View style={styles.flowGap}>
                    <Text style={styles.fieldLabel}>Amount (XAF)</Text>
                    <TextInput
                      style={styles.input}
                      keyboardType="numeric"
                      value={amount}
                      onChangeText={setAmount}
                      placeholder="e.g. 20 000"
                      placeholderTextColor="#8A8A96"
                    />
                    <Pressable
                      style={styles.continueBtn}
                      onPress={continueToDetails}
                    >
                      <Text style={styles.continueBtnText}>Continue</Text>
                    </Pressable>
                    {error && <Text style={styles.errorText}>{error}</Text>}
                  </View>
                </>
              )}

              {flow === "mtn-details" && (
                <>
                  <Text style={styles.flowTitle}>2. Send via MTN MoMo</Text>
                  <View style={styles.yellowBox}>
                    <Text style={styles.yellowText}>
                      Send <Text style={{ fontWeight: "700" }}>{amount || "the amount"} XAF</Text> to:
                    </Text>
                    <Text style={styles.yellowNumber}>{TOPUP_NUMBER}</Text>
                    <Text style={styles.yellowText}>{TOPUP_NAME}</Text>
                    <Pressable
                      style={styles.ussdBtn}
                      onPress={() => Linking.openURL(MTN_USSD_TEL)}
                    >
                      <Text style={styles.ussdBtnText}>
                        Open {MTN_USSD} on dialpad
                      </Text>
                    </Pressable>
                    <Text style={styles.yellowHint}>
                      Tap the button, confirm the USSD prompt, then come back
                      here.
                    </Text>
                  </View>

                  <Text style={[styles.flowTitle, { marginTop: 20 }]}>
                    3. Confirm your transfer
                  </Text>
                  <View style={styles.flowGap}>
                    <Text style={styles.fieldLabel}>
                      MoMo number you sent from
                    </Text>
                    {fundingSources.length > 0 && (
                      <View style={styles.chipsRow}>
                        {fundingSources.map((s) => {
                          const local = s.phone
                            .replace(/\D/g, "")
                            .replace(/^237/, "");
                          const active =
                            phone.replace(/\D/g, "") === local;
                          return (
                            <Pressable
                              key={s.phone}
                              style={[
                                styles.chip,
                                active && styles.chipActive,
                              ]}
                              onPress={() => setPhone(local)}
                            >
                              <Text
                                style={[
                                  styles.chipText,
                                  active && styles.chipTextActive,
                                ]}
                              >
                                {local}
                                {s.verified ? " ✓" : ""}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    )}
                    <TextInput
                      style={styles.input}
                      keyboardType="phone-pad"
                      value={phone}
                      onChangeText={setPhone}
                      placeholder="e.g. 6XX XX XX XX"
                      placeholderTextColor="#8A8A96"
                    />
                    <Text style={styles.fieldLabel}>
                      Transfer reference (optional)
                    </Text>
                    <TextInput
                      style={styles.input}
                      value={ref}
                      onChangeText={setRef}
                      placeholder="Reference or memo on the transfer"
                      placeholderTextColor="#8A8A96"
                    />
                    <Text style={styles.fieldLabel}>Receipt of payment</Text>
                    <Pressable style={styles.receiptBtn} onPress={pickReceipt}>
                      <Text style={styles.receiptBtnText}>
                        {receipt ? "Change receipt" : "Attach receipt photo"}
                      </Text>
                    </Pressable>
                    {receipt && (
                      <ExpoImage
                        source={{ uri: receipt.uri }}
                        style={styles.receiptPreview}
                        contentFit="cover"
                      />
                    )}
                    {error && <Text style={styles.errorText}>{error}</Text>}
                    <Pressable
                      style={[styles.whatsappBtn, busy && { opacity: 0.6 }]}
                      disabled={busy}
                      onPress={submitTopUp}
                    >
                      <Text style={styles.whatsappBtnText}>
                        {busy ? "Sending…" : "Send request on WhatsApp"}
                      </Text>
                    </Pressable>
                    <Text style={styles.whatsappHint}>
                      Opens WhatsApp with your details - just tap send.
                    </Text>
                  </View>
                </>
              )}
            </View>
          </ScrollView>
        </SheetPanel>

        {toast && (
          <View style={styles.toast} pointerEvents="none">
            <Text style={styles.toastText}>{toast}</Text>
          </View>
        )}
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  scrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.6)",
  },
  panel: {
    backgroundColor: "#F5F5F7",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: "hidden",
  },
  handleFloat: {
    position: "absolute",
    top: -6,
    left: 0,
    right: 0,
    alignItems: "center",
    zIndex: 2,
  },
  handleBar: {
    width: 36,
    height: 5,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  scroll: { flexGrow: 0 },

  card1: {
    backgroundColor: "#fff",
    borderRadius: 28,
    marginHorizontal: 0,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
  },
  card1Head: {
    height: 28,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  card1Title: {
    fontSize: 22,
    fontWeight: "600",
    color: "#1F1F23",
    flexShrink: 1,
  },
  closeBtn: {
    width: 44,
    height: 44,
    marginRight: -12,
    alignItems: "center",
    justifyContent: "center",
  },
  upgradeBanner: {
    marginTop: 17,
    height: 88,
    borderRadius: 24,
    backgroundColor: "#F0F0F3",
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 20,
  },
  upgradeImg: { width: 48, height: 48 },
  upgradeTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1F1F23",
    lineHeight: 22,
  },
  upgradeSub: {
    marginTop: 2,
    fontSize: 15,
    lineHeight: 17,
    color: "#8A8A96",
  },
  steps: { marginTop: 20, gap: 26 },
  stepRow: { flexDirection: "row", gap: 17 },
  stepNum: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumText: { color: "#fff", fontSize: 16, fontWeight: "500" },
  stepText: { fontSize: 17, lineHeight: 20, color: "#1F1F23", flex: 1 },

  card2: {
    marginTop: 4,
    backgroundColor: "#fff",
    borderRadius: 28,
    paddingTop: 12,
    paddingBottom: 16,
    marginBottom: 4,
  },
  card2Title: {
    height: 28,
    paddingHorizontal: 16,
    fontSize: 24,
    fontWeight: "600",
    color: "#1F1F23",
    textAlignVertical: "center",
  },
  methodsRow: {
    marginTop: 17,
    gap: 6,
    paddingHorizontal: 16,
    paddingRight: 32,
  },
  methodTile: {
    width: 90,
    height: 84,
    borderRadius: 24,
    padding: 12,
    justifyContent: "space-between",
    overflow: "visible",
  },
  methodLogo: { width: 24, height: 24, borderRadius: 6 },
  methodBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    backgroundColor: "rgba(0,0,0,0.1)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 999,
  },
  methodBadgeText: { fontSize: 9, fontWeight: "600", color: "#8A8A96" },
  methodLabel: {
    fontSize: 16,
    fontWeight: "500",
    lineHeight: 17,
    color: "#1F1F23",
  },

  card3: {
    marginTop: 4,
    backgroundColor: "#fff",
    borderRadius: 28,
    padding: 16,
    marginBottom: 4,
  },
  flowTitle: { fontSize: 20, fontWeight: "600", color: "#1F1F23" },
  flowSub: {
    marginTop: 4,
    fontSize: 14,
    lineHeight: 18,
    color: "#8A8A96",
  },
  flowGap: { marginTop: 16, gap: 12 },
  fieldLabel: { fontSize: 14, fontWeight: "500", color: "#1F1F23" },
  input: {
    height: 48,
    borderRadius: 16,
    backgroundColor: "#F0F0F3",
    paddingHorizontal: 16,
    fontSize: 16,
    color: "#1F1F23",
  },
  continueBtn: {
    height: 48,
    borderRadius: 24,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
  },
  continueBtnText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  errorText: { fontSize: 13, color: "#DC2626" },

  yellowBox: {
    marginTop: 12,
    borderRadius: 16,
    backgroundColor: "#FFF4C2",
    padding: 16,
  },
  yellowText: { fontSize: 13, color: "#8A6D00" },
  yellowNumber: {
    marginTop: 4,
    fontSize: 16,
    fontWeight: "600",
    color: "#1F1F23",
  },
  ussdBtn: {
    marginTop: 12,
    height: 44,
    borderRadius: 20,
    backgroundColor: "#FFCC00",
    alignItems: "center",
    justifyContent: "center",
  },
  ussdBtnText: { color: "#000", fontSize: 15, fontWeight: "700" },
  yellowHint: { marginTop: 8, fontSize: 12, color: "#8A6D00" },

  chipsRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  chipActive: { backgroundColor: "#2563EB", borderColor: "#2563EB" },
  chipText: { fontSize: 13, fontWeight: "500", color: "#1F1F23" },
  chipTextActive: { color: "#fff" },
  receiptBtn: {
    height: 40,
    borderRadius: 20,
    backgroundColor: "#2563EB",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-start",
    paddingHorizontal: 16,
  },
  receiptBtnText: { color: "#fff", fontSize: 14, fontWeight: "600" },
  receiptPreview: {
    marginTop: 4,
    width: 96,
    height: 96,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E5E5EA",
  },
  whatsappBtn: {
    height: 48,
    borderRadius: 24,
    backgroundColor: "#25D366",
    alignItems: "center",
    justifyContent: "center",
  },
  whatsappBtnText: { color: "#fff", fontSize: 16, fontWeight: "600" },
  whatsappHint: {
    fontSize: 12,
    color: "#8A8A96",
    textAlign: "center",
  },

  toast: {
    position: "absolute",
    left: "50%",
    marginLeft: -90,
    bottom: 96,
    backgroundColor: "#1F1F23",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 16,
    maxWidth: 320,
  },
  toastText: { color: "#fff", fontSize: 15, fontWeight: "500" },
});
