import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import React, { useEffect, useRef, useState } from "react";
import {
  AppState,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import {
  requestWhatsAppOtp,
  verifyWhatsAppOtp,
  type Customer,
} from "../lib/data";
import { theme } from "../theme";

const colors = theme.colors;

type Step = "phone" | "code" | "name";

/**
 * The whole signup/login UX: a bottom sheet asking for the WhatsApp number,
 * then the 6-digit code sent to it. New numbers get one extra step — their
 * name — after the code verifies. Returning users only ever see one field.
 * On success the parent's `onDone` resumes the original action.
 */
export const WhatsAppGate = ({
  visible,
  reason,
  initialPhone,
  initialName,
  onDone,
  onClose,
}: {
  visible: boolean;
  reason: string;
  initialPhone?: string;
  initialName?: string;
  onDone: (customer: Customer) => void;
  onClose: () => void;
}) => {
  const [step, setStep] = useState<Step>("phone");
  const [whatsapp, setWhatsapp] = useState(initialPhone ?? "");
  const [name, setName] = useState(initialName ?? "");
  const [code, setCode] = useState("");
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [resendIn, setResendIn] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);
  const [prevVisible, setPrevVisible] = useState(visible);

  // fresh state each time the sheet opens (render-phase adjust on prop change)
  if (visible !== prevVisible) {
    setPrevVisible(visible);
    if (visible) {
      setStep("phone");
      setWhatsapp(initialPhone ?? "");
      setName(initialName ?? "");
      setCode("");
      setChallengeId(null);
      setResendIn(0);
      setError(null);
    }
  }

  const digits = whatsapp.replace(/[^\d]/g, "");
  const phoneValid =
    digits.length === 9 ? digits.startsWith("6") : digits.length === 12;

  // resend countdown
  const resending = resendIn > 0;
  useEffect(() => {
    if (!resending) return;
    const t = setInterval(() => setResendIn(s => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, [resending]);

  const requestCode = async () => {
    if (!phoneValid || busy) return;
    setBusy(true);
    setError(null);
    const res = await requestWhatsAppOtp(whatsapp);
    setBusy(false);
    if (!res.ok || !res.challenge_id) {
      setError(res.message ?? "Could not send the code");
      return;
    }
    setChallengeId(res.challenge_id);
    setResendIn(res.resend_in ?? 60);
    // dev fallback when WhatsApp config/template isn't set: prefill the code
    if (res.dev_otp) setCode(res.dev_otp);
    else setCode("");
    setStep("code");
  };

  const verify = async (verifyCode: string) => {
    if (!challengeId || busyRef.current || verifyCode.length !== 6) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    const res = await verifyWhatsAppOtp({
      challenge_id: challengeId,
      code: verifyCode,
    });
    setBusy(false);
    busyRef.current = false;
    if (res.ok && res.customer) {
      onDone(res.customer);
    } else if (res.ok && res.needs_name) {
      setStep("name");
    } else {
      setError(res.message ?? "That code is not right — try again");
      setCode("");
    }
  };

  const verifyRef = useRef(verify);
  verifyRef.current = verify;

  // Clipboard autofill: the WhatsApp message has a copy-code button, so the
  // typical flow is copy → switch back → done. When the app returns to the
  // foreground with a bare 6-digit clipboard, that is almost certainly the
  // code — fill it in (which auto-submits) with zero typing.
  useEffect(() => {
    if (step !== "code" || !visible) return;
    const sub = AppState.addEventListener("change", state => {
      if (state !== "active") return;
      Clipboard.getStringAsync()
        .then(text => {
          const trimmed = text.trim();
          if (/^\d{6}$/.test(trimmed)) {
            setCode(trimmed);
            void verifyRef.current(trimmed);
          }
        })
        .catch(() => {});
    });
    return () => sub.remove();
  }, [step, visible]);

  const finishSignup = async () => {
    const trimmed = name.trim();
    if (!challengeId || trimmed.length < 2 || busy) return;
    setBusy(true);
    setError(null);
    const res = await verifyWhatsAppOtp({
      challenge_id: challengeId,
      name: trimmed,
    });
    setBusy(false);
    if (res.ok && res.customer) {
      onDone(res.customer);
    } else {
      setError(res.message ?? "Could not finish sign-up");
    }
  };

  const resend = () => {
    if (resendIn > 0 || busy) return;
    setCode("");
    requestCode();
  };

  const title =
    step === "phone"
      ? "Almost there"
      : step === "code"
        ? "Enter the code"
        : "What should we call you?";

  return (
    <Modal
      transparent
      visible={visible}
      animationType="slide"
      onRequestClose={() => {
        if (!busy) onClose();
      }}
    >
      <KeyboardAvoidingView
        style={styles.root}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable
          style={styles.backdrop}
          onPress={() => {
            if (!busy) onClose();
          }}
        />
        <View style={styles.panel}>
          <View style={styles.handle} />
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.reason}>
            {step === "code"
              ? `We sent a 6-digit code to +${digits} on WhatsApp.`
              : reason}
          </Text>

          {step === "phone" && (
            <>
              <Text style={styles.label}>WhatsApp number</Text>
              <View style={styles.phoneRow}>
                <Text style={styles.prefix}>+237</Text>
                <TextInput
                  style={[styles.input, { flex: 1, marginTop: 0 }]}
                  value={whatsapp}
                  onChangeText={setWhatsapp}
                  placeholder="6XX XX XX XX"
                  placeholderTextColor={colors.textTertiary}
                  keyboardType="phone-pad"
                  autoFocus
                  editable={!busy}
                />
              </View>
              <Text style={styles.hint}>
                Use the number you always use - your orders, wallet and
                favorites live on it.
              </Text>
            </>
          )}

          {step === "code" && (
            <>
              <TextInput
                style={styles.codeInput}
                value={code}
                onChangeText={t => {
                  const next = t.replace(/[^\d]/g, "").slice(0, 6);
                  setCode(next);
                  if (next.length === 6) verify(next);
                }}
                placeholder="••••••"
                placeholderTextColor={colors.textTertiary}
                keyboardType="number-pad"
                autoFocus
                editable={!busy}
                maxLength={6}
              />
              <View style={styles.codeFoot}>
                <Pressable onPress={resend} disabled={resendIn > 0 || busy}>
                  <Text
                    style={[
                      styles.link,
                      (resendIn > 0 || busy) && { color: colors.textTertiary },
                    ]}
                  >
                    {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setStep("phone");
                    setCode("");
                    setError(null);
                  }}
                  disabled={busy}
                >
                  <Text style={styles.link}>Wrong number?</Text>
                </Pressable>
              </View>
              <Text style={styles.hint}>
                Tip: tap the copy button on our WhatsApp message, then come
                back - the code fills itself in. If nothing arrives, check
                WhatsApp is online and resend.
              </Text>
            </>
          )}

          {step === "name" && (
            <>
              <Text style={styles.label}>Your name</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="e.g. Amina Njoya"
                placeholderTextColor={colors.textTertiary}
                autoCapitalize="words"
                autoFocus
                editable={!busy}
              />
            </>
          )}

          {error && <Text style={styles.error}>{error}</Text>}

          {(step === "phone" || step === "name") && (
            <Pressable
              style={[
                styles.cta,
                ((step === "phone" && !phoneValid) ||
                  (step === "name" && name.trim().length < 2) ||
                  busy) && { opacity: 0.5 },
              ]}
              disabled={
                (step === "phone" && !phoneValid) ||
                (step === "name" && name.trim().length < 2) ||
                busy
              }
              onPress={step === "phone" ? requestCode : finishSignup}
            >
              <Text style={styles.ctaText}>
                {busy
                  ? "Please wait…"
                  : step === "phone"
                    ? "Send code"
                    : "Finish"}
              </Text>
            </Pressable>
          )}

          <View style={styles.noteRow}>
            <Ionicons
              name="shield-checkmark-outline"
              size={14}
              color={colors.textTertiary}
            />
            <Text style={styles.note}>
              No password needed - a code on WhatsApp proves it is you.
            </Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "flex-end" },
  backdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.45)",
  },
  panel: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    paddingBottom: 28,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: "#E4E4EA",
    marginBottom: 16,
  },
  title: { fontSize: 18, fontWeight: "700", color: "#1F1F23" },
  reason: {
    fontSize: 14,
    color: "#5A5A66",
    marginTop: 4,
    lineHeight: 20,
    marginBottom: 16,
  },
  label: {
    fontSize: 12,
    fontWeight: "600",
    color: "#8A8A96",
    marginBottom: 6,
  },
  input: {
    borderWidth: 1,
    borderColor: "#E4E4EA",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 15,
    color: "#1F1F23",
    marginTop: 0,
    marginBottom: 14,
  },
  phoneRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  prefix: {
    fontSize: 15,
    fontWeight: "600",
    color: "#1F1F23",
    paddingBottom: 14,
  },
  codeInput: {
    borderWidth: 1,
    borderColor: "#E4E4EA",
    borderRadius: 12,
    paddingVertical: 12,
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: 8,
    textAlign: "center",
    color: "#1F1F23",
    marginBottom: 10,
  },
  codeFoot: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  link: { fontSize: 13, fontWeight: "600", color: "#1F1F23" },
  hint: {
    fontSize: 12,
    color: colors.textTertiary,
    lineHeight: 17,
    marginBottom: 12,
  },
  error: { color: "#DC2626", fontSize: 13, marginBottom: 8 },
  cta: {
    backgroundColor: "#1F1F23",
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 4,
  },
  ctaText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  noteRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 12,
    justifyContent: "center",
  },
  note: { fontSize: 12, color: colors.textTertiary },
});
