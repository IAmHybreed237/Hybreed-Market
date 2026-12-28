import { useT, type TranslationKey } from "../../lib/i18n";
import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Animated,
  Image,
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
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Polyline } from "react-native-svg";
import { SkeletonBox } from "../../components/Skeleton";
import { StackTabBar } from "../../components/WebTabBar";
import { ApiError } from "../../lib/api";
import {
  formatXaf,
  getSellerProduct,
  mediaAsset,
  updateSellerProduct,
  type SellerProductDetail,
  type SellerVariant,
} from "../../lib/data";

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

const STATUS_META: Record<string, { label: TranslationKey; color: string }> = {
  published: { label: "mp.live", color: C.green },
  draft: { label: "mp.hidden", color: C.muted },
  proposed: { label: "mp.review", color: C.amber },
  rejected: { label: "mp.rejected", color: C.red },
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

// the real WhatsApp mark — official vector geometry from the WhatsApp
// brand asset (upload.wikimedia.org/wikipedia/commons/6/6b/WhatsApp.svg),
// inverted: white speech bubble, handset in the button's green
const WhatsAppIcon = () => (
  <Svg width={20} height={20} viewBox="0 0 175.216 175.552" fill="none">
    <Path
      d="m12.966 161.238 10.439-38.114a73.42 73.42 0 0 1-9.821-36.772c.017-40.556 33.021-73.55 73.578-73.55 19.681.01 38.154 7.669 52.047 21.572s21.537 32.383 21.53 52.037c-.018 40.553-33.027 73.553-73.578 73.553h-.032c-12.313-.005-24.412-3.094-35.159-8.954z"
      fill="#fff"
    />
    <Path
      d="M68.772 55.603c-1.378-3.061-2.828-3.123-4.137-3.176l-3.524-.043c-1.226 0-3.218.46-4.902 2.3s-6.435 6.287-6.435 15.332 6.588 17.785 7.506 19.013 12.718 20.381 31.405 27.75c15.529 6.124 18.689 4.906 22.061 4.6s10.877-4.447 12.408-8.74 1.532-7.971 1.073-8.74-1.685-1.226-3.525-2.146-10.877-5.367-12.562-5.981-2.91-.919-4.137.921-4.746 5.979-5.819 7.206-2.144 1.381-3.984.462-7.76-2.861-14.784-9.124c-5.465-4.873-9.154-10.891-10.228-12.73s-.114-2.835.808-3.751c.825-.824 1.838-2.147 2.759-3.22s1.224-1.84 1.836-3.065.307-2.301-.153-3.22-4.032-10.011-5.666-13.647"
      fill="#25D366"
    />
  </Svg>
);

/**
 * Bottom sheet with independent motion: the panel slides up while the
 * backdrop fades in place. RN's animationType="slide" moves the whole
 * modal as one block, so the dimming rectangle visibly rides up the
 * screen — this split is what avoids that.
 */
const SheetModal = ({
  visible,
  onClose,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
}) => {
  const anim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      anim.setValue(0);
      Animated.timing(anim, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }).start();
    }
  }, [visible, anim]);

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.sheetOverlay}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <Animated.View
          style={[StyleSheet.absoluteFill, { opacity: anim }]}
        >
          <Pressable style={styles.sheetBackdrop} onPress={onClose} />
        </Animated.View>
        <Animated.View
          style={{
            transform: [
              {
                translateY: anim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [320, 0],
                }),
              },
            ],
          }}
        >
          <View style={styles.sheet}>{children}</View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// variant label for display: the Condition axis is seeded on every variant;
// "New" is the default and adds noise, so only non-new values stay visible
const variantLabel = (v: SellerVariant) => {
  const isNew = (s: string) => /^new/i.test(s.trim());
  const keep = v.options.filter((o) => !isNew(o));
  if (keep.length) return keep.join(" · ");
  const title = v.title
    .split(/\s*(?:·|\/)\s*/)
    .filter((s) => !isNew(s))
    .join(" · ");
  return title || "—";
};

