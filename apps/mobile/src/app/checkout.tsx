import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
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
import {
  applyPromo,

  completeCart,
  createPaymentSession,
  ensurePaymentCollection,
  isNotchPayProvider,
  isPriorityItem,
  isWalletProvider,
  listCartShippingOptions,
  listPaymentProviders,
  pendingSession,
  PRIORITY_FEE,
  removePromo,
  setCartAddress,
  setCartPriority,
  setShippingMethod,
  WALLET_PROMO_CODE,
  WALLET_PROVIDER_ID,
  type PaymentProvider,
  type ShippingOption,
} from "../lib/checkout";
import { trackPurchase } from "../lib/analytics";
import { CART_ID_KEY, useCart } from "../lib/cart";
import { SkeletonBox } from "../components/Skeleton";
import {
  formatPrice,
  getCustomer,
  getWalletStatement,
  mediaAsset,
  syncNotchPayPayment,
  type Cart,
  type CartAddress,
  type Customer,
  type CustomerAddress,
} from "../lib/data";
import { apiFetch } from "../lib/api";
import { WhatsAppGate } from "../components/WhatsAppGate";
import { theme } from "../theme";
import { useT } from "../lib/i18n";

const C = {
  bg: "#F5F5F7",
  card: "#FFFFFF",
  tile: "#F0F0F3",
  text: "#1F1F23",
  muted: "#6B6B76",
  faint: "#8A8A96",
  border: "#E4E4EA",
  blue: "#2563EB",
  blueSoft: "#EFF6FF",
  green: "#16A34A",
  red: "#DC2626",
  amber: "#F59E0B",
};

const addrLine = (a?: CartAddress | CustomerAddress | null) =>
  [a?.address_1, a?.address_2, a?.city, a?.province, a?.country_code?.toUpperCase()]
    .filter(Boolean)
    .join(", ");

const cartAddresses = (c?: Customer | null): CustomerAddress[] =>
  (c?.addresses ?? []).filter(
    a => !a.country_code || a.country_code === "cm",
  );

/* ---------- small UI atoms ---------- */

const Card = ({ children, style }: { children: React.ReactNode; style?: object }) => (
  <View style={[styles.card, style]}>{children}</View>
);

