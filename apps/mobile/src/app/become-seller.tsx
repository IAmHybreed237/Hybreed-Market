import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Keyboard,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CssGradient } from "../components/CssGradient";
import { WhatsAppGate } from "../components/WhatsAppGate";
import {
  API_URL,
  getAuthToken,
} from "../lib/api";
import {
  applyToBeSeller,
  cancelSellerApplication,
  getCustomer,
  getSellerState,
  type Customer,
  type SellerApplication,
  type SellerState,
} from "../lib/data";

const C = {
  bg: "#F5F5F7",
  card: "#FFFFFF",
  tile: "#F0F0F3",
  text: "#1F1F23",
  muted: "#6B6B76",
  faint: "#8A8A96",
  border: "#E4E4EA",
  blue: "#2563EB",
  green: "#16A34A",
  amber: "#B45309",
  red: "#DC2626",
};

const BRAND_GRADIENT = {
  angle: 135,
  stops: [
    { offset: 0, color: "#2563EB" },
    { offset: 0.25, color: "#6D28D9" },
    { offset: 0.45, color: "#C026D3" },
    { offset: 0.65, color: "#F59E0B" },
    { offset: 0.85, color: "#F97316" },
    { offset: 1, color: "#FBBF24" },
  ],
};

const CITIES = ["Buea", "Douala", "Yaoundé", "Bamenda"];
const CATEGORIES = [
  "Fashion & thrift",
  "Shoes & bags",
  "Phones & accessories",
  "Hair, wigs & beauty",
  "Food & groceries",
  "Drinks & provisions",
  "Tailoring & fabrics",
  "Electronics",
  "Home & living",
  "Babies & kids",
];
const SLOTS = [
  { key: "morning", label: "Morning", sub: "9am - 12pm" },
  { key: "afternoon", label: "Afternoon", sub: "12pm - 3pm" },
  { key: "evening", label: "Evening", sub: "3pm - 6pm" },
] as const;

const fmtDay = (d: Date) =>
  d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const fmtWhen = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      })
    : null;

const Chip = ({
  label,
  sub,
  active,
  onPress,
}: {
  label: string;
  sub?: string;
  active: boolean;
  onPress: () => void;
}) => (
  <Pressable
    onPress={onPress}
    style={[styles.chip, active && styles.chipActive]}
  >
    <Text style={[styles.chipLabel, active && styles.chipLabelActive]}>
      {label}
    </Text>
    {sub ? (
      <Text style={[styles.chipSub, active && styles.chipLabelActive]}>{sub}</Text>
    ) : null}
  </Pressable>
);

