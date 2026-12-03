import { MaterialCommunityIcons } from "@expo/vector-icons";
import {
  CameraView,
  useCameraPermissions,
  type BarcodeScanningResult,
} from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import QRCode from "react-native-qrcode-svg";
import Svg, { Path } from "react-native-svg";
import {
  createAnimatedComponent,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { SkeletonBox } from "../components/Skeleton";
import {
  createDirectPurchase,
  getCustomer,
  getCustomerName,
  getRegion,
  getWalletStatement,
  listSellerProducts,
  lookupWalletRecipient,
  walletTransfer,
  type Customer,
  type Offer,
} from "../lib/data";
import { getAuthToken } from "../lib/api";
import { WhatsAppGate } from "../components/WhatsAppGate";

const BLUE = "#2563EB";
const GREEN = "#22C55E";
const PANEL_COLLAPSED = 132;
const PANEL_EXPANDED = 400;
const ACTION_LINE_H = 26;

const QR_ACTIONS = [
  { icon: "cart-outline", text: "Pay for items" },
  { icon: "storefront-outline", text: "Pay a seller" },
  { icon: "account-multiple-outline", text: "Pay friends" },
  { icon: "qrcode-scan", text: "Scan any QR" },
] as const;

const ACTION_COUNT = QR_ACTIONS.length;

type PayTarget = {
  customer_id?: string;
  seller_id?: string;
  name: string;
  kind: "customer" | "seller";
};

const parsePayQr = (data: string): { customer_id?: string; seller_id?: string } | null => {
  const m = data.trim().match(/^hbpay:([cs]):(.+)$/);
  if (!m) return null;
  return m[1] === "s" ? { seller_id: m[2] } : { customer_id: m[2] };
};

const rectPath = (x: number, y: number, w: number, h: number) =>
  `M${x} ${y} H${x + w} V${y + h} H${x} Z`;

const roundedRectPath = (x: number, y: number, w: number, h: number, r: number) =>
  `M${x + r} ${y} H${x + w - r} A${r} ${r} 0 0 1 ${x + w} ${y + r} V${y + h - r} A${r} ${r} 0 0 1 ${x + w - r} ${y + h} H${x + r} A${r} ${r} 0 0 1 ${x} ${y + h - r} V${y + r} A${r} ${r} 0 0 1 ${x + r} ${y} Z`;

const cornerPos = {
  tl: {
    top: 0,
    left: 0,
    borderRightWidth: 0,
    borderBottomWidth: 0,
    borderTopLeftRadius: 18,
  },
  tr: {
    top: 0,
    right: 0,
    borderLeftWidth: 0,
    borderBottomWidth: 0,
    borderTopRightRadius: 18,
  },
  bl: {
    bottom: 0,
    left: 0,
    borderRightWidth: 0,
    borderTopWidth: 0,
    borderBottomLeftRadius: 18,
  },
  br: {
    bottom: 0,
    right: 0,
    borderLeftWidth: 0,
    borderTopWidth: 0,
    borderBottomRightRadius: 18,
  },
} as const;

const ReanimatedView = createAnimatedComponent(View as any);

const cornerBase = {
  position: "absolute" as const,
  width: 34,
  height: 34,
  borderColor: "#fff",
  borderWidth: 3.5,
};

const Corner = ({ position }: { position: keyof typeof cornerPos }) => (
  <View style={[cornerBase, cornerPos[position]]} />
);

export default function QrPaymentsScreen() {
  const insets = useSafeAreaInsets();
  const { height: winH } = useWindowDimensions();
  const PANEL_FULL = winH - insets.top - 134;
  const [permission, requestPermission] = useCameraPermissions();
  const [torch, setTorch] = useState(false);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [balance, setBalance] = useState<number | null>(null);

  const panelH = useSharedValue(PANEL_COLLAPSED);
  const panelBox = useRef({ h: PANEL_COLLAPSED });
  const [payTarget, setPayTarget] = useState<PayTarget | null>(null);
  // seller payments offer two doors: escrowed product purchase vs bare send
  const [payMode, setPayMode] = useState<"choose" | "send" | "product">(
    "send",
  );
  const [sellerOffers, setSellerOffers] = useState<Offer[] | null>(null);
  const [offerCart, setOfferCart] = useState<Record<string, number>>({});
  const [amount, setAmount] = useState("");
  const [paying, setPaying] = useState(false);
  const [paid, setPaid] = useState<{
    name: string;
    amount: number;
    held?: boolean;
  } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const lastScan = useRef("");
  const [camSize, setCamSize] = useState({ w: 0, h: 0 });
  const [vf, setVf] = useState<{ x: number; y: number; side: number } | null>(
    null,
  );
  const [vfAnim] = useState(() => new Animated.ValueXY({ x: 0, y: 0 }));
  const [vfSizeAnim] = useState(() => new Animated.Value(0));
  const lastTarget = useRef<{ x: number; y: number; side: number } | null>(
    null,
  );
  const lastSeenRef = useRef(0);
  const [actionIdx, setActionIdx] = useState(0);
  const [overlayOn, setOverlayOn] = useState(false);
  const [camActive, setCamActive] = useState(true);
  const actionP = useSharedValue(0);
  const actionIdxSV = useSharedValue(0);

  const curLayerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: actionP.value * ACTION_LINE_H }],
  }));
  const nxtLayerStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: (actionP.value - 1) * ACTION_LINE_H }],
  }));

  useEffect(() => {
    const id1 = vfAnim.addListener(({ x, y }) =>
      setVf(v => (v ? { ...v, x, y } : v)),
    );
    const id2 = vfSizeAnim.addListener(({ value }) =>
      setVf(v => (v ? { ...v, side: value } : v)),
    );
    return () => {
      vfAnim.removeListener(id1);
      vfSizeAnim.removeListener(id2);
    };
  }, [vfAnim, vfSizeAnim]);

  useEffect(() => {
    const tick = () => {
      actionP.value = withTiming(
        1,
        { duration: 380 },
        finished => {
          if (finished) {
            actionP.value = 0;
            const next = (actionIdxSV.value + 1) % ACTION_COUNT;
            actionIdxSV.value = next;
            runOnJS(setActionIdx)(next);
          }
        },
      );
    };
    const t = setInterval(tick, 2800);
    return () => clearInterval(t);
  }, [actionP, actionIdxSV]);

  // no QR detections for a moment -> glide the viewfinder back to center
  useEffect(() => {
    const t = setInterval(() => {
      const seen = lastSeenRef.current;
      if (!seen || Date.now() - seen < 1200) return;
      lastSeenRef.current = 0;
      if (camSize.w <= 0) return;
      const minDim = Math.min(camSize.w, camSize.h);
      const side = minDim * 0.74;
      const p = {
        x: (camSize.w - side) / 2,
        y: (camSize.h - side) / 2,
      };
      lastTarget.current = null;
      Animated.parallel([
        Animated.spring(vfAnim, {
          toValue: p,
          useNativeDriver: false,
          bounciness: 6,
          speed: 14,
        }),
        Animated.spring(vfSizeAnim, {
          toValue: side,
          useNativeDriver: false,
          bounciness: 6,
          speed: 14,
        }),
      ]).start();
    }, 500);
    return () => clearInterval(t);
  }, [camSize.w, camSize.h, vfAnim, vfSizeAnim]);

  // dim overlay appears once the panel lifts past its expanded stop
  useAnimatedReaction(
    () => panelH.value > PANEL_EXPANDED + 4,
    (active, prev) => {
      if (active !== prev) runOnJS(setOverlayOn)(active);
    },
    [PANEL_EXPANDED],
  );

  // camera sleeps once the panel covers most of the screen
  useAnimatedReaction(
    () => panelH.value > PANEL_EXPANDED + 20,
    (asleep, prev) => {
      if (asleep !== prev) runOnJS(setCamActive)(!asleep);
    },
    [PANEL_EXPANDED],
  );

  const panelStyle = useAnimatedStyle(
    () => ({ height: panelH.value }),
    [panelH],
  );
  const camDimStyle = useAnimatedStyle(
    () => ({
      opacity: interpolate(
        panelH.value,
        [PANEL_COLLAPSED, PANEL_COLLAPSED + 120],
        [0, 0.55],
        Extrapolation.CLAMP,
      ),
    }),
    [],
  );
  const overlayStyle = useAnimatedStyle(
    () => ({
      opacity: interpolate(
        panelH.value,
        [PANEL_EXPANDED, PANEL_FULL],
        [0, 0.72],
        Extrapolation.CLAMP,
      ),
    }),
    [PANEL_EXPANDED, PANEL_FULL],
  );

  const [gateOpen, setGateOpen] = useState(false);

  const loadAccount = () => {
    getCustomer().then(setCustomer);
    getWalletStatement().then(s => {
      if (s) setBalance(s.balance);
    });
  };

  useEffect(() => {
    // This page is personal money in both directions - scanning pays from the
    // wallet, "My QR" receives into it. Guests have nothing to do here, so
    // the gate comes first; dismissing it leaves the page entirely.
    getAuthToken().then(token => {
      if (!token) setGateOpen(true);
    });
    loadAccount();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2500);
    return () => clearTimeout(t);
  }, [toast]);

  const clampPanel = useCallback(
    (h: number) => Math.min(PANEL_FULL, Math.max(PANEL_COLLAPSED, h)),
    [PANEL_FULL],
  );

  const commitPanel = useCallback((to: number) => {
    panelBox.current.h = to;
  }, []);

  const snapPanel = useCallback(
    (to: number) => {
      // eslint-disable-next-line react-hooks/immutability
      panelH.value = withSpring(
        to,
        { damping: 22, stiffness: 220 },
        finished => {
          "worklet";
          if (finished) runOnJS(commitPanel)(to);
        },
      );
    },
    [panelH, commitPanel],
  );

  const collapsePanel = useCallback(
    () => snapPanel(PANEL_COLLAPSED),
    [snapPanel],
  );

  const panResponder = useMemo(
    () =>
      // eslint-disable-next-line react-hooks/refs -- handlers run on gesture, not render
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dy) > 3,
        onPanResponderGrant: () => {
          panelBox.current.h = panelH.value;
        },
        onPanResponderMove: (_, g) => {
          // eslint-disable-next-line react-hooks/immutability
          panelH.value = clampPanel(panelBox.current.h - g.dy);
        },
        onPanResponderRelease: (_, g) => {
          const h = clampPanel(panelBox.current.h - g.dy);
          const target =
            h < (PANEL_COLLAPSED + PANEL_FULL) / 2
              ? PANEL_COLLAPSED
              : PANEL_FULL;
          snapPanel(target);
        },
      }),
    [panelH, PANEL_FULL, clampPanel, snapPanel],
  );

  const onScan = async ({ data, bounds }: BarcodeScanningResult) => {
    lastSeenRef.current = Date.now();
    if (data === lastScan.current) return;
    lastScan.current = data;

    // move + resize the viewfinder onto the detected code
    if (bounds?.origin && bounds?.size && camSize.w > 0) {
      const minDim = Math.min(camSize.w, camSize.h);
      const qrDim = Math.max(bounds.size.width, bounds.size.height);
      const side = Math.min(
        Math.max(qrDim * 1.35, minDim * 0.35),
        minDim * 0.92,
      );
      const bcx = bounds.origin.x + bounds.size.width / 2;
      const bcy = bounds.origin.y + bounds.size.height / 2;
      const clamp = (v: number, min: number, max: number) =>
        Math.min(Math.max(min, max), Math.max(min, v));
      const tx = clamp(bcx - side / 2, 6, camSize.w - side - 6);
      const ty = clamp(bcy - side / 2, 6, camSize.h - side - 6);
      const last = lastTarget.current;
      if (
        !last ||
        Math.abs(last.x - tx) > 3 ||
        Math.abs(last.y - ty) > 3 ||
        Math.abs(last.side - side) > 3
      ) {
        lastTarget.current = { x: tx, y: ty, side };
        Animated.parallel([
          Animated.spring(vfAnim, {
            toValue: { x: tx, y: ty },
            useNativeDriver: false,
            bounciness: 6,
            speed: 14,
          }),
          Animated.spring(vfSizeAnim, {
            toValue: side,
            useNativeDriver: false,
            bounciness: 6,
            speed: 14,
          }),
        ]).start();
      }
    }

    const parsed = parsePayQr(data);
    if (!parsed) {
      setToast("Not a Hybreed payment QR");
      return;
    }
    const res = await lookupWalletRecipient(parsed);
    if (res?.found) {
      setPayTarget({
        ...(parsed.customer_id
          ? { customer_id: parsed.customer_id }
          : { seller_id: parsed.seller_id }),
        name: res.name,
        kind: parsed.seller_id ? "seller" : "customer",
      });
      setAmount("");
      setPaid(null);
      setPayMode(parsed.seller_id ? "choose" : "send");
      setOfferCart({});
      setSellerOffers(null);
    } else {
      setToast(res ? "Recipient not found" : "Lookup failed - try again");
      setTimeout(() => {
        if (lastScan.current === data) lastScan.current = "";
      }, 2500);
    }
  };

  const closePay = () => {
    setPayTarget(null);
    setPaid(null);
    setAmount("");
    setPayMode("send");
    setOfferCart({});
    setSellerOffers(null);
    lastScan.current = "";
  };

  const offerPrice = (o: Offer) =>
    o.calculated_price?.calculated_amount ?? null;

  const offerQty = (offerId?: string) =>
    offerId ? (offerCart[offerId] ?? 0) : 0;

  const bumpOffer = (offerId: string, delta: number, max: number) => {
    setOfferCart(prev => {
      const next = { ...prev };
      const cur = next[offerId] ?? 0;
      const v = Math.min(max, Math.max(0, cur + delta));
      if (v === 0) delete next[offerId];
      else next[offerId] = v;
      return next;
    });
  };

  const offerCartTotal = useMemo(() => {
    let total = 0;
    for (const o of sellerOffers ?? []) {
      const q = offerQty(o.id);
      if (!q) continue;
      const p = offerPrice(o);
      if (p != null) total += p * q;
    }
    return total;
  }, [sellerOffers, offerCart]);

  const offerCartCount = Object.keys(offerCart).length;

  const openProductMode = async () => {
    if (!payTarget?.seller_id) return;
    setPayMode("product");
    if (sellerOffers != null) return;
    const region = await getRegion();
    if (!region) {
      setToast("Could not load products");
      setPayMode("choose");
      return;
    }
    const offers = await listSellerProducts(payTarget.seller_id, region.id);
    setSellerOffers(offers);
  };

  const onProductPay = async () => {
    if (!payTarget?.seller_id || paying || !offerCartCount) return;
    const items = Object.entries(offerCart).map(([offer_id, quantity]) => ({
      offer_id,
      quantity,
    }));
    setPaying(true);
    const res = await createDirectPurchase({
      seller_id: payTarget.seller_id,
      items,
    });
    setPaying(false);
    if (res.ok) {
      setPaid({ name: payTarget.name, amount: offerCartTotal, held: true });
      setOfferCart({});
      getWalletStatement().then(s => {
        if (s) setBalance(s.balance);
      });
    } else {
      setToast(res.error ?? "Purchase failed");
    }
  };

  const onPay = async () => {
    if (!payTarget) return;
    const value = Math.floor(Number(amount.replace(/\D/g, "")));
    if (!value || value <= 0) {
      setToast("Enter a valid amount");
      return;
    }
    setPaying(true);
    const res = await walletTransfer({
      ...(payTarget.customer_id
        ? { to_customer_id: payTarget.customer_id }
        : { to_seller_id: payTarget.seller_id }),
      amount: value,
    });
    setPaying(false);
    if (res.ok) {
      setPaid({ name: payTarget.name, amount: value });
      getWalletStatement().then(s => {
        if (s) setBalance(s.balance);
      });
    } else {
      setToast(res.message ?? "Transfer failed");
    }
  };

  const onPickImage = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 1,
    });
    if (res.canceled || !res.assets?.[0]?.uri) return;
    setToast("Scanning QR from photos is not supported yet");
  };

  const payPayload = `hbpay:c:${customer?.id ?? "demo-user"}`;
  const displayName = customer ? getCustomerName(customer) : "Hybreed user";

  const amountNum = Math.floor(Number(amount.replace(/\D/g, "")) || 0);
  const insufficient = balance != null && amountNum > balance;

  return (
    <View style={styles.root}>
      <StatusBar style="light" />

      {/* header */}
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(tabs)/wallet"))}
          hitSlop={8}
          style={styles.headerBtn}
          accessibilityLabel="Back"
        >
          <MaterialCommunityIcons name="chevron-left" size={30} color="#fff" />
        </Pressable>
        <Text style={styles.headerTitle}>QR payments</Text>
        <View style={styles.headerBtn} />
      </View>

      {/* camera */}
      <View
        style={styles.cameraWrap}
        onLayout={e => {
          const { width, height } = e.nativeEvent.layout;
          setCamSize(prev =>
            prev.w === width && prev.h === height
              ? prev
              : { w: width, h: height },
          );
          const side = Math.min(width, height) * 0.74;
          const p = {
            x: (width - side) / 2,
            y: (height - side) / 2,
          };
          vfAnim.setValue(p);
          vfSizeAnim.setValue(side);
          setVf({ ...p, side });
          lastTarget.current = null;
        }}
      >
        {camActive ? (
          permission?.granted ? (
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              enableTorch={torch}
              barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              onBarcodeScanned={onScan}
            />
          ) : (
            <View style={styles.permissionBox}>
              <MaterialCommunityIcons name="camera-off-outline" size={44} color="#8A8A96" />
              <Text style={styles.permissionText}>
                Camera access is needed to scan payment QR codes
              </Text>
              <Pressable style={styles.permissionBtn} onPress={requestPermission}>
                <Text style={styles.permissionBtnText}>Allow camera</Text>
              </Pressable>
            </View>
          )
        ) : null}
        <ReanimatedView
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "#3A3A46" },
            camDimStyle,
          ]}
          pointerEvents="none"
        />
        {camSize.w > 0 &&
          vf &&
          (() => {
            const side = vf.side;
            const x = vf.x;
            const y = vf.y;
            const r = 20;
            return (
              <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <Svg
                  width={camSize.w}
                  height={camSize.h}
                  style={StyleSheet.absoluteFill}
                >
                  <Path
                    d={`${rectPath(0, 0, camSize.w, camSize.h)} ${roundedRectPath(x, y, side, side, r)}`}
                    fill="rgba(0,0,0,0.45)"
                    fillRule="evenodd"
                  />
                </Svg>
                <View
                  style={[
                    styles.vfSquare,
                    { left: x, top: y, width: side, height: side },
                  ]}
                >
                  <Corner position="tl" />
                  <Corner position="tr" />
                  <Corner position="bl" />
                  <Corner position="br" />
                </View>
              </View>
            );
          })()}
        <View style={styles.scanHint} pointerEvents="none">
          <Text style={styles.scanHintText}>Point your camera at the QR code</Text>
        </View>
      </View>

      {/* scan controls */}
      <View style={styles.controls}>
        <Pressable style={styles.controlBtn} onPress={onPickImage} accessibilityLabel="Choose from gallery">
          <MaterialCommunityIcons name="image-outline" size={26} color="#fff" />
        </Pressable>
        {(() => {
          const cur = QR_ACTIONS[actionIdx];
          const nxt = QR_ACTIONS[(actionIdx + 1) % QR_ACTIONS.length];
          const line = (a: (typeof QR_ACTIONS)[number]) => (
            <View style={styles.actionLine} key={a.text}>
              <MaterialCommunityIcons name={a.icon} size={18} color={GREEN} />
              <Text style={styles.actionText}>{a.text}</Text>
            </View>
          );
          return (
            <View style={styles.actionBox}>
              <ReanimatedView style={[styles.actionLayer, curLayerStyle]}>
                {line(cur)}
              </ReanimatedView>
              <ReanimatedView style={[styles.actionLayer, nxtLayerStyle]}>
                {line(nxt)}
              </ReanimatedView>
            </View>
          );
        })()}
        <Pressable
          style={styles.controlBtn}
          onPress={() => setTorch(t => !t)}
          accessibilityLabel="Flashlight"
        >
          <MaterialCommunityIcons
            name={torch ? "flashlight" : "flashlight-off"}
            size={26}
            color="#fff"
          />
        </Pressable>
      </View>

      {/* dim overlay behind the raised panel */}
      <Pressable
        style={[styles.overlay, { top: insets.top + 58 }]}
        pointerEvents={overlayOn ? "auto" : "none"}
        onPress={collapsePanel}
      >
        <ReanimatedView
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "#000" },
            overlayStyle,
          ]}
        />
      </Pressable>

      {/* expandable generate panel */}
      <ReanimatedView
        style={[
          styles.panel,
          panelStyle,
          { paddingBottom: insets.bottom },
        ]}
      >
        <View style={styles.panelInner} {...panResponder.panHandlers}>
          <View style={styles.handle} />
          <Text style={styles.panelTitle}>Generate QR code</Text>
          <Text style={styles.panelSub}>
            Share this code to get paid — the amount is charged from the
            payer’s Hybreed Wallet or linked payment method
          </Text>
          <View style={styles.qrCard} pointerEvents="none">
            <QRCode value={payPayload} size={180} />
            <Text style={styles.qrName} numberOfLines={1}>
              {displayName}
            </Text>
            <Text style={styles.qrHint}>Scan to pay me with Hybreed Wallet</Text>
          </View>
        </View>
      </ReanimatedView>

      {/* payment sheet */}
      <Modal
        visible={!!payTarget}
        transparent
        animationType="slide"
        onRequestClose={closePay}
      >
        <View style={styles.sheetWrap}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closePay} />
          <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
            {paid ? (
              <>
                <View style={styles.successIcon}>
                  <MaterialCommunityIcons name="check" size={34} color="#fff" />
                </View>
                <Text style={styles.sheetTitle}>
                  {paid.held ? "Order placed" : "Payment sent"}
                </Text>
                <Text style={styles.sheetSub}>
                  {paid.amount.toLocaleString("en-US")} XAF to {paid.name}
                  {paid.held
                    ? " — held safely until you confirm you received the items"
                    : ""}
                </Text>
                <Pressable style={styles.payBtn} onPress={closePay}>
                  <Text style={styles.payBtnText}>Done</Text>
                </Pressable>
              </>
            ) : payTarget ? (
              payMode === "choose" ? (
                <>
                  <View style={styles.payHeader}>
                    <View style={styles.payAvatar}>
                      <Text style={styles.payAvatarText}>
                        {payTarget.name.charAt(0).toUpperCase()}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.payName} numberOfLines={1}>
                        {payTarget.name}
                      </Text>
                      <Text style={styles.payKind}>Seller</Text>
                    </View>
                  </View>
                  <Text style={styles.modeTitle}>What are you paying for?</Text>
                  <Pressable style={styles.modeCard} onPress={openProductMode}>
                    <MaterialCommunityIcons name="storefront-outline" size={26} color={BLUE} />
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.modeCardTitle}>Pay for a product</Text>
                      <Text style={styles.modeCardSub}>
                        Money is held safely until you confirm you got the item
                      </Text>
                    </View>
                    <MaterialCommunityIcons name="chevron-right" size={22} color="#B4B4BE" />
                  </Pressable>
                  <Pressable
                    style={styles.modeCard}
                    onPress={() => setPayMode("send")}
                  >
                    <MaterialCommunityIcons name="cash-fast" size={26} color="#1F1F23" />
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.modeCardTitle}>Send money</Text>
                      <Text style={styles.modeCardSub}>
                        Direct transfer — Hybreed can't protect this payment
                      </Text>
                    </View>
                    <MaterialCommunityIcons name="chevron-right" size={22} color="#B4B4BE" />
                  </Pressable>
                </>
              ) : payMode === "product" ? (
                <>
                  <View style={styles.payHeader}>
                    <Pressable onPress={() => setPayMode("choose")} hitSlop={8} style={{ marginRight: 4 }}>
                      <MaterialCommunityIcons name="arrow-left" size={24} color="#1F1F23" />
                    </Pressable>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.payName} numberOfLines={1}>
                        {payTarget.name}
                      </Text>
                      <Text style={styles.payKind}>Pick items to buy</Text>
                    </View>
                  </View>
                  {sellerOffers == null ? (
                    <View style={{ alignItems: "center", paddingVertical: 30 }}>
                      <ActivityIndicator color={BLUE} />
                    </View>
                  ) : sellerOffers.length === 0 ? (
                    <Text style={styles.modeCardSub}>
                      This seller has no products to buy right now.
                    </Text>
                  ) : (
                    <ScrollView style={{ maxHeight: 320 }} showsVerticalScrollIndicator={false}>
                      {sellerOffers.map(o => {
                        const oid = o.id;
                        if (!oid) return null;
                        const q = offerQty(oid);
                        const price = offerPrice(o);
                        const max = Math.min(
                          o.inventory_quantity ?? 99,
                          20,
                        );
                        return (
                          <View key={oid} style={styles.offerRow}>
                            <Image
                              source={o.product?.thumbnail ? { uri: o.product.thumbnail } : undefined}
                              style={styles.offerThumb}
                              contentFit="cover"
                            />
                            <View style={{ flex: 1, marginLeft: 10 }}>
                              <Text style={styles.offerName} numberOfLines={1}>
                                {o.product?.title ?? "Item"}
                              </Text>
                              <Text style={styles.offerPrice}>
                                {price != null
                                  ? `${price.toLocaleString("en-US")} XAF`
                                  : "—"}
                              </Text>
                            </View>
                            <View style={styles.stepper}>
                              <Pressable
                                style={[styles.stepBtn, q === 0 && { opacity: 0.35 }]}
                                onPress={() => bumpOffer(oid, -1, max)}
                                disabled={q === 0}
                              >
                                <Text style={styles.stepBtnText}>−</Text>
                              </Pressable>
                              <Text style={styles.stepQty}>{q}</Text>
                              <Pressable
                                style={[styles.stepBtn, (q >= max || (o.inventory_quantity ?? 1) <= 0) && { opacity: 0.35 }]}
                                onPress={() => bumpOffer(oid, 1, max)}
                                disabled={q >= max || (o.inventory_quantity ?? 1) <= 0}
                              >
                                <Text style={styles.stepBtnText}>+</Text>
                              </Pressable>
                            </View>
                          </View>
                        );
                      })}
                    </ScrollView>
                  )}
                  <Pressable
                    style={[styles.payBtn, (paying || !offerCartCount) && { opacity: 0.5 }]}
                    onPress={onProductPay}
                    disabled={paying || !offerCartCount}
                  >
                    {paying ? (
                      <ActivityIndicator color="#fff" />
                    ) : (
                      <Text style={styles.payBtnText}>
                        Pay {offerCartTotal ? `${offerCartTotal.toLocaleString("en-US")} XAF` : ""}
                      </Text>
                    )}
                  </Pressable>
                  {offerCartCount > 0 ? (
                    <Text style={styles.balanceText}>
                      Held safely until you confirm you received the items
                    </Text>
                  ) : null}
                </>
              ) : (
                <>
                <View style={styles.payHeader}>
                  {payTarget.kind === "seller" ? (
                    <Pressable onPress={() => setPayMode("choose")} hitSlop={8} style={{ marginRight: 4 }}>
                      <MaterialCommunityIcons name="arrow-left" size={24} color="#1F1F23" />
                    </Pressable>
                  ) : null}
                  <View style={styles.payAvatar}>
                    <Text style={styles.payAvatarText}>
                      {payTarget.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.payName} numberOfLines={1}>
                      {payTarget.name}
                    </Text>
                    <Text style={styles.payKind}>
                      {payTarget.kind === "seller" ? "Seller" : "Hybreed user"}
                    </Text>
                  </View>
                </View>
                {payTarget.kind === "seller" ? (
                  <Text style={styles.warnText}>
                    Direct payment — Hybreed can't protect this money. The
                    seller receives it right away.
                  </Text>
                ) : null}
                <Text style={styles.amountLabel}>Amount (XAF)</Text>
                <TextInput
                  style={styles.amountInput}
                  keyboardType="numeric"
                  placeholder="0"
                  placeholderTextColor="#B4B4BE"
                  value={amount}
                  onChangeText={setAmount}
                />
                {balance != null ? (
                  <Text style={styles.balanceText}>
                    Balance: {balance.toLocaleString("en-US")} XAF
                    {insufficient ? " - insufficient" : ""}
                  </Text>
                ) : (
                  <SkeletonBox
                    style={{ width: 150, height: 13, marginTop: 6 }}
                  />
                )}
                <Pressable
                  style={[styles.payBtn, (paying || insufficient || !amountNum) && { opacity: 0.5 }]}
                  onPress={onPay}
                  disabled={paying || insufficient || !amountNum}
                >
                  {paying ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.payBtnText}>
                      Pay {amountNum ? `${amountNum.toLocaleString("en-US")} XAF` : ""}
                    </Text>
                  )}
                </Pressable>
                </>
              )
            ) : null}
          </View>
        </View>
      </Modal>

      {toast && (
        <View style={[styles.toast, { top: insets.top + 76 }]}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      )}

      {gateOpen && (
        <WhatsAppGate
          visible
          reason="QR payments move money in and out of your wallet - sign in to use them."
          onClose={() => {
            setGateOpen(false);
            if (router.canGoBack()) router.back();
            else router.replace("/(tabs)/wallet" as never);
          }}
          onDone={() => {
            setGateOpen(false);
            loadAccount();
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#0B0B10" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingBottom: 8,
  },
  headerBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  headerTitle: { color: "#fff", fontSize: 18, fontWeight: "600" },
  cameraWrap: {
    flex: 1,
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: "#000",
  },
  vfSquare: { position: "absolute" },
  scanHint: {
    position: "absolute",
    bottom: 8,
    alignSelf: "center",
    backgroundColor: "rgba(0,0,0,0.65)",
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 6,
  },
  scanHintText: { color: "#fff", fontSize: 13, fontWeight: "600" },
  permissionBox: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 32,
  },
  permissionText: { color: "#8A8A96", fontSize: 15, textAlign: "center" },
  permissionBtn: {
    backgroundColor: BLUE,
    borderRadius: 12,
    paddingHorizontal: 22,
    paddingVertical: 12,
  },
  permissionBtnText: { color: "#fff", fontSize: 15, fontWeight: "700" },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 32,
    paddingVertical: 16,
  },
  controlBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  actionBox: {
    width: 170,
    height: ACTION_LINE_H,
    overflow: "hidden",
    alignItems: "center",
  },
  actionLayer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: ACTION_LINE_H,
    alignItems: "center",
    justifyContent: "center",
  },
  actionLine: {
    height: ACTION_LINE_H,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  actionText: { color: GREEN, fontSize: 15, fontWeight: "600" },
  overlay: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
  },
  panel: {
    backgroundColor: "#17171F",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
  },
  panelInner: { flex: 1, alignItems: "center", paddingTop: 10 },
  handle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#3A3A46",
    marginBottom: 10,
  },
  panelTitle: { color: "#fff", fontSize: 17, fontWeight: "700" },
  panelSub: {
    color: "#8A8A96",
    fontSize: 17,
    textAlign: "center",
    marginTop: 6,
    paddingHorizontal: 30,
  },
  qrCard: {
    marginTop: 28,
    backgroundColor: "#fff",
    borderRadius: 20,
    paddingVertical: 18,
    paddingHorizontal: 24,
    alignItems: "center",
    alignSelf: "stretch",
    marginHorizontal: 24,
  },
  qrName: { marginTop: 10, fontSize: 15, fontWeight: "700", color: "#1F1F23" },
  qrHint: { marginTop: 2, fontSize: 12, color: "#8A8A96" },
  sheetWrap: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  sheet: {
    backgroundColor: "#fff",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  sheetTitle: { fontSize: 20, fontWeight: "700", color: "#1F1F23", textAlign: "center" },
  sheetSub: { fontSize: 14, color: "#8A8A96", textAlign: "center", marginTop: 4 },
  successIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#16A34A",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginTop: 8,
    marginBottom: 12,
  },
  payHeader: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16 },
  payAvatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: BLUE,
    alignItems: "center",
    justifyContent: "center",
  },
  payAvatarText: { color: "#fff", fontSize: 19, fontWeight: "700" },
  payName: { fontSize: 16, fontWeight: "700", color: "#1F1F23" },
  payKind: { fontSize: 13, color: "#8A8A96", marginTop: 1 },
  amountLabel: { fontSize: 13, fontWeight: "600", color: "#8A8A96", marginBottom: 6 },
  amountInput: {
    borderWidth: 1,
    borderColor: "#E5E5EA",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 20,
    fontWeight: "700",
    color: "#1F1F23",
  },
  balanceText: { fontSize: 13, color: "#8A8A96", marginTop: 8 },
  payBtn: {
    marginTop: 18,
    backgroundColor: BLUE,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: "center",
  },
  payBtnText: { color: "#fff", fontSize: 16, fontWeight: "700" },
  modeTitle: { fontSize: 15, fontWeight: "600", color: "#1F1F23", marginBottom: 12 },
  modeCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F5F5F7",
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  modeCardTitle: { fontSize: 15, fontWeight: "600", color: "#1F1F23" },
  modeCardSub: { fontSize: 12.5, color: "#8A8A96", marginTop: 2, lineHeight: 17 },
  warnText: {
    fontSize: 12.5,
    color: "#B45309",
    backgroundColor: "#FEF3C7",
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
    lineHeight: 17,
  },
  offerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 8,
  },
  offerThumb: {
    width: 44,
    height: 56,
    borderRadius: 10,
    backgroundColor: "#F0F0F3",
  },
  offerName: { fontSize: 14, fontWeight: "600", color: "#1F1F23" },
  offerPrice: { fontSize: 12.5, color: "#8A8A96", marginTop: 2 },
  stepper: { flexDirection: "row", alignItems: "center", gap: 10 },
  stepBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#F0F0F3",
    alignItems: "center",
    justifyContent: "center",
  },
  stepBtnText: { fontSize: 18, fontWeight: "600", color: "#1F1F23" },
  stepQty: { fontSize: 15, fontWeight: "600", color: "#1F1F23", minWidth: 16, textAlign: "center" },
  toast: {
    position: "absolute",
    alignSelf: "center",
    backgroundColor: "rgba(0,0,0,0.8)",
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 20,
  },
  toastText: { color: "#fff", fontSize: 13, fontWeight: "600" },
});