const SectionTitle = ({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) => (
  <View style={styles.sectionTitleRow}>
    <Text style={styles.sectionTitle}>{children}</Text>
    {right}
  </View>
);

const Field = ({
  label,
  value,
  onChange,
  placeholder,
  keyboardType,
  required,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "phone-pad" | "email-address";
  required?: boolean;
}) => (
  <View style={{ marginBottom: 12 }}>
    <Text style={styles.fieldLabel}>
      {label}
      {required ? <Text style={{ color: C.red }}> *</Text> : null}
    </Text>
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={C.faint}
      keyboardType={keyboardType}
      style={styles.input}
    />
  </View>
);

const SheetPanel = createAnimatedComponent(View as any);

/* ---------- address sheet ---------- */

const AddressSheet = ({
  open,
  onClose,
  customer,
  cart,
  onSaved,
}: {
  open: boolean;
  onClose: () => void;
  customer: Customer | null;
  cart: Cart | null;
  onSaved: () => void;
}) => {
  const insets = useSafeAreaInsets();
  const t = useT();
  const [mode, setMode] = useState<"list" | "form">("list");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    address: "",
    city: "",
    region: "",
    email: "",
  });

  const [prevOpen, setPrevOpen] = useState(open);
  if (open !== prevOpen) {
    setPrevOpen(open);
    if (open) {
      setMode("list");
      setError(null);
      setForm({ name: "", phone: "", address: "", city: "", region: "", email: "" });
    }
  }

  const slideY = useSharedValue(500);
  useEffect(() => {
    if (open) {
      slideY.value = 500;
      slideY.value = withTiming(0, {
        duration: 280,
        easing: Easing.bezier(0.32, 0.72, 0, 1),
      });
    }
  }, [open, slideY]);
  const panelAnim = useAnimatedStyle(() => ({
    transform: [{ translateY: slideY.value }],
  }));

  if (!open) return null;
  const addresses = cartAddresses(customer);
  const f = (k: keyof typeof form) => (v: string) => setForm(s => ({ ...s, [k]: v }));

  const save = async () => {
    if (!cart?.id) return;
    if (!form.name.trim() || !form.phone.trim() || !form.address.trim() || !form.city.trim()) {
      setError(t("checkout.err_required"));
      return;
    }
    const parts = form.name.trim().split(/\s+/);
    const address: CartAddress = {
      first_name: parts[0] ?? "",
      last_name: parts.slice(1).join(" ") || parts[0] || "",
      address_1: form.address.trim(),
      city: form.city.trim(),
      province: form.region.trim() || undefined,
      country_code: "cm",
      phone: form.phone.trim(),
    };
    setBusy(true);
    setError(null);
    try {
      await setCartAddress(cart.id, address, form.email.trim() || customer?.email || null);
      onSaved();
      onClose();
    } catch (e: any) {
      setError(e?.message || t("checkout.err_save_address"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.sheetWrap}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Pressable style={styles.sheetScrim} onPress={onClose} />
        <SheetPanel style={[styles.sheet, { paddingBottom: 16 + insets.bottom }, panelAnim]}>
          <View style={styles.sheetHeader}>
            <Text style={styles.sheetTitle}>
              {mode === "list" ? t("checkout.delivery_address") : t("checkout.new_address")}
            </Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityLabel={t("shared.close")}>
              <Ionicons name="close" size={22} color={C.muted} />
            </Pressable>
          </View>
          <ScrollView style={{ flexGrow: 0 }} keyboardShouldPersistTaps="handled">
            {mode === "list" ? (
              <>
                {cart?.shipping_address ? (
                  <Pressable
                    style={[styles.addrOption, styles.addrOptionActive]}
                    onPress={onClose}
                  >
                    <Ionicons name="location" size={18} color={C.blue} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.addrOptionText} numberOfLines={2}>
                        {addrLine(cart.shipping_address)}
                      </Text>
                      <Text style={styles.addrOptionSub}>{t("checkout.current_selection")}</Text>
                    </View>
                  </Pressable>
                ) : null}
                {addresses.map(a => (
                  <Pressable
                    key={a.id}
                    style={styles.addrOption}
                    disabled={busy}
                    onPress={async () => {
                      if (!cart?.id) return;
                      setBusy(true);
                      setError(null);
                      try {
                        await setCartAddress(cart.id, a, customer?.email ?? null);
                        onSaved();
                        onClose();
                      } catch (e: any) {
                        setError(e?.message || t("checkout.err_use_address"));
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    <Ionicons name="location-outline" size={18} color={C.muted} />
                    <Text style={[styles.addrOptionText, { flex: 1 }]} numberOfLines={2}>
                      {addrLine(a)}
                    </Text>
                  </Pressable>
                ))}
                <Pressable style={styles.newAddrBtn} onPress={() => setMode("form")}>
                  <Ionicons name="add-circle-outline" size={18} color={C.blue} />
                  <Text style={styles.newAddrText}>{t("checkout.add_new_address")}</Text>
                </Pressable>
                {addresses.length === 0 && !cart?.shipping_address ? (
                  <Text style={styles.sheetHint}>
                    {t("checkout.no_addresses")}
                  </Text>
                ) : null}
              </>
            ) : (
              <View style={{ paddingHorizontal: 16 }}>
                <Field label={t("checkout.full_name")} value={form.name} onChange={f("name")} placeholder={t("checkout.ph_name")} required />
                <Field label={t("checkout.phone_whatsapp")} value={form.phone} onChange={f("phone")} placeholder="+237 6XX XX XX XX" keyboardType="phone-pad" required />
                <Field label={t("checkout.address_label")} value={form.address} onChange={f("address")} placeholder={t("checkout.ph_address")} required />
                <Field label={t("checkout.city")} value={form.city} onChange={f("city")} placeholder={t("checkout.ph_city")} required />
                <Field label={t("checkout.region")} value={form.region} onChange={f("region")} placeholder={t("checkout.ph_region")} />
                <Field label={t("checkout.email_optional")} value={form.email} onChange={f("email")} placeholder="you@example.com" keyboardType="email-address" />
                {error ? <Text style={styles.errorText}>{error}</Text> : null}
                <Pressable
                  style={[styles.primaryBtn, busy && { opacity: 0.6 }]}
                  disabled={busy}
                  onPress={save}
                >
                  {busy ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.primaryBtnText}>{t("checkout.save_address")}</Text>
                  )}
                </Pressable>
              </View>
            )}
            {mode === "list" && error ? <Text style={[styles.errorText, { paddingHorizontal: 16 }]}>{error}</Text> : null}
          </ScrollView>
        </SheetPanel>
      </KeyboardAvoidingView>
    </Modal>
  );
};

/* ---------- main screen ---------- */

export default function CheckoutScreen() {
  const insets = useSafeAreaInsets();
  const t = useT();
  const { cart, refresh, loading: cartLoading } = useCart();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [walletBalance, setWalletBalance] = useState<number | null>(null);
  const [shipGroups, setShipGroups] = useState<Record<string, ShippingOption[]>>({});

  const [providers, setProviders] = useState<PaymentProvider[]>([]);
  const [providersReady, setProvidersReady] = useState(false);
  const [payBusy, setPayBusy] = useState<string | null>(null);
  const [promoOpen, setPromoOpen] = useState(false);
  const [discountOpen, setDiscountOpen] = useState(false);
  const promoSlideY = useSharedValue(300);
  const promoInputRef = useRef<any>(null);
  useEffect(() => {
    if (promoOpen) {
      promoSlideY.value = 300;
      promoSlideY.value = withTiming(0, {
        duration: 280,
        easing: Easing.bezier(0.32, 0.72, 0, 1),
      });
      const t = setTimeout(() => promoInputRef.current?.focus(), 320);
      return () => clearTimeout(t);
    }
  }, [promoOpen, promoSlideY]);
  const promoPanelAnim = useAnimatedStyle(() => ({
    transform: [{ translateY: promoSlideY.value }],
  }));
  const [promoInput, setPromoInput] = useState("");
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [agreed, setAgreed] = useState(false);
  const [stage, setStage] = useState<"form" | "success" | "pending">("form");
  const [orderRef, setOrderRef] = useState<string | null>(null);
  const [payUrl, setPayUrl] = useState<string | null>(null);
  const [payTxnId, setPayTxnId] = useState<string | null>(null);
  const [addrOpen, setAddrOpen] = useState(false);
  const [gateOpen, setGateOpen] = useState(false);
  const [gateName, setGateName] = useState("");
  const [gatePhone, setGatePhone] = useState("");
  const [deliveryMode, setDeliveryMode] = useState<"delivery" | "pickup">("pickup");
  const [priority, setPriority] = useState(false);
  const [priorityBusy, setPriorityBusy] = useState(false);
  const [payInParts, setPayInParts] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shipApplied = useRef<string | null>(null);

  const currency = (cart?.region?.currency_code ?? cart?.currency_code ?? "xaf").toUpperCase();
  const items = (cart?.items ?? []).filter(i => !isPriorityItem(i));
  const qty = items.reduce((a, i) => a + (i.quantity ?? 1), 0);
  const pipItems = items.filter(i => i.product?.metadata?.pay_in_parts?.enabled);
  const hasPayInParts = pipItems.length > 0;

  // customer + wallet
  useEffect(() => {
    getCustomer().then(c => {
      setCustomer(c);
      if (c) getWalletStatement().then(s => setWalletBalance(s?.balance ?? null));
    });
  }, []);

  // fresh cart fields + shipping options + payment providers
  useEffect(() => {
    void refresh();
  }, [refresh]);

  // the fee item itself is the source of truth — keeps the toggle correct
  // across refreshes and re-entries
  useEffect(() => {
    setPriority((cart?.items ?? []).some(isPriorityItem));
  }, [cart?.items]);

  // applies the first shipping option of every uncovered seller group;
  // refetches the cart so toggling priority mid-session is covered too
  const ensureShippingCoverage = useCallback(
    async (cartId: string) => {
      const groups = await listCartShippingOptions(cartId).catch(() => ({}));
      setShipGroups(groups);
      const fresh = await apiFetch<{ cart?: Cart }>(
        `/store/carts/${cartId}`,
      ).catch(() => null);
      const covered = new Set(
        (fresh?.cart?.shipping_methods ?? [])
          .map((m: any) => m.shipping_option_id)
          .filter(Boolean),
      );
      let applied = false;
      for (const opts of Object.values(groups)) {
        if (opts.length > 0 && !opts.some(o => covered.has(o.id))) {
          try {
            await setShippingMethod(cartId, opts[0].id);
            applied = true;
          } catch {}
        }
      }
      if (applied) await refresh();
    },
    [refresh],
  );

  useEffect(() => {
    if (!cart?.id) return;
    let cancelled = false;
    (async () => {
      const [groups, provs] = await Promise.all([
        listCartShippingOptions(cart.id).catch(() => ({})),
        listPaymentProviders(cart.region_id ?? cart.region?.id).catch(() => []),
      ]);
      if (cancelled) return;
      setShipGroups(groups);
      setProviders(provs);
      setProvidersReady(true);

      if (shipApplied.current !== cart.id) {
        shipApplied.current = cart.id;
        await ensureShippingCoverage(cart.id);
      }
    })();
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart?.id]);

  const onTogglePriority = async (v: boolean) => {
    if (!cart?.id || priorityBusy) return;
    setPriority(v);
    setPriorityBusy(true);
    try {
      await setCartPriority(cart.id, v, cart.items ?? []);
      // the fee item adds a "Hybreed Services" seller group needing a method
      await ensureShippingCoverage(cart.id);
      await refresh();
    } catch {
      setPriority(!v);
    } finally {
      setPriorityBusy(false);
    }
  };

  // ---- shipping selection state ----
  const selectedMethodFor = useCallback(
    (sellerId: string, opts: ShippingOption[]) => {
      const ids = new Set(opts.map(o => o.id));
      return cart?.shipping_methods?.find(
        m => m.shipping_option_id && ids.has(m.shipping_option_id),
      );
    },
    [cart?.shipping_methods],
  );

  const sellersCovered = useMemo(() => {
    const keys = Object.keys(shipGroups);
    return keys.length > 0 && keys.every(k => !!selectedMethodFor(k, shipGroups[k]));
  }, [shipGroups, selectedMethodFor]);

  const shippingTotal = Number(cart?.shipping_total ?? cart?.shipping_methods?.reduce((a, m) => a + Number(m.amount ?? 0), 0) ?? 0);
  const [etaText] = useState(() =>
    new Date(Date.now() + 86400000).toLocaleDateString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
    }),
  );

  // ---- payment selection ----
  const sessions = cart?.payment_collection?.payment_sessions ?? [];
  const sessionFor = (providerId: string, channel?: string) =>
    sessions.find(
      s =>
        s.provider_id === providerId &&
        (!channel || (s.data as any)?.notchpay_channel === channel),
    );
  const hasSession = sessions.length > 0;

  const selectPayment = async (providerId: string, channel?: string) => {
    if (!cart?.id || payBusy) return;
    const key = channel ? `${providerId}:${channel}` : providerId;
    if (sessionFor(providerId, channel)) return;
    setPayBusy(key);
    setError(null);
    try {
      const walletPromo = cart.promotions?.find(p => p.code === WALLET_PROMO_CODE);
      if (isWalletProvider(providerId)) {
        if (!walletPromo) await applyPromo(cart.id, WALLET_PROMO_CODE);
      } else if (walletPromo) {
        await removePromo(cart.id, walletPromo.id);
      }
      const collection =
        cart.payment_collection?.id ??
        (await ensurePaymentCollection(cart.id)).id;
      const addr = cart.shipping_address;
      const data = isNotchPayProvider(providerId)
        ? {
            notchpay_channel: channel,
            customer_email: customer?.email ?? undefined,
            customer_phone:
              (customer?.metadata?.momo as { number?: string } | undefined)
                ?.number ??
              addr?.phone ??
              customer?.phone ??
              undefined,
            customer_name:
              [addr?.first_name, addr?.last_name].filter(Boolean).join(" ") ||
              undefined,
          }
        : undefined;
      await createPaymentSession(collection, providerId, data);
      await refresh();
    } catch (e: any) {
      setError(e?.message || t("checkout.err_payment"));
    } finally {
      setPayBusy(null);
    }
  };

  // ---- promo ----
  const submitPromo = async () => {
    const code = promoInput.trim();
    if (!code || !cart?.id || promoBusy) return;
    setPromoBusy(true);
    setPromoError(null);
    try {
      await applyPromo(cart.id, code);
      setPromoInput("");
      await refresh();
      setPromoOpen(false);
    } catch (e: any) {
      setPromoError(e?.message || t("checkout.invalid_code"));
    } finally {
      setPromoBusy(false);
    }
  };

  // ---- place order ----
  const canPlace =
    !!cart?.shipping_address && sellersCovered && hasSession && agreed && !busy;

  const placeOrder = async () => {
    if (!cart || busy) return;

    // Guests verify at this moment: the delivery name + WhatsApp number on
    // the shipping address prefills the gate; the OTP proves the number.
    if (!customer) {
      const addr = cart.shipping_address;
      const name = [addr?.first_name, addr?.last_name]
        .filter(Boolean)
        .join(" ")
        .trim();
      const phone = addr?.phone?.trim() ?? "";
      if (!name || !phone) {
        setError(t("checkout.err_guest_fields"));
        return;
      }
      setGateName(name);
      setGatePhone(phone);
      setGateOpen(true);
      return;
    }
    await finishOrder();
  };

  // runs once the gate hands back a verified customer: hand the guest cart
  // over, then continue straight into the order
  const onGateDone = async (c: Customer) => {
    setGateOpen(false);
    setCustomer(c);
    if (cart) {
      await apiFetch(`/store/carts/${cart.id}/customer`, {
        method: "POST",
        auth: true,
      }).catch(() => {});
    }
    await finishOrder();
  };

  const finishOrder = async () => {
    if (!cart) return;
    setBusy("order");
    setError(null);

    const session = pendingSession(cart) ?? sessions[0];
    const authUrl = (session?.data as any)?.authorization_url as string | undefined;
    const isMomo = isNotchPayProvider(session?.provider_id);
    const res = await completeCart(cart);
    if (!res.ok) {
      setError(res.error || t("checkout.err_order"));
      setBusy(null);
      return;
    }
    setOrderRef(res.orderGroupId ?? res.orderId ?? null);
    // strongest behavioral signal there is — actual money spent
    trackPurchase(
      items.map(item => ({
        id: item.product_id ?? "",
        price: item.unit_price ?? null,
      })).filter(item => item.id),
    );
    await AsyncStorage.removeItem(CART_ID_KEY);
    await refresh();
    if (isMomo && authUrl) {
      setPayUrl(authUrl);
      setPayTxnId(
        (session?.data as any)?.notchpay_transaction_id ??
          (session?.data as any)?.id ??
          null,
      );
      setStage("pending");
      Linking.openURL(authUrl).catch(() => {});
    } else {
      setStage("success");
    }
    setBusy(null);
  };

  // returning from the hosted checkout page re-verifies the payment and
  // silently captures the payer's MoMo number onto their profile
  useEffect(() => {
    if (stage !== "pending" || !payTxnId) return;
    const sub = AppState.addEventListener("change", s => {
      if (s !== "active") return;
      void syncNotchPayPayment(payTxnId).then(r => {
        if (r?.status === "complete" || r?.status === "success") {
          setStage("success");
        }
      });
    });
    return () => sub.remove();
  }, [stage, payTxnId]);

  /* ---------- derived display ---------- */
  const discount = Number(cart?.discount_total ?? 0);
  const itemTotal = Number(cart?.item_subtotal ?? cart?.subtotal ?? cart?.total ?? 0);
  const total = Number(cart?.total ?? 0);
  const appliedPromo = cart?.promotions?.find(p => p.code !== WALLET_PROMO_CODE);
  const undiscountedTotal = items.reduce((a, i) => {
    const p = i.compare_at_unit_price ?? i.unit_price ?? 0;
    return a + p * (i.quantity ?? 1);
  }, 0);
  const productDiscount = items.reduce((a, i) => {
    const cmp = i.compare_at_unit_price;
    const unit = i.unit_price;
    return cmp != null && unit != null && cmp > unit
      ? a + (cmp - unit) * (i.quantity ?? 1)
      : a;
  }, 0);
  const walletPromoApplied = !!cart?.promotions?.some(p => p.code === WALLET_PROMO_CODE);
  const walletDiscount = walletPromoApplied ? Math.round(itemTotal * 0.03) : 0;
  const promoDiscount = Math.max(0, discount - walletDiscount);
  const totalDiscount = productDiscount + discount;

  const paymentTiles: { key: string; providerId: string; channel?: string; title: string; sub: string; icon: keyof typeof Ionicons.glyphMap; img?: number }[] = [];
  paymentTiles.push({
    key: WALLET_PROVIDER_ID,
    providerId: WALLET_PROVIDER_ID,
    title: "HB Wallet",
    sub: walletBalance != null ? `${Math.round(walletBalance).toLocaleString()} XAF` : t("checkout.top_up_pay"),
    icon: "wallet-outline",
    img: require("../../assets/img/wallet/wallet.png"),
  });
  for (const p of providers) {
    if (isNotchPayProvider(p.id)) {
      paymentTiles.push(
        { key: `${p.id}:cm.mtn`, providerId: p.id, channel: "cm.mtn", title: "MTN MoMo", sub: t("checkout.mobile_money"), icon: "phone-portrait-outline", img: require("../../assets/img/payments/mtn-momo.png") },
        { key: `${p.id}:cm.orange`, providerId: p.id, channel: "cm.orange", title: "Orange Money", sub: t("checkout.mobile_money"), icon: "phone-portrait-outline", img: require("../../assets/img/payments/orange-money.png") },
      );
    }
  }

  /* ---------- stages ---------- */
  if (stage !== "form") {
    const isPending = stage === "pending";
    return (
      <View style={[styles.page, { paddingTop: insets.top }]}>
        <View style={styles.successWrap}>
          <View style={[styles.successIcon, isPending && { backgroundColor: "#FFFBED" }]}>
            <Ionicons
              name={isPending ? "time-outline" : "checkmark"}
              size={40}
              color={isPending ? C.amber : C.green}
            />
          </View>
          <Text style={styles.successTitle}>
            {isPending ? t("checkout.pending_title") : t("checkout.success_title")}
          </Text>
          <Text style={styles.successSub}>
            {isPending ? t("checkout.pending_sub") : t("checkout.success_sub")}
          </Text>
          {orderRef ? (
            <Text style={styles.orderRef}>{t("checkout.order_ref", { ref: orderRef })}</Text>
          ) : null}
          {isPending && payUrl ? (
            <Pressable
              style={styles.primaryBtn}
              onPress={() => Linking.openURL(payUrl).catch(() => {})}
            >
              <Text style={styles.primaryBtnText}>{t("checkout.open_payment_page")}</Text>
            </Pressable>
          ) : null}
          <Pressable
            style={[styles.primaryBtn, isPending && { backgroundColor: C.tile }, { marginTop: 10 }]}
            onPress={() => router.replace("/")}
          >
            <Text style={[styles.primaryBtnText, isPending && { color: C.text }]}>
              {isPending ? t("checkout.pay_later") : t("checkout.back_to_shopping")}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  if (cartLoading && items.length === 0) {
    return (
      <View style={styles.page}>
        <View style={[styles.header, { paddingTop: insets.top + 2 }]}>
          <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel={t("shared.back")} style={styles.backBtn}>
            <Ionicons name="chevron-back" size={26} color={C.blue} />
          </Pressable>
          <View style={{ flex: 1, alignItems: "center" }}>
            <Text style={styles.headerTitle}>{t("checkout.title")}</Text>
            <SkeletonBox style={{ height: 12, width: 120, marginTop: 4, borderRadius: 6 }} />
          </View>
          <View style={{ width: 40 }} />
        </View>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingTop: 8, paddingBottom: 140 + insets.bottom }}
        >
          <View style={styles.card}>
            <SkeletonBox style={{ height: 42, borderRadius: 16 }} />
            <SkeletonBox style={{ height: 20, width: "60%", marginTop: 12 }} />
            <SkeletonBox style={{ height: 16, width: "45%", marginTop: 14 }} />
            <View style={{ flexDirection: "row", gap: 8, marginTop: 10 }}>
              {[0, 1, 2, 3].map(i => (
                <SkeletonBox key={i} style={{ width: 68, height: 68, borderRadius: 10 }} />
              ))}
            </View>
            <SkeletonBox style={{ height: 18, width: "50%", marginTop: 14 }} />
          </View>
          <View style={styles.card}>
            <SkeletonBox style={{ height: 20, width: "55%" }} />
            <View style={{ flexDirection: "row", gap: 8, marginTop: 14 }}>
              <SkeletonBox style={{ flex: 1, height: 100, borderRadius: 16 }} />
              <SkeletonBox style={{ flex: 1, height: 100, borderRadius: 16 }} />
              <SkeletonBox style={{ flex: 1, height: 100, borderRadius: 16 }} />
            </View>
          </View>
          <View style={styles.card}>
            <SkeletonBox style={{ height: 20, width: "45%" }} />
          </View>
          <View style={{ paddingHorizontal: 16 }}>
            <SkeletonBox style={{ height: 22, width: "60%" }} />
            <SkeletonBox style={{ height: 14, width: "80%", marginTop: 10 }} />
            <SkeletonBox style={{ height: 14, width: "70%", marginTop: 8 }} />
          </View>
        </ScrollView>
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
          <SkeletonBox style={{ height: 54, borderRadius: 20, flex: 1 }} />
        </View>
      </View>
    );
  }

  if (!cartLoading && items.length === 0) {
    return (
      <View style={[styles.page, { paddingTop: insets.top }]}>
        <View style={styles.emptyWrap}>
          <Ionicons name="cart-outline" size={48} color={theme.colors.textTertiary} />
          <Text style={styles.successTitle}>{t("checkout.empty_title")}</Text>
          <Pressable style={styles.primaryBtn} onPress={() => router.replace("/")}>
            <Text style={styles.primaryBtnText}>{t("checkout.continue_shopping")}</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.page}>
      {/* header */}
      <View style={[styles.header, { paddingTop: insets.top + 2 }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} accessibilityLabel={t("shared.back")} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={26} color={C.blue} />
        </Pressable>
        <View style={{ flex: 1, alignItems: "center" }}>
          <Text style={styles.headerTitle}>{t("checkout.title")}</Text>
          <Text style={styles.headerSub}>
            {qty} {qty === 1 ? t("checkout.item") : t("checkout.items")} · {formatPrice(total, currency)}
          </Text>
        </View>
        <View style={{ width: 40 }} />
      </View>

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingTop: 8, paddingBottom: 140 + insets.bottom }}
          keyboardShouldPersistTaps="handled"
        >
          {error ? (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>{error}</Text>
            </View>
          ) : null}

          {/* A. delivery address */}
          <Card>
            <View style={styles.modeRow}>
              {(["pickup", "delivery"] as const).map(m => (
                <Pressable
                  key={m}
                  style={[styles.modeBtn, deliveryMode === m && styles.modeBtnOn]}
                  onPress={() => setDeliveryMode(m)}
                >
                  <Ionicons
                    name={m === "delivery" ? "home-outline" : "business-outline"}
                    size={16}
                    color={deliveryMode === m ? C.blue : C.muted}
                  />
                  <Text style={[styles.modeText, deliveryMode === m && styles.modeTextOn]}>
                    {m === "delivery" ? t("checkout.home_delivery") : t("checkout.pickup_point")}
                  </Text>
                </Pressable>
              ))}
            </View>
            {deliveryMode === "pickup" ? (
              <Pressable style={styles.addrRow} onPress={() => setAddrOpen(true)}>
                <Ionicons name="business-outline" size={20} color={C.muted} />
                <Text style={[styles.addrMain, { flex: 1, color: C.amber }]}>
                  {t("checkout.select_pickup")}
                </Text>
                <Ionicons name="chevron-forward" size={18} color={C.faint} />
              </Pressable>
            ) : (
              <>
                <SectionTitle
                  right={
                    <Pressable onPress={() => setAddrOpen(true)} hitSlop={8}>
                      <Text style={styles.linkText}>{cart?.shipping_address ? t("checkout.change") : t("checkout.add")}</Text>
                    </Pressable>
                  }
                >
                  {t("checkout.delivery_address")}
                </SectionTitle>
                <Pressable style={styles.addrRow} onPress={() => setAddrOpen(true)}>
                  {cart?.shipping_address ? (
                    <>
                      <Ionicons name="location" size={20} color={C.muted} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.addrMain} numberOfLines={2}>
                          {addrLine(cart.shipping_address)}
                        </Text>
                        {cart.shipping_address.phone ? (
                          <Text style={styles.addrSub}>{cart.shipping_address.phone}</Text>
                        ) : null}
                      </View>
                    </>
                  ) : (
                    <>
                      <Ionicons name="location-outline" size={20} color={C.amber} />
                      <Text style={[styles.addrMain, { color: C.amber }]}>{t("checkout.select_address")}</Text>
                    </>
                  )}
                  <Ionicons name="chevron-forward" size={18} color={C.faint} />
                </Pressable>
              </>
            )}
            {!customer ? (
              <View style={styles.guestNote}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={14}
                  color={C.muted}
                />
                <Text style={styles.guestNoteText}>
                  {t("checkout.guest_note")}
                </Text>
              </View>
            ) : null}
            <View style={styles.priorityRow}>
              <Image
                source={require("../../assets/img/priority-order.png")}
                style={styles.priorityIcon}
                contentFit="contain"
              />
              <View style={{ flex: 1 }}>
                <View style={styles.priorityTitleRow}>
                  <Text style={styles.priorityTitle}>{t("checkout.priority_order")}</Text>
                  <Ionicons name="help-circle-outline" size={16} color={C.muted} />
                </View>
                <Text style={styles.prioritySub}>
                  {t("checkout.priority_sub")}
                </Text>
              </View>
              <Switch
                value={priority}
                onValueChange={onTogglePriority}
                disabled={priorityBusy}
                trackColor={{ false: "#D8D8DE", true: C.green }}
                thumbColor="#fff"
              />
            </View>
            <View style={styles.etaBlock}>
              <Text style={styles.etaTitle}>
                {deliveryMode === "delivery" && cart?.shipping_address
                  ? t("checkout.expected_delivery", { eta: etaText })
                  : t("checkout.select_addr_eta")}
              </Text>
              {items.length > 0 ? (
                <View style={styles.etaThumbs}>
                  {items.slice(0, 8).map(i =>
                    i.thumbnail ? (
                      <Image
                        key={i.id}
                        source={{ uri: mediaAsset(i.thumbnail, "thumb") }}
                        style={styles.etaThumb}
                        contentFit="cover"
                      />
                    ) : (
                      <View key={i.id} style={[styles.etaThumb, styles.etaThumbEmpty]}>
                        <Ionicons name="image-outline" size={16} color={C.faint} />
                      </View>
                    ),
                  )}
                </View>
              ) : null}
            </View>
          </Card>

          {/* A2. pay small small + payment method */}
          {hasPayInParts || paymentTiles.length > 0 ? (
            <Card>
              {hasPayInParts ? (
                <>
                  <View style={styles.paySmallRow}>
                    <Image
                      source={require("../../assets/img/profile/pay-small-small.png")}
                      style={styles.paySmallIcon}
                      contentFit="contain"
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.paySmallTitle}>{t("checkout.pay_small_small")}</Text>
                      <Text style={styles.paySmallSub}>{t("checkout.pss_sub")}</Text>
                    </View>
                    <Switch
                      value={payInParts}
                      onValueChange={setPayInParts}
                      trackColor={{ false: "#D8D8DE", true: C.green }}
                      thumbColor="#fff"
                    />
                  </View>
                  {payInParts ? (
                    <View style={[styles.paySmallDetail, { marginTop: 14 }]}>
                      {pipItems.map(i => {
                    const pip = i.product?.metadata?.pay_in_parts;
                    const parts = pip?.parts || 4;
                    const intervalDays = pip?.interval_days || 7;
                    const amount = i.total ?? (i.unit_price ?? 0) * (i.quantity ?? 1);
                    const part = Math.ceil(amount / parts);
                    const first = amount - part * (parts - 1);
                    const every =
                      intervalDays % 7 === 0
                        ? intervalDays === 7
                          ? t("checkout.every_week")
                          : t("checkout.every_weeks", { count: intervalDays / 7 })
                        : t("checkout.every_days", { count: intervalDays });
                        return (
                          <View key={i.id} style={styles.pipPlan}>
                        <Text style={styles.pipName} numberOfLines={1}>
                          {i.product_title || i.title}
                        </Text>
                        <Text style={styles.pipAmount}>
                          {formatPrice(part, currency)} × {parts}
                        </Text>
                        <View style={styles.timeline}>
                          <View style={styles.tlGreenLine} />
                          <View style={styles.tlFadeLine} />
                          <View style={styles.tlDotActive}>
                            <View style={styles.tlDotInner} />
                          </View>
                          <View style={styles.tlDotIdle} />
                          <Text style={styles.tlFirst}>
                            {t("checkout.first_payment", { amount: formatPrice(first, currency) })}
                          </Text>
                          <View style={styles.tlRest}>
                            <Text style={styles.tlRestTitle}>
                              {t("checkout.then_payments", { count: parts - 1, amount: formatPrice(part, currency) })}
                            </Text>
                            <Text style={[styles.tlSub, styles.tlSubGap]}>{every}</Text>
                          </View>
                        </View>
                      </View>
                        );
                      })}
                    </View>
                  ) : null}
                </>
              ) : null}

              <View style={hasPayInParts ? { marginTop: 16 } : undefined}>
                <SectionTitle>{t("checkout.payment_method")}</SectionTitle>
                <View style={styles.payGrid}>
                  {paymentTiles.map(t => {
                    const isSel = !!sessionFor(t.providerId, t.channel);
                    const key = t.channel ? `${t.providerId}:${t.channel}` : t.providerId;
                    return (
                      <Pressable
                        key={t.key}
                        style={[
                          styles.payTile,
                          t.providerId === WALLET_PROVIDER_ID && { flex: 1 },
                          isSel && styles.payTileSel,
                        ]}
                        disabled={!!payBusy}
                        onPress={() => selectPayment(t.providerId, t.channel)}
                      >
                        <View style={[styles.payTileIcon, t.img ? { backgroundColor: "transparent" } : null]}>
                          {payBusy === key ? (
                            <ActivityIndicator size="small" color={C.blue} />
                          ) : t.img ? (
                            <Image source={t.img} style={styles.payTileImg} contentFit="contain" />
                          ) : (
                            <Ionicons name={t.icon} size={20} color={isSel ? C.blue : C.text} />
                          )}
                        </View>
                        <Text style={styles.payTitle} numberOfLines={1}>{t.title}</Text>
                        <Text style={styles.paySub} numberOfLines={1}>{t.sub}</Text>
                      </Pressable>
                    );
                  })}
                  {!providersReady ? (
                    <>
                      <SkeletonBox style={{ flex: 1, height: 100, borderRadius: 16 }} />
                      <SkeletonBox style={{ flex: 1, height: 100, borderRadius: 16 }} />
                    </>
                  ) : null}
                </View>
                {!hasSession ? (
                  <Text style={styles.hintText}>{t("checkout.choose_payment_hint")}</Text>
                ) : null}
              </View>
            </Card>
          ) : null}

          {/* D. promo */}
          <Card>
            {appliedPromo ? (
              <View style={styles.promoApplied}>
                <Ionicons name="pricetag" size={16} color={C.green} />
                <Text style={styles.promoAppliedText}>
                  {t("checkout.promo_applied", { code: appliedPromo.code ?? "" })}
                </Text>
                <Pressable
                  hitSlop={8}
                  onPress={async () => {
                    if (!cart?.id || !appliedPromo.id) return;
                    try {
                      await removePromo(cart.id, appliedPromo.id);
                      await refresh();
                    } catch {}
                  }}
                >
                  <Ionicons name="close" size={18} color={C.muted} />
                </Pressable>
              </View>
            ) : (
              <Pressable style={styles.promoLinkRow} onPress={() => setPromoOpen(true)}>
                <Ionicons name="pricetag-outline" size={20} color={C.text} />
                <Text style={styles.promoLinkText}>{t("checkout.promo_code")}</Text>
                <Ionicons name="chevron-forward" size={18} color={C.faint} />
              </Pressable>
            )}
          </Card>

          {/* E. totals */}
          <View style={styles.totalsSection}>
            <View style={styles.totals}>
              <View style={styles.totalLine}>
                <Text style={styles.grandLabel}>{t("checkout.total")}</Text>
                <Text style={styles.grandValue}>{formatPrice(total, currency)}</Text>
              </View>
              <View style={styles.totalLine}>
                <Text style={styles.totalLabel}>{qty} {qty === 1 ? t("checkout.item") : t("checkout.items")}</Text>
                <Text style={styles.totalValue}>{formatPrice(undiscountedTotal, currency)}</Text>
              </View>
              {priority ? (
                <View style={styles.totalLine}>
                  <Text style={styles.totalLabel}>{t("checkout.priority_order")}</Text>
                  <Text style={styles.totalValue}>{formatPrice(PRIORITY_FEE, currency)}</Text>
                </View>
              ) : null}
              {totalDiscount > 0 ? (
                <View>
                  <Pressable style={styles.totalLine} onPress={() => setDiscountOpen(v => !v)}>
                    <Text style={styles.totalLabel}>{t("checkout.discounts")}</Text>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                      <Text style={styles.totalValue}>−{formatPrice(totalDiscount, currency)}</Text>
                      <Ionicons
                        name={discountOpen ? "chevron-up" : "chevron-down"}
                        size={16}
                        color={C.faint}
                      />
                    </View>
                  </Pressable>
                  {discountOpen ? (
                    <View style={{ marginTop: 2, gap: 6 }}>
                      <View style={styles.totalLine}>
                        <Text style={styles.totalSubLabel}>{t("checkout.my_discount")}</Text>
                        <Text style={styles.totalSubValue}>−{formatPrice(productDiscount, currency)}</Text>
                      </View>
                      <View style={styles.totalLine}>
                        <Text style={styles.totalSubLabel}>{t("checkout.wallet_discount")}</Text>
                        <Text style={styles.totalSubValue}>−{formatPrice(walletDiscount, currency)}</Text>
                      </View>
                      {promoDiscount > 0 ? (
                        <View style={styles.totalLine}>
                          <Text style={styles.totalSubLabel}>{t("checkout.promo_code")}</Text>
                          <Text style={styles.totalSubValue}>−{formatPrice(promoDiscount, currency)}</Text>
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              ) : null}
              <View style={styles.totalLine}>
                <Text style={styles.totalLabel}>{t("checkout.delivery_fee")}</Text>
                <Text style={[styles.totalValue, shippingTotal === 0 && { color: C.green }]}>
                  {shippingTotal === 0 ? `0 ${currency}` : formatPrice(shippingTotal, currency)}
                </Text>
              </View>
            </View>
          </View>

          {/* F. terms */}
          <Pressable style={styles.termsRow} onPress={() => setAgreed(v => !v)}>
            <View style={[styles.checkbox, agreed && styles.checkboxOn]}>
              {agreed ? <Ionicons name="checkmark" size={14} color="#fff" /> : null}
            </View>
            <Text style={styles.termsText}>
              {t("checkout.terms")}
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* bottom bar */}
      <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
        <Pressable
          style={[styles.placeBtn, !canPlace && { opacity: 0.55 }]}
          disabled={!canPlace}
          onPress={placeOrder}
        >
          {busy === "order" ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text style={styles.placeBtnText}>
              {!cart?.shipping_address
                ? t("checkout.select_address")
                : !sellersCovered
                  ? t("checkout.select_delivery")
                  : !hasSession
                    ? t("checkout.choose_payment")
                    : !agreed
                      ? t("checkout.accept_terms")
                      : t("checkout.place_order", { total: formatPrice(total, currency) })}
            </Text>
          )}
        </Pressable>
      </View>

      <AddressSheet
        open={addrOpen}
        onClose={() => setAddrOpen(false)}
        customer={customer}
        cart={cart}
        onSaved={() => void refresh()}
      />

      <WhatsAppGate
        visible={gateOpen}
        reason={t("checkout.gate_reason")}
        initialName={gateName}
        initialPhone={gatePhone}
        onDone={onGateDone}
        onClose={() => setGateOpen(false)}
      />

      {/* promo code sheet */}
      <Modal visible={promoOpen} transparent animationType="none" onRequestClose={() => setPromoOpen(false)}>
        <KeyboardAvoidingView
          style={styles.sheetWrap}
          behavior={Platform.OS === "ios" ? "padding" : undefined}
        >
          <Pressable style={styles.sheetScrim} onPress={() => setPromoOpen(false)} />
          <SheetPanel style={[styles.sheet, { paddingBottom: Math.max(insets.bottom, 8) }, promoPanelAnim]}>
            <View style={styles.sheetHeader}>
              <Text style={styles.sheetTitle}>{t("checkout.enter_promo")}</Text>
              <Pressable onPress={() => setPromoOpen(false)} hitSlop={10} accessibilityLabel={t("shared.close")}>
                <Ionicons name="close" size={22} color={C.muted} />
              </Pressable>
            </View>
            <View style={{ paddingHorizontal: 16 }}>
              <TextInput
                ref={promoInputRef}
                value={promoInput}
                onChangeText={v => setPromoInput(v.toUpperCase())}
                placeholder={t("checkout.enter_promo")}
                placeholderTextColor={C.faint}
                autoCapitalize="characters"
                style={[styles.input, { height: 54, borderWidth: 1.5, borderColor: C.blue }]}
              />
              {promoError ? <Text style={styles.errorText}>{promoError}</Text> : null}
              <Pressable
                style={[styles.primaryBtn, { borderRadius: 14 }, (promoBusy || !promoInput.trim()) && { opacity: 0.5 }]}
                disabled={promoBusy || !promoInput.trim()}
                onPress={submitPromo}
              >
                {promoBusy ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>{t("checkout.redeem")}</Text>
                )}
              </Pressable>
            </View>
          </SheetPanel>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

/* ---------- styles ---------- */

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  header: {
    backgroundColor: C.card,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    paddingHorizontal: 12,
    paddingBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 20, fontWeight: "700", color: C.text, textAlign: "center" },
  headerSub: { fontSize: 13, color: C.muted, marginTop: 1, textAlign: "center" },
  card: {
    backgroundColor: C.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    padding: 16,
    marginBottom: 8,
  },
  modeRow: {
    flexDirection: "row",
    backgroundColor: C.tile,
    borderRadius: 16,
    padding: 4,
    gap: 4,
    marginBottom: 6,
  },
  modeBtn: {
    flex: 1,
    height: 34,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  modeBtnOn: { backgroundColor: C.card },
  modeText: { fontSize: 14, fontWeight: "600", color: C.muted },
  modeTextOn: { color: C.blue },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700", color: C.text },
  linkText: { fontSize: 14, fontWeight: "600", color: C.blue },
  addrRow: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 },
  priorityRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 6,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: C.border,
  },
  priorityIcon: { width: 36, height: 36 },
  priorityTitleRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  priorityTitle: { fontSize: 15, fontWeight: "600", color: C.text },
  prioritySub: { fontSize: 13, color: C.muted, marginTop: 2 },
  paySmallRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  paySmallIcon: { width: 36, height: 36 },
  paySmallTitle: { fontSize: 15, fontWeight: "700", color: C.text },
  paySmallSub: { fontSize: 13, color: C.muted, marginTop: 2 },
  paySmallDetail: { gap: 12 },
  pipPlan: {
    backgroundColor: C.tile,
    borderRadius: 16,
    padding: 14,
  },
  pipName: { fontSize: 14, fontWeight: "600", color: C.text },
  pipAmount: { fontSize: 16, fontWeight: "600", color: C.text, marginTop: 2 },
  timeline: {
    position: "relative",
    marginTop: 14,
    paddingLeft: 40,
  },
  tlGreenLine: {
    position: "absolute",
    left: 13,
    top: 14,
    width: 3,
    height: 40,
    borderRadius: 2,
    backgroundColor: "#4ADE80",
  },
  tlFadeLine: {
    position: "absolute",
    left: 13,
    top: 64,
    bottom: 0,
    width: 3,
    borderRadius: 2,
    backgroundColor: "#C7C7D1",
  },
  tlDotActive: {
    position: "absolute",
    left: 3,
    top: 0,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: "#4ADE80",
    alignItems: "center",
    justifyContent: "center",
  },
  tlDotInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#fff",
  },
  tlDotIdle: {
    position: "absolute",
    left: 9,
    top: 54,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#A1A1AA",
  },
  tlFirst: {
    height: 24,
    fontSize: 16,
    fontWeight: "500",
    color: "#22C55E",
  },
  tlRest: { marginTop: 22 },
  tlRestTitle: { fontSize: 16, color: "#1F1F23" },
  tlSub: { fontSize: 14, color: "#8A8A96" },
  tlSubGap: { marginTop: 4 },
  etaBlock: { marginTop: 14 },
  etaTitle: { fontSize: 16, fontWeight: "600", color: C.muted },
  etaThumbs: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  etaThumb: {
    width: 68,
    height: 68,
    borderRadius: 10,
    backgroundColor: C.tile,
  },
  etaThumbEmpty: { alignItems: "center", justifyContent: "center" },
  addrMain: { fontSize: 15, fontWeight: "600", color: C.text, flexShrink: 1 },
  addrSub: { fontSize: 13, color: C.muted, marginTop: 2 },
  guestNote: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 10,
  },
  guestNoteText: { fontSize: 12, color: C.muted, flex: 1 },
  sellerLabel: { fontSize: 13, fontWeight: "600", color: C.muted, marginBottom: 4 },
  radio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#C9C9D2",
    alignItems: "center",
    justifyContent: "center",
  },
  radioOn: { borderColor: C.blue },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: C.blue },
  shipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    backgroundColor: C.bg,
    marginBottom: 6,
  },
  shipRowSel: { backgroundColor: C.blueSoft },
  shipName: { fontSize: 14, fontWeight: "500", color: C.text },
  shipPrice: { fontSize: 14, fontWeight: "700", color: C.text },
  payGrid: { flexDirection: "row", gap: 8 },
  payTile: {
    flex: 1,
    flexBasis: 0,
    height: 100,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.tile,
    borderRadius: 16,
    padding: 10,
    gap: 4,
    borderWidth: 1.5,
    borderColor: "transparent",
  },
  payTileSel: { backgroundColor: C.blueSoft, borderColor: C.blue },
  payTileIcon: { width: 40, height: 40, borderRadius: 10, backgroundColor: "#DBEAFE", alignItems: "center", justifyContent: "center", overflow: "hidden" },
  payTileImg: { width: 40, height: 40 },
  payTitle: { fontSize: 13, fontWeight: "600", color: C.text, textAlign: "center" },
  paySub: { fontSize: 11, color: C.muted, textAlign: "center" },
  promoLinkRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  promoLinkText: { flex: 1, fontSize: 15, fontWeight: "600", color: C.text },
  promoApplied: { flexDirection: "row", alignItems: "center", gap: 8, backgroundColor: "#F0FDF4", borderRadius: 12, padding: 12 },
  promoAppliedText: { flex: 1, fontSize: 14, fontWeight: "600", color: C.green },
  totalsSection: { paddingHorizontal: 16, marginBottom: 8 },
  totals: { gap: 8 },
  totalLine: { flexDirection: "row", justifyContent: "space-between" },
  totalLabel: { fontSize: 14, color: C.muted },
  totalValue: { fontSize: 14, fontWeight: "600", color: C.text },
  totalSubLabel: { fontSize: 13, color: C.muted, paddingLeft: 12 },
  totalSubValue: { fontSize: 13, fontWeight: "500", color: C.muted },
  grandLabel: { fontSize: 16, fontWeight: "700", color: C.text },
  grandValue: { fontSize: 18, fontWeight: "800", color: C.text },
  termsRow: { flexDirection: "row", alignItems: "flex-start", gap: 12, paddingHorizontal: 8, marginBottom: 16 },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: "#C9C9D2",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  checkboxOn: { backgroundColor: C.blue, borderColor: C.blue },
  termsText: { flex: 1, fontSize: 14, color: C.text, lineHeight: 19 },
  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: C.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 12,
    paddingTop: 12,
  },
  placeBtn: {
    height: 52,
    borderRadius: 26,
    backgroundColor: C.blue,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  placeBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  primaryBtn: {
    height: 50,
    borderRadius: 25,
    backgroundColor: C.blue,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    alignSelf: "stretch",
    marginTop: 8,
  },
  primaryBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  errorText: { color: C.red, fontSize: 13, marginTop: 8 },
  errorBanner: { backgroundColor: "#FEE2E2", borderRadius: 12, padding: 12, marginBottom: 8 },
  errorBannerText: { color: C.red, fontSize: 13 },
  hintText: { fontSize: 13, color: C.faint, marginTop: 8 },
  sheetWrap: { flex: 1, justifyContent: "flex-end" },
  sheetScrim: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheet: {
    backgroundColor: C.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "80%",
    paddingTop: 8,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  sheetTitle: { fontSize: 17, fontWeight: "700", color: C.text },
  addrOption: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: C.border,
  },
  addrOptionActive: { backgroundColor: C.blueSoft },
  addrOptionText: { fontSize: 15, color: C.text, fontWeight: "500" },
  addrOptionSub: { fontSize: 12, color: C.blue, marginTop: 2 },
  newAddrBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  newAddrText: { fontSize: 15, fontWeight: "600", color: C.blue },
  sheetHint: { fontSize: 13, color: C.faint, paddingHorizontal: 16, paddingVertical: 12 },
  fieldLabel: { fontSize: 13, fontWeight: "600", color: C.text, marginBottom: 6 },
  input: {
    height: 46,
    borderRadius: 12,
    backgroundColor: C.tile,
    paddingHorizontal: 14,
    fontSize: 15,
    color: C.text,
    marginBottom: 12,
  },
  successWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 12 },
  successIcon: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: "#ECFDF4",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },
  successTitle: { fontSize: 20, fontWeight: "700", color: C.text },
  successSub: { fontSize: 14, color: C.muted, textAlign: "center" },
  orderRef: { fontSize: 13, color: C.faint, marginTop: 4 },
  emptyWrap: { flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 16 },
});