const Field = ({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) => (
  <View>
    <Text style={styles.fieldLabel}>{label}</Text>
    <TextInput
      style={styles.input}
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={C.faint}
    />
  </View>
);

export default function BecomeSellerScreen() {
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<SellerState | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [gateOpen, setGateOpen] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const [shop, setShop] = useState("");
  const [cats, setCats] = useState<string[]>([]);
  const [otherCat, setOtherCat] = useState("");
  const [city, setCity] = useState<string>("Buea");
  const [customCity, setCustomCity] = useState("");
  const [meetAt, setMeetAt] = useState("");
  const [dayIdx, setDayIdx] = useState<number | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [physShop, setPhysShop] = useState<boolean | null>(null);
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() + 1 + i);
      return d;
    }),
    [],
  );

  const effectiveCity = city === "Other" ? customCity.trim() : city;
  const isVisit = effectiveCity.toLowerCase() === "buea";

  const load = async (cust?: Customer | null) => {
    const c = cust !== undefined ? cust : customer;
    if (!c) {
      setState(null);
      setLoaded(true);
      return;
    }
    const s = await getSellerState();
    setState(s ?? { application: null, seller: null, pending_questions: 0 });
    setLoaded(true);
  };

  useEffect(() => {
    (async () => {
      const token = await getAuthToken();
      setAuthed(!!token);
      if (!token) {
        setGateOpen(true);
        setLoaded(true);
        return;
      }
      const c = await getCustomer();
      setCustomer(c);
      if (c?.phone) setPhone(c.phone);
      await load(c ?? null);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const otherOn = cats.includes("Other");
  const canSubmit =
    shop.trim().length >= 2 &&
    cats.length > 0 &&
    (!otherOn || otherCat.trim().length >= 2) &&
    effectiveCity.length >= 2 &&
    physShop !== null &&
    (isVisit ? meetAt.trim().length >= 5 && dayIdx !== null && slot !== null : slot !== null);

  const submit = async () => {
    if (!canSubmit || busy) return;
    setBusy(true);
    setError(null);
    const res = await applyToBeSeller({
      business_name: shop.trim(),
      what_they_sell: cats
        .map(c => (c === "Other" ? otherCat.trim() : c))
        .join(", "),
      city: effectiveCity,
      visit_location: isVisit ? meetAt.trim() : undefined,
      preferred_day: dayIdx !== null ? days[dayIdx].toISOString() : undefined,
      preferred_slot: slot ?? undefined,
      has_physical_shop: !!physShop,
      contact_phone: phone.trim() || undefined,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message ?? "Could not send your application");
      return;
    }
    await load();
  };

  const cancel = async () => {
    setBusy(true);
    await cancelSellerApplication();
    await load();
    setBusy(false);
  };

  const app: SellerApplication | null = state?.application ?? null;
  const seller = state?.seller ?? null;
  const activeApp =
    app && (app.status === "new" || app.status === "confirmed") ? app : null;

  return (
    <View style={styles.root}>
      {/* fixed gradient header — pinned like the homepage header */}
      <View
        style={[
          styles.header,
          { paddingTop: insets.top, height: insets.top + 56 },
        ]}
      >
        <CssGradient
          angle={BRAND_GRADIENT.angle}
          stops={BRAND_GRADIENT.stops}
        />
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={24} color="#fff" />
        </Pressable>
        <View style={styles.navCenter} pointerEvents="none">
          <Text style={styles.headerTitle}>Become a seller</Text>
        </View>
      </View>

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          padding: 16,
          paddingBottom: insets.bottom + 32,
        }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        automaticallyAdjustKeyboardInsets
      >
        <Pressable style={{ flexGrow: 1 }} onPress={Keyboard.dismiss}>
        {!loaded ? (
          <ActivityIndicator color={C.text} style={{ marginTop: 60 }} />
        ) : seller && seller.status === "open" ? (
          /* ================= MY SHOP ================= */
          <View style={styles.card}>
            <View style={styles.shopRow}>
              {seller.logo ? (
                <Image
                  source={{ uri: seller.logo.replace("/svg", "/png") }}
                  style={styles.shopLogo}
                  contentFit="cover"
                />
              ) : (
                <View style={styles.shopLogoFallback}>
                  <Text style={styles.shopLogoInitial}>
                    {seller.name.charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.shopName}>{seller.name}</Text>
                <View style={styles.statusRow}>
                  <View style={styles.statusDot} />
                  <Text style={styles.statusLive}>Your shop is live</Text>
                </View>
              </View>
            </View>

            {(state?.pending_questions ?? 0) > 0 && (
              <View style={styles.alertRow}>
                <Ionicons name="chatbubble-ellipses" size={16} color={C.amber} />
                <Text style={styles.alertText}>
                  {state!.pending_questions} question
                  {state!.pending_questions === 1 ? "" : "s"} waiting for your answer
                </Text>
              </View>
            )}

            <Pressable
              style={styles.cta}
              onPress={() => Linking.openURL(`${API_URL}/seller`)}
            >
              <Text style={styles.ctaText}>Open seller dashboard</Text>
            </Pressable>
            <Text style={styles.hint}>
              Manage products, orders and payouts in the seller dashboard.
            </Text>
          </View>
        ) : seller ? (
          /* ================= SHOP NOT OPEN (suspended/terminated) ================= */
          <View style={styles.card}>
            <View style={styles.shopRow}>
              <View style={styles.shopLogoFallback}>
                <Text style={styles.shopLogoInitial}>
                  {seller.name.charAt(0).toUpperCase()}
                </Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.shopName}>{seller.name}</Text>
                <Text style={[styles.statusLive, { color: C.red }]}>
                  Shop {seller.status}
                </Text>
              </View>
            </View>
            <Text style={styles.hint}>
              Your shop is not accepting orders right now. Contact the Hybreed
              team for help.
            </Text>
          </View>
        ) : activeApp ? (
          /* ================= APPLICATION IN PROGRESS ================= */
          <View style={styles.card}>
            <View style={styles.pendingBadge}>
              <Ionicons name="time" size={16} color={C.blue} />
              <Text style={styles.pendingBadgeText}>
                {activeApp.status === "confirmed"
                  ? activeApp.channel === "visit"
                    ? "Visit confirmed"
                    : "Call confirmed"
                  : "Application received"}
              </Text>
            </View>
            <Text style={styles.pendingTitle}>{activeApp.business_name}</Text>
            <Text style={styles.pendingBody}>
              {activeApp.status === "confirmed"
                ? activeApp.channel === "visit"
                  ? `Our agent will meet you at ${activeApp.visit_location} on ${fmtWhen(activeApp.scheduled_at)}. Keep your phone close - they will call before arriving.`
                  : `We will call you on ${activeApp.contact_phone} at ${fmtWhen(activeApp.scheduled_at)} to finish setting up your shop.`
                : activeApp.channel === "visit"
                  ? "Our team is scheduling your visit. We will reach out shortly to confirm a time."
                  : "Our team will call you shortly to finish setting up your shop."}
            </Text>
            <Pressable onPress={cancel} disabled={busy}>
              <Text style={styles.cancelLink}>
                {busy ? "Cancelling…" : "Cancel application"}
              </Text>
            </Pressable>
          </View>
        ) : (
          /* ================= APPLY FORM ================= */
          <>
            <View style={styles.heroCard}>
              <Text style={styles.heroTitle}>We come to you</Text>
              <Text style={styles.heroBody}>
                No forms, no jargon. Tell us about your business and our team
                sets everything up - in Buea an agent visits you, anywhere
                else we onboard by call.
              </Text>
              {[
                { n: "1", t: "Tell us about your shop", d: "Takes under a minute" },
                { n: "2", t: "We visit or call you", d: "We gather the details and set you up" },
                { n: "3", t: "Your shop goes live", d: "Start selling and still shop as usual" },
              ].map(s => (
                <View key={s.n} style={styles.stepRow}>
                  <View style={styles.stepNum}>
                    <Text style={styles.stepNumText}>{s.n}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.stepTitle}>{s.t}</Text>
                    <Text style={styles.stepSub}>{s.d}</Text>
                  </View>
                </View>
              ))}
            </View>

            <View style={styles.heroCard}>
              <Field
                label="Shop name"
                value={shop}
                onChange={setShop}
                placeholder="e.g. Mola's Fashion"
              />

              <Text style={styles.fieldLabel}>What do you sell?</Text>
              <View style={styles.chips}>
                {[...CATEGORIES, "Other"].map(c => (
                  <Chip
                    key={c}
                    label={c}
                    active={cats.includes(c)}
                    onPress={() =>
                      setCats(prev =>
                        prev.includes(c)
                          ? prev.filter(x => x !== c)
                          : [...prev, c],
                      )
                    }
                  />
                ))}
              </View>
              {otherOn && (
                <TextInput
                  style={styles.input}
                  value={otherCat}
                  onChangeText={setOtherCat}
                  placeholder="Tell us what you sell"
                  placeholderTextColor={C.faint}
                />
              )}

              <Text style={styles.fieldLabel}>Which city are you in?</Text>
              <View style={styles.chips}>
                {[...CITIES, "Other"].map(c => (
                  <Chip
                    key={c}
                    label={c}
                    active={city === c}
                    onPress={() => setCity(c)}
                  />
                ))}
              </View>
              {city === "Other" && (
                <TextInput
                  style={styles.input}
                  value={customCity}
                  onChangeText={setCustomCity}
                  placeholder="Type your city"
                  placeholderTextColor={C.faint}
                />
              )}

              {isVisit ? (
                <>
                  <View style={styles.visitNote}>
                    <Ionicons name="person" size={15} color={C.blue} />
                    <Text style={styles.visitNoteText}>
                      An agent will come to you in Buea - pick where and when.
                    </Text>
                  </View>
                  <Field
                    label="Where should we meet you?"
                    value={meetAt}
                    onChange={setMeetAt}
                    placeholder="e.g. Molyko, beside the stadium junction"
                  />
                  <Text style={styles.fieldLabel}>Preferred day</Text>
                  <View style={styles.chips}>
                    {days.map((d, i) => (
                      <Chip
                        key={i}
                        label={fmtDay(d)}
                        active={dayIdx === i}
                        onPress={() => setDayIdx(i)}
                      />
                    ))}
                  </View>
                </>
              ) : (
                <>
                  <View style={styles.visitNote}>
                    <Ionicons name="call" size={15} color={C.blue} />
                    <Text style={styles.visitNoteText}>
                      We will call you to set everything up.
                    </Text>
                  </View>
                  <Field
                    label="Best number to reach you"
                    value={phone}
                    onChange={setPhone}
                    placeholder="6XX XX XX XX"
                  />
                </>
              )}

              <Text style={styles.fieldLabel}>Preferred time</Text>
              <View style={styles.chips}>
                {SLOTS.map(s => (
                  <Chip
                    key={s.key}
                    label={s.label}
                    sub={s.sub}
                    active={slot === s.key}
                    onPress={() => setSlot(s.key)}
                  />
                ))}
              </View>

              <Text style={styles.fieldLabel}>Do you have a physical shop?</Text>
              <View style={styles.chips}>
                <Chip
                  label="Yes"
                  active={physShop === true}
                  onPress={() => setPhysShop(true)}
                />
                <Chip
                  label="Not yet"
                  active={physShop === false}
                  onPress={() => setPhysShop(false)}
                />
              </View>

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <Pressable
                style={[styles.cta, (!canSubmit || busy) && { opacity: 0.5 }]}
                disabled={!canSubmit || busy}
                onPress={submit}
              >
                <Text style={styles.ctaText}>
                  {busy
                    ? "Sending…"
                    : isVisit
                      ? "Request an agent visit"
                      : "Request an onboarding call"}
                </Text>
              </Pressable>
            </View>
          </>
        )}
        </Pressable>
      </ScrollView>

      <WhatsAppGate
        visible={gateOpen}
        reason="Sign in to apply for a seller account."
        onDone={async c => {
          setGateOpen(false);
          setAuthed(true);
          setCustomer(c);
          if (c?.phone) setPhone(c.phone);
          await load(c);
        }}
        onClose={() => {
          setGateOpen(false);
          if (authed === false) router.back();
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  header: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    overflow: "hidden",
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  navCenter: {
    flex: 1,
    alignItems: "center",
    marginRight: 40,
  },
  headerTitle: { fontSize: 17, fontWeight: "700", color: "#fff" },
  card: {
    backgroundColor: C.card,
    borderRadius: 20,
    padding: 18,
    marginBottom: 14,
  },
  heroCard: {
    backgroundColor: C.card,
    borderRadius: 20,
    padding: 20,
    marginBottom: 14,
    marginHorizontal: -16,
  },

  heroTitle: { fontSize: 22, fontWeight: "700", color: C.text },
  heroBody: { fontSize: 15, color: C.muted, lineHeight: 21, marginTop: 6, marginBottom: 16 },
  stepRow: { flexDirection: "row", gap: 12, alignItems: "center", paddingVertical: 8 },
  stepNum: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: C.tile,
    alignItems: "center",
    justifyContent: "center",
  },
  stepNumText: { fontSize: 14, fontWeight: "700", color: C.text },
  stepTitle: { fontSize: 16, fontWeight: "600", color: C.text },
  stepSub: { fontSize: 14, color: C.muted, marginTop: 1 },
  fieldLabel: {
    fontSize: 20,
    fontWeight: "700",
    color: C.text,
    marginBottom: 10,
    marginTop: 6,
  },
  input: {
    backgroundColor: C.tile,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 16,
    color: C.text,
    marginBottom: 14,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 14 },
  chip: {
    backgroundColor: C.tile,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  chipActive: { backgroundColor: C.text },
  chipLabel: { fontSize: 14, fontWeight: "600", color: C.text },
  chipSub: { fontSize: 12, color: C.faint, marginTop: 1 },
  chipLabelActive: { color: "#fff" },
  visitNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#EFF6FF",
    borderRadius: 12,
    padding: 10,
    marginBottom: 14,
  },
  visitNoteText: { fontSize: 14, color: C.blue, flex: 1 },
  error: { color: C.red, fontSize: 14, marginBottom: 8 },
  cta: {
    backgroundColor: C.text,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 4,
  },
  ctaText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  hint: { fontSize: 13, color: C.faint, marginTop: 10, textAlign: "center" },
  pendingBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    backgroundColor: "#EFF6FF",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  pendingBadgeText: { fontSize: 13, fontWeight: "700", color: C.blue },
  pendingTitle: { fontSize: 20, fontWeight: "700", color: C.text, marginTop: 12 },
  pendingBody: { fontSize: 15, color: C.muted, lineHeight: 22, marginTop: 8 },
  cancelLink: {
    fontSize: 14,
    fontWeight: "600",
    color: C.red,
    marginTop: 16,
    alignSelf: "center",
  },
  shopRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  shopLogo: { width: 56, height: 56, borderRadius: 16, backgroundColor: C.tile },
  shopLogoFallback: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: C.text,
    alignItems: "center",
    justifyContent: "center",
  },
  shopLogoInitial: { fontSize: 22, fontWeight: "700", color: "#fff" },
  shopName: { fontSize: 20, fontWeight: "700", color: C.text },
  statusRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 3 },
  statusDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.green },
  statusLive: { fontSize: 14, fontWeight: "600", color: C.green },
  alertRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFBEB",
    borderRadius: 12,
    padding: 10,
    marginTop: 14,
  },
  alertText: { fontSize: 14, fontWeight: "600", color: C.amber, flex: 1 },
});