export default function MyProductDetail() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [product, setProduct] = useState<SellerProductDetail | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [busyVariant, setBusyVariant] = useState<string | null>(null);
  const [hideBusy, setHideBusy] = useState(false);

  // price editor sheet
  const [priceVariant, setPriceVariant] = useState<SellerVariant | null>(null);
  const [priceDraft, setPriceDraft] = useState("");
  const [compareDraft, setCompareDraft] = useState("");
  const [saleDays, setSaleDays] = useState<number | null>(null);
  const [priceError, setPriceError] = useState<string | null>(null);
  const [priceBusy, setPriceBusy] = useState(false);

  // stock editor sheet (for variants without a count yet)
  const [stockVariant, setStockVariant] = useState<SellerVariant | null>(null);
  const [stockDraft, setStockDraft] = useState("");
  const [stockBusy, setStockBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    if (id) {
      getSellerProduct(id).then(p => {
        if (!alive) return;
        if (p) setProduct(p);
        else setNotFound(true);
      });
    }
    return () => {
      alive = false;
    };
  }, [id]);

  const applyPatch = async (
    patch: Parameters<typeof updateSellerProduct>[1],
    busyKey?: string,
  ): Promise<{ code?: string; message?: string; data?: any } | null> => {
    if (!id) return null;
    if (busyKey === "hide") setHideBusy(true);
    else if (busyKey) setBusyVariant(busyKey);
    try {
      const updated = await updateSellerProduct(id, patch);
      if (updated) {
        // merge fresh data into the existing order — a toggled variant must
        // not jump around the list; the server order applies on next visit.
        setProduct(prev => {
          if (!prev) return updated;
          const byId = new Map(updated.variants.map(v => [v.id, v]));
          const ordered = prev.variants
            .map(v => byId.get(v.id))
            .filter((v): v is SellerVariant => !!v);
          const extras = updated.variants.filter(
            v => !prev.variants.some(p => p.id === v.id),
          );
          return { ...updated, variants: [...ordered, ...extras] };
        });
      }
      return null;
    } catch (e) {
      if (e instanceof ApiError && e.data?.code) {
        return { code: e.data.code, message: e.message, data: e.data };
      }
      return null;
    } finally {
      if (busyKey === "hide") setHideBusy(false);
      else if (busyKey) setBusyVariant(null);
    }
  };

  const toggleHidden = () => {
    void applyPatch({ hidden: !product?.hidden }, "hide");
  };

  const openPriceEditor = (v: SellerVariant) => {
    setPriceVariant(v);
    setPriceDraft(v.price != null ? String(Math.round(v.price)) : "");
    // auto anchors stay out of the field — typing locks a value in, so the
    // field only carries what the seller actually typed
    setCompareDraft(
      !v.compare_at_auto && v.compare_at != null
        ? String(Math.round(v.compare_at))
        : "",
    );
    setSaleDays(null);
    setPriceError(null);
  };

  const savePrice = async (confirmed = false) => {
    if (!priceVariant) return;
    const amount = Number(priceDraft.replace(/[^\d]/g, ""));
    if (!Number.isFinite(amount) || amount <= 0) return;
    const compare = Number(compareDraft.replace(/[^\d]/g, ""));
    setPriceBusy(true);
    const err = await applyPatch(
      {
        variants: [
          {
            id: priceVariant.id,
            price: amount,
            compare_at:
              Number.isFinite(compare) && compare > amount ? compare : null,
            sale_days: saleDays ?? undefined,
            confirm: confirmed || undefined,
          },
        ],
      },
      priceVariant.id,
    );
    setPriceBusy(false);
    if (err?.code === "confirm_required") {
      Alert.alert(
        t("mp.confirm_change"),
        t("mp.confirm_change_msg", {
          old: formatXaf(Number(err.data?.old ?? 0)),
          new: formatXaf(Number(err.data?.new ?? amount)),
        }),
        [
          { text: t("mp.cancel"), style: "cancel" },
          { text: t("mp.confirm"), onPress: () => savePrice(true) },
        ],
      );
      return;
    }
    if (err?.code) {
      setPriceError(err.code);
      return;
    }
    setPriceError(null);
    setPriceVariant(null);
  };

  // quantity stepper — every tap saves immediately so there is no
  // "did it save?" doubt; the row shows a spinner while it does
  const stepQuantity = (v: SellerVariant, delta: number) => {
    if (v.quantity == null || busyVariant === v.id) return;
    const next = Math.max(0, v.quantity + delta);
    if (next === v.quantity) return;
    applyPatch({ variants: [{ id: v.id, quantity: next }] }, v.id);
  };

  const openStockEditor = (v: SellerVariant) => {
    setStockVariant(v);
    setStockDraft("");
  };

  const saveStock = async () => {
    if (!stockVariant) return;
    const qty = Number(stockDraft.replace(/[^\d]/g, ""));
    if (!Number.isFinite(qty) || qty < 0) return;
    setStockBusy(true);
    await applyPatch(
      { variants: [{ id: stockVariant.id, quantity: qty }] },
      stockVariant.id,
    );
    setStockBusy(false);
    setStockVariant(null);
  };

  const meta = STATUS_META[product?.status ?? ""] ?? {
    label: (product?.status ?? "") as TranslationKey,
    color: C.muted,
  };

  return (
    <SafeAreaView style={styles.safe} edges={[]}>
      <View style={[styles.headerBar, { paddingTop: insets.top }]}>
        <View style={styles.topBar}>
          <Pressable
            style={styles.backBtn}
            onPress={() =>
              router.canGoBack()
                ? router.back()
                : router.push("/my-products" as never)
            }
          >
            <BackIcon />
          </Pressable>
          <Text style={styles.headerTitle} pointerEvents="none">
            {t("mpd.title")}
          </Text>
        </View>
      </View>

      {notFound ? (
        <View style={styles.center}>
          <Text style={styles.emptyTitle}>{t("mp.not_found")}</Text>
          <Text style={styles.emptySub}>
            {t("mp.not_found_sub")}
          </Text>
        </View>
      ) : product === null ? (
        <View style={styles.body}>
          <SkeletonBox style={{ width: "100%", height: 120, borderRadius: 20 }} />
          <SkeletonBox
            style={{ width: "100%", height: 90, borderRadius: 20, marginTop: 10 }}
          />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.body}
          showsVerticalScrollIndicator={false}
          keyboardDismissMode="on-drag"
        >
          {/* identity */}
          <View style={[styles.card, styles.fullCard]}>
            <View style={styles.identityRow}>
              <View style={styles.thumbWrap}>
                {product.thumbnail ? (
                  <Image
                    source={{ uri: mediaAsset(product.thumbnail, "card") }}
                    style={styles.thumb}
                  />
                ) : null}
              </View>
              <View style={styles.identityText}>
                <Text style={styles.title}>{product.title}</Text>
                <View style={styles.statusRow}>
                  <View
                    style={[styles.statusDot, { backgroundColor: meta.color }]}
                  />
                  <Text style={[styles.statusText, { color: meta.color }]}>
                    {t(meta.label)}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {/* variants */}
          <View style={[styles.card, styles.fullCard]}>
            <Text style={styles.sectionTitle}>{t("mp.variants")}</Text>
            {product.variants.map((v, i) => {
              const out = v.quantity === 0;
              return (
                <View
                  key={v.id}
                  style={[styles.variantRow, i > 0 && styles.variantBorder]}
                >
                  <View style={styles.variantText}>
                    <Text style={styles.variantName} numberOfLines={1}>
                      {variantLabel(v)}
                    </Text>
                    <Pressable
                      style={styles.priceRow}
                      onPress={() => openPriceEditor(v)}
                    >
                      <View style={styles.pricePill}>
                        <Text style={styles.priceText}>
                          {v.price != null ? formatXaf(v.price) : t("mp.set_price")}
                        </Text>
                        <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
                          <Path
                            d="M17 3a2.83 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"
                            stroke={C.blue}
                            strokeWidth={2}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </Svg>
                      </View>
                      {v.compare_at != null &&
                      v.price != null &&
                      v.compare_at > v.price ? (
                        <Text style={styles.compareText}>
                          {formatXaf(v.compare_at)}
                        </Text>
                      ) : null}
                    </Pressable>
                  </View>
                  {v.quantity != null ? (
                    <View style={styles.stepperCol}>
                      <Text
                        style={[
                          styles.stockLabel,
                          { color: out ? C.red : C.green },
                        ]}
                      >
                        {out ? t("pdp.out_of_stock") : `${v.quantity} ${t("mp.in_stock")}`}
                      </Text>
                      <View style={styles.stepper}>
                        <Pressable
                          style={[
                            styles.stepBtn,
                            (out || busyVariant === v.id) &&
                              styles.stepBtnDisabled,
                          ]}
                          onPress={() => stepQuantity(v, -1)}
                          disabled={out || busyVariant === v.id}
                        >
                          <Text style={styles.stepBtnText}>−</Text>
                        </Pressable>
                        <Text style={styles.stepValue}>{v.quantity}</Text>
                        <Pressable
                          style={[
                            styles.stepBtn,
                            busyVariant === v.id && styles.stepBtnDisabled,
                          ]}
                          onPress={() => stepQuantity(v, 1)}
                          disabled={busyVariant === v.id}
                        >
                          <Text style={styles.stepBtnText}>+</Text>
                        </Pressable>
                      </View>
                    </View>
                  ) : (
                    <Pressable
                      style={styles.setStockBtn}
                      onPress={() => openStockEditor(v)}
                      disabled={busyVariant === v.id}
                    >
                      <Text style={styles.setStockBtnText}>{t("mp.pieces_q")}</Text>
                    </Pressable>
                  )}
                </View>
              );
            })}
          </View>

          {/* visibility */}
          <View style={styles.card}>
            <View style={styles.hideRow}>
              <View style={styles.variantText}>
                <Text style={styles.variantName}>
                  {product.hidden ? t("mp.hide_on") : t("mp.hide_off")}
                </Text>
                <Text style={styles.hideSub}>
                  {product.hidden
                    ? t("mp.hide_on_sub")
                    : t("mp.hide_off_sub")}
                </Text>
              </View>
              <Switch
                value={!product.hidden}
                onValueChange={toggleHidden}
                disabled={hideBusy}
                trackColor={{ false: "#D4D4DC", true: "#BBF7D0" }}
                thumbColor={!product.hidden ? C.green : "#fff"}
              />
            </View>
          </View>

          {/* photos via concierge */}
          <Pressable
            style={styles.photosBtn}
            onPress={() =>
              Linking.openURL(
                `https://wa.me/237654146237?text=${encodeURIComponent(
                  t("mp.wa_photos_tpl", { title: product.title }),
                )}`,
              )
            }
          >
            <WhatsAppIcon />
            <Text style={styles.photosBtnText}>{t("mp.send_photos")}</Text>
          </Pressable>

          <View style={{ height: 24 }} />
        </ScrollView>
      )}

      <StackTabBar active="profile" />

      {/* price edit sheet */}
      <SheetModal
        visible={priceVariant !== null}
        onClose={() => setPriceVariant(null)}
      >
            <Text style={styles.sheetTitle}>{t("mp.edit_price")}</Text>
            <Text style={styles.sheetSub} numberOfLines={1}>
              {priceVariant ? variantLabel(priceVariant) : ""}
            </Text>
            <Text style={styles.fieldLabel}>{t("mp.your_price")}</Text>
            <View style={styles.priceInputRow}>
              <TextInput
                style={styles.priceInput}
                value={priceDraft}
                onChangeText={setPriceDraft}
                keyboardType="number-pad"
                placeholder="0"
                autoFocus
              />
              <Text style={styles.priceCurrency}>XAF</Text>
            </View>
            <Text style={styles.fieldLabel}>{t("mp.old_price")}</Text>
            <View style={styles.priceInputRow}>
              <TextInput
                style={styles.priceInput}
                value={compareDraft}
                onChangeText={setCompareDraft}
                keyboardType="number-pad"
                placeholder={t("mp.old_price_hint")}
              />
              <Text style={styles.priceCurrency}>XAF</Text>
            </View>
            {priceVariant?.compare_at_auto && priceVariant.compare_at != null ? (
              <Text style={styles.fieldHint}>
                {t("mp.auto_compare", {
                  price: formatXaf(priceVariant.compare_at),
                  date: new Date(
                    priceVariant.compare_at_until ?? 0,
                  ).toLocaleDateString(),
                })}
              </Text>
            ) : null}
            {(() => {
              const amount = Number(priceDraft.replace(/[^\d]/g, ""));
              const compare = Number(compareDraft.replace(/[^\d]/g, ""));
              const needsSale =
                priceError === "old_price_needs_sale" ||
                (amount > 0 && compare > amount * 2);
              return (
                <>
                  {needsSale ? (
                    <>
                      <Text style={styles.fieldLabel}>{t("mp.sale_mode")}</Text>
                      <View style={styles.saleChipRow}>
                        {[1, 3, 5, 7].map(d => (
                          <Pressable
                            key={d}
                            style={[
                              styles.saleChip,
                              saleDays === d && styles.saleChipOn,
                            ]}
                            onPress={() =>
                              setSaleDays(saleDays === d ? null : d)
                            }
                          >
                            <Text
                              style={[
                                styles.saleChipText,
                                saleDays === d && styles.saleChipTextOn,
                              ]}
                            >
                              {d}
                            </Text>
                          </Pressable>
                        ))}
                        <Text style={styles.saleDaysLabel}>
                          {t("mp.days")}
                        </Text>
                      </View>
                      <Text style={styles.fieldHint}>{t("mp.sale_hint")}</Text>
                    </>
                  ) : null}
                  {amount > 0 && compare > amount ? (
                    <Text style={styles.discountPreview}>
                      Buyers will see: {formatXaf(compare)} crossed out, then{" "}
                      {formatXaf(amount)} (−
                      {Math.round((1 - amount / compare) * 100)}%)
                    </Text>
                  ) : (
                    <Text style={styles.fieldHint}>
                      {t("mp.old_price_sub")}
                    </Text>
                  )}
                </>
              );
            })()}
            {priceError ? (
              <Text style={styles.priceError}>
                {t(("mp.err_" + priceError) as TranslationKey)}
              </Text>
            ) : null}
            <Pressable
              style={[styles.sheetSave, priceBusy && { opacity: 0.6 }]}
              onPress={() => savePrice()}
              disabled={priceBusy}
            >
              <Text style={styles.sheetSaveText}>
                {priceBusy ? t("mp.saving") : t("mp.save_price")}
              </Text>
            </Pressable>
      </SheetModal>

      {/* stock count sheet */}
      <SheetModal
        visible={stockVariant !== null}
        onClose={() => setStockVariant(null)}
      >
            <Text style={styles.sheetTitle}>{t("mp.stock_q")}</Text>
            <Text style={styles.sheetSub} numberOfLines={1}>
              {stockVariant ? variantLabel(stockVariant) : ""}
            </Text>
            <View style={[styles.priceInputRow, { marginTop: 14 }]}>
              <TextInput
                style={styles.priceInput}
                value={stockDraft}
                onChangeText={setStockDraft}
                keyboardType="number-pad"
                placeholder="0"
                autoFocus
              />
              <Text style={styles.priceCurrency}>{t("mp.pieces")}</Text>
            </View>
            <Text style={styles.fieldHint}>
              Enter 0 if it is finished — buyers will see it as out of
              stock. Buyers see "Only X left" when stock is low, which helps
              you sell faster.
            </Text>
            <Pressable
              style={[styles.sheetSave, stockBusy && { opacity: 0.6 }]}
              onPress={saveStock}
              disabled={stockBusy}
            >
              <Text style={styles.sheetSaveText}>
                {stockBusy ? t("mp.saving") : t("shared.save")}
              </Text>
            </Pressable>
      </SheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  headerBar: {
    backgroundColor: C.card,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  topBar: {
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
  },
  backBtn: { padding: 4, zIndex: 1 },
  headerTitle: {
    position: "absolute",
    left: 0,
    right: 0,
    textAlign: "center",
    fontSize: 18,
    fontWeight: "700",
    color: C.text,
  },
  scroll: { flex: 1 },
  body: { padding: 12, gap: 8 },
  center: { flex: 1, alignItems: "center", justifyContent: "center", padding: 24 },
  emptyTitle: { fontSize: 17, fontWeight: "700", color: C.text },
  emptySub: { fontSize: 14, color: C.muted, textAlign: "center", marginTop: 6 },
  card: { backgroundColor: C.card, borderRadius: 20, padding: 16 },
  fullCard: { marginHorizontal: -12 },
  identityRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  thumbWrap: {
    width: 72,
    height: 72,
    borderRadius: 16,
    backgroundColor: C.tile,
    overflow: "hidden",
  },
  thumb: { width: 72, height: 72 },
  identityText: { flex: 1, minWidth: 0 },
  title: { fontSize: 16, fontWeight: "700", color: C.text },
  statusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginTop: 5,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 13, fontWeight: "600" },
  sectionTitle: { fontSize: 13, fontWeight: "700", color: C.muted, marginBottom: 4 },
  variantRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    gap: 10,
  },
  variantBorder: { borderTopWidth: 1, borderTopColor: C.tile },
  variantText: { flex: 1, minWidth: 0 },
  variantName: { fontSize: 15, fontWeight: "600", color: C.text },
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 6,
    alignSelf: "flex-start",
  },
  pricePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#EFF6FF",
    borderRadius: 9,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  priceText: { fontSize: 14, fontWeight: "700", color: C.blue },
  stockCol: { alignItems: "center" },
  stockLabel: { fontSize: 11, fontWeight: "600", marginBottom: 2 },
  hideRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  hideSub: { fontSize: 12, color: C.muted, marginTop: 3 },
  photosBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: "#25D366",
    borderRadius: 14,
    paddingVertical: 13,
  },
  photosBtnText: { fontSize: 15, fontWeight: "700", color: "#fff" },
  sheetOverlay: { flex: 1, justifyContent: "flex-end" },
  sheetBackdrop: {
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
    padding: 20,
    paddingBottom: 36,
  },
  sheetTitle: { fontSize: 18, fontWeight: "700", color: C.text },
  sheetSub: { fontSize: 13, color: C.muted, marginTop: 2 },
  priceInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: C.tile,
    borderRadius: 14,
    paddingHorizontal: 14,
    marginTop: 6,
  },
  priceInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: "600",
    color: C.text,
    paddingVertical: 12,
  },
  priceCurrency: { fontSize: 14, fontWeight: "700", color: C.muted },
  sheetSave: {
    backgroundColor: C.blue,
    borderRadius: 14,
    alignItems: "center",
    paddingVertical: 14,
    marginTop: 16,
  },
  sheetSaveText: { fontSize: 15, fontWeight: "700", color: "#fff" },
  compareText: {
    fontSize: 12,
    color: C.muted,
    textDecorationLine: "line-through",
  },
  stepperCol: { alignItems: "center" },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: C.tile,
    borderRadius: 10,
    padding: 3,
  },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: C.card,
    alignItems: "center",
    justifyContent: "center",
  },
  stepBtnDisabled: { opacity: 0.35 },
  stepBtnText: { fontSize: 17, fontWeight: "700", color: C.text },
  stepValue: {
    minWidth: 26,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "700",
    color: C.text,
  },
  setStockBtn: {
    backgroundColor: "#EFF6FF",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: "center",
  },
  setStockBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: C.blue,
    textAlign: "center",
    lineHeight: 15,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: "700",
    color: C.muted,
    marginTop: 18,
  },
  fieldHint: { fontSize: 12, color: C.muted, marginTop: 8, lineHeight: 16 },
  discountPreview: {
    fontSize: 12,
    color: "#E11D48",
    fontWeight: "600",
    marginTop: 8,
    lineHeight: 16,
  },
  priceError: {
    fontSize: 12,
    color: "#B91C1C",
    fontWeight: "600",
    marginTop: 10,
    lineHeight: 16,
  },
  saleChipRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 10,
  },
  saleChip: {
    minWidth: 40,
    paddingVertical: 7,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: C.tile,
    alignItems: "center",
  },
  saleChipOn: { backgroundColor: "#E11D48" },
  saleChipText: { fontSize: 14, fontWeight: "700", color: C.text },
  saleChipTextOn: { color: "#FFF" },
  saleDaysLabel: { fontSize: 12, color: C.muted, fontWeight: "600" },
});
