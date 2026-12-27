import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path, Polyline } from "react-native-svg";
import { MobileProductCard } from "../../components/MobileProductCard";
import { SkeletonBox } from "../../components/Skeleton";
import { useCart } from "../../lib/cart";
import {
  addToWishlist,
  formatPrice,
  getRegion,
  getWishlistIds,
  listProducts,
  removeFromWishlist,
  mediaAsset,
  type CartItem,
  type Product,
} from "../../lib/data";
import {
  wishlistAddLocal,
  wishlistRemoveLocal,
} from "../../lib/wishlist";
import { useT } from "../../lib/i18n";
import { demoMode } from "../../lib/demo";
import { theme } from "../../theme";

const I = ({
  d,
  s = 24,
  sw = 1.75,
  color = "#6B6B76",
}: {
  d: string;
  s?: number;
  sw?: number;
  color?: string;
}) => (
  <Svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
    <Path d={d} />
  </Svg>
);

const ChevronDown = ({ s = 20 }: { s?: number }) => (
  <Svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="#6B6B76" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <Polyline points="6 9 12 15 18 9" />
  </Svg>
);

const CheckIcon = () => (
  <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
    <Polyline points="20 6 9 17 4 12" />
  </Svg>
);

const MinusIcon = ({ color }: { color: string }) => (
  <I d="M5 12h14" s={19} sw={2.8} color={color} />
);

const PlusIcon = ({ color }: { color: string }) => (
  <I d="M12 5v14M5 12h14" s={19} sw={2.8} color={color} />
);

const walletIcon = require("../../../assets/img/wallet-icon.png");
const emptyCartArt = require("../../../assets/img/cart-empty.webp");

const icons = {
  heart: "M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z",
  share: "M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13",
  trash: "M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6h14zM10 11v6M14 11v6",
};

const Checkbox = ({
  checked,
  indet,
  onToggle,
  size = 22,
  label,
}: {
  checked: boolean;
  indet?: boolean;
  onToggle: () => void;
  size?: number;
  label: string;
}) => {
  const active = checked || indet;
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: indet ? "mixed" : checked }}
      accessibilityLabel={label}
      hitSlop={8}
      style={styles.checkboxHit}
    >
      <View
        style={[
          styles.checkboxBox,
          { width: size, height: size, borderRadius: 8 },
          active
            ? { borderColor: "#FFFFFF", backgroundColor: "#2563EB" }
            : { borderColor: "#C9C9D2", backgroundColor: "transparent" },
        ]}
      >
        {indet ? (
          <View style={styles.indetDash} />
        ) : checked ? (
          <CheckIcon />
        ) : null}
      </View>
    </Pressable>
  );
};

export default function CartScreen() {
  const t = useT();
  const insets = useSafeAreaInsets();
  const { cart, updateQuantity, removeItem, loading } = useCart();
  const items = cart?.items ?? [];
  const [deselected, setDeselected] = useState<Set<string>>(new Set());
  const [toast, setToast] = useState<string | null>(null);
  const [wishIds, setWishIds] = useState<Set<string>>(new Set());
  const [wishAuthed, setWishAuthed] = useState<boolean | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // while the cart is still hydrating don't flash the empty state
  const hydrating = loading && cart == null;
  const empty = !hydrating && items.length === 0;
  const [suggestions, setSuggestions] = useState<Product[] | null>(null);
  const { width: screenW } = useWindowDimensions();
  // two cards across the suggestion card's inner width (14 padding, 8 gap)
  const suggestCardW = (screenW - 28 - 8) / 2;
  const selected = new Set(items.map((i) => i.id).filter((id) => !deselected.has(id)));

  const selItems = items.filter((i) => selected.has(i.id));
  const allSelected = items.length > 0 && selItems.length === items.length;
  const someSelected = selItems.length > 0 && !allSelected;

  const toggleAll = () => {
    if (allSelected) {
      setDeselected(new Set(items.map((i) => i.id)));
    } else {
      setDeselected(new Set());
    }
  };
  const toggleOne = (id: string) =>
    setDeselected((s) => {
      const n = new Set(s);
      if (n.has(id)) {
        n.delete(id);
      } else {
        n.add(id);
      }
      return n;
    });

  const showToast = (t: string) => {
    setToast(t);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2500);
  };

  useEffect(() => {
    if (suggestions !== null) return;
    let alive = true;
    (async () => {
      try {
        const region = await getRegion();
        if (!region) return;
        const res = await listProducts({ regionId: region.id, limit: 6 });
        if (alive) setSuggestions(res.products);
      } catch {}
    })();
    return () => {
      alive = false;
    };
  }, [suggestions]);

  useEffect(() => {
    let alive = true;
    getWishlistIds().then(ids => {
      if (!alive) return;
      setWishAuthed(ids !== null);
      if (ids) setWishIds(new Set(ids));
    });
    return () => {
      alive = false;
    };
  }, []);

  const selectedProductIds = () =>
    Array.from(
      new Set(
        selItems
          .map(i => i.product_id)
          .filter((x): x is string => Boolean(x)),
      ),
    );

  const removeSelected = async () => {
    if (!selItems.length) return showToast(t("cart.select_items_first"));
    await Promise.all(selItems.map(i => removeItem(i.id)));
    setDeselected(new Set());
  };

  const shareCart = () => {
    if (!selItems.length) return showToast(t("cart.select_items_first"));
    const lines = selItems
      .map(i => `• ${i.product_title || i.title || t("cart.item_fallback")} x${i.quantity}`)
      .join("\n");
    const total = selItems.reduce(
      (s, i) => s + (i.unit_price ?? 0) * i.quantity,
      0,
    );
    Share.share({
      message: `${t("cart.share_intro")}\n${lines}\n${t("cart.share_total")} ${formatPrice(total, "XAF")}\n${process.env.EXPO_PUBLIC_STOREFRONT_URL ?? ""}`,
    }).catch(() => {});
  };

  const toggleWishlist = async () => {
    const pids = selectedProductIds();
    if (!pids.length) return showToast(t("cart.select_items_first"));
    if (wishAuthed === false)
      return showToast(t("cart.signin_favorites"));
    try {
      const toAdd = pids.filter(id => !wishIds.has(id));
      const toRemove = pids.filter(id => wishIds.has(id));
      await Promise.all([
        ...toAdd.map(addToWishlist),
        ...toRemove.map(removeFromWishlist),
      ]);
      setWishIds(prev => {
        const n = new Set(prev);
        toAdd.forEach(id => n.add(id));
        toRemove.forEach(id => n.delete(id));
        return n;
      });
      toAdd.forEach(wishlistAddLocal);
      toRemove.forEach(wishlistRemoveLocal);
      showToast(
        toAdd.length ? t("cart.saved_favorites") : t("cart.removed_favorites"),
      );
    } catch {
      showToast(t("cart.favorites_error"));
    }
  };

  const suggestSection =
    suggestions && suggestions.length > 0 ? (
      <View style={styles.suggestCard}>
        <Text style={styles.suggestTitle}>{t("cart.suggest_title")}</Text>
        <View style={styles.suggestGrid}>
          {suggestions.map(prod => (
            <MobileProductCard
              key={prod.id}
              product={prod}
              cardWidth={suggestCardW}
            />
          ))}
        </View>
      </View>
    ) : null;

  return (
    <View style={styles.page}>
      {/* A. header block */}
      <View style={[styles.headerBlock, { paddingTop: insets.top }]}>
        <Pressable style={styles.addrRow}>
          <Text style={styles.addrText} numberOfLines={1}>
            {t("cart.select_address")}
          </Text>
          <ChevronDown />
        </Pressable>
        {!empty && (
          <View style={styles.selectRow}>
            <View style={styles.selectLeft}>
              <Checkbox
                checked={allSelected}
                indet={someSelected}
                onToggle={toggleAll}
                label={t("cart.select_all")}
              />
              <Text style={styles.allText}>{t("cart.all")}</Text>
            </View>
            <View style={styles.selectActions}>
              <Pressable style={styles.actionBtn} onPress={toggleWishlist}>
                <I d={icons.heart} s={24} color="#6B6B76" />
              </Pressable>
              <Pressable style={styles.actionBtn} onPress={shareCart}>
                <I d={icons.share} s={24} color="#6B6B76" />
              </Pressable>
              <Pressable style={styles.actionBtn} onPress={removeSelected}>
                <I d={icons.trash} s={24} color={theme.colors.danger} />
              </Pressable>
            </View>
          </View>
        )}
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        {hydrating ? (
          <View>
            {[0, 1].map(i => (
              <View key={i} style={styles.skelRow}>
                <SkeletonBox
                  style={{ width: 104, height: 136, borderRadius: 12 }}
                />
                <View style={styles.skelText}>
                  <SkeletonBox style={{ width: "75%", height: 15 }} />
                  <SkeletonBox
                    style={{ width: "50%", height: 13, marginTop: 8 }}
                  />
                  <SkeletonBox
                    style={{ width: "35%", height: 16, marginTop: 14 }}
                  />
                </View>
              </View>
            ))}
          </View>
        ) : empty ? (
          <View>
            <View style={styles.emptyCard}>
              <View style={styles.emptyCardText}>
                <Text style={styles.emptyTitle}>{t("cart.empty_title")}</Text>
                <Text style={styles.emptySub}>{t("cart.empty_sub")}</Text>
              </View>
              <Image
                source={emptyCartArt}
                style={styles.emptyArt}
                contentFit="contain"
              />
            </View>
            {suggestSection}
          </View>
        ) : (
          <>
            {items.map((item) => (
              <CartRow
                key={item.id}
                item={item}
                selected={selected.has(item.id)}
                onToggle={() => toggleOne(item.id)}
                onUpdate={updateQuantity}
                onRemove={removeItem}
              />
            ))}
          </>
        )}
      </ScrollView>

      {!hydrating && !empty &&
        (demoMode ? (
          <Text style={styles.demoNote}>
            {t("cart.demo_note")}
          </Text>
        ) : (
          <Pressable
            style={styles.checkoutBtn}
            onPress={() => router.push("/checkout")}
          >
              <Text style={styles.checkoutBtnText}>
                {t("cart.to_checkout", { count: selItems.reduce((s, i) => s + i.quantity, 0) })}
              </Text>
              <View style={styles.checkoutRight}>
                <Image
                  source={walletIcon}
                  style={styles.checkoutWalletIcon}
                  tintColor="#fff"
                  contentFit="contain"
                />
                <Text style={styles.checkoutTotal}>
                  {formatPrice(
                    cart?.total ??
                      cart?.subtotal ??
                      selItems.reduce(
                        (s, i) => s + (i.unit_price ?? 0) * i.quantity,
                        0,
                      ),
                    "XAF",
                  )}
                </Text>
              </View>
            </Pressable>
        ))}
      {toast ? (
        <View style={[styles.toast, { bottom: insets.bottom + 90 }]} pointerEvents="none">
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}
    </View>
  );
}

const CartRow = ({
  item,
  selected,
  onToggle,
  onUpdate,
  onRemove,
}: {
  item: CartItem;
  selected: boolean;
  onToggle: () => void;
  onUpdate: (lineId: string, qty: number) => Promise<void>;
  onRemove: (lineId: string) => Promise<void>;
}) => {
  const t = useT();
  const title = item.product_title || item.title || t("cart.item_fallback");
  const price = item.unit_price ?? 0;
  const compare = item.compare_at_unit_price;
  const discounted = compare != null && compare > 0 && compare > price;
  const onSale =
    item.product?.metadata?.sale === true ||
    String(item.product?.metadata?.badge ?? "").trim().toUpperCase() === "SALE";
  const priceColor = onSale || discounted ? "#E11D48" : "#2563EB";
  const openProduct = () => {
    const h = item.product?.handle;
    if (h) router.push(`/product/${h}` as never);
  };

  return (
    <Pressable style={styles.row} onPress={openProduct}>
      <View style={styles.thumbWrap}>
        {item.thumbnail ? (
          <Image source={{ uri: mediaAsset(item.thumbnail, "thumb") }} style={styles.thumb} contentFit="cover" />
        ) : (
          <View style={[styles.thumb, styles.thumbEmpty]}>
            <Ionicons name="image-outline" size={18} color={theme.colors.textTertiary} />
          </View>
        )}
        <View style={styles.rowCheckbox}>
          <Checkbox
            checked={selected}
            onToggle={onToggle}
            size={20}
            label={t("cart.select_item", { title })}
          />
        </View>
      </View>
      <View style={styles.info}>
        <View style={styles.priceTopRow}>
          <Image
            source={walletIcon}
            style={styles.walletIcon}
            tintColor={priceColor}
            contentFit="contain"
          />
          <Text style={[styles.price, { color: priceColor }]}>
            {formatPrice(price * item.quantity, "XAF")}
          </Text>
          {discounted && (
            <Text style={styles.comparePrice}>
              {formatPrice(compare * item.quantity, "XAF")}
            </Text>
          )}
        </View>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        {item.variant?.title ? (
          <Text style={styles.variant}>{item.variant.title}</Text>
        ) : null}
        <Text style={styles.deliveryText}>{t("cart.delivery_tomorrow")}</Text>
        <View style={styles.controls}>
          <View style={styles.qtyWrap}>
            <Pressable
              style={styles.qtyBtn}
              onPress={() => onUpdate(item.id, item.quantity - 1)}
              disabled={item.quantity <= 1}
              hitSlop={8}
            >
              <MinusIcon color={item.quantity > 1 ? "#2563EB" : "#9ca3af"} />
            </Pressable>
            <Text style={styles.qtyText}>{item.quantity}</Text>
            <Pressable
              style={styles.qtyBtn}
              onPress={() => onUpdate(item.id, item.quantity + 1)}
              hitSlop={8}
            >
              <PlusIcon color="#2563EB" />
            </Pressable>
          </View>
        </View>
        <Pressable onPress={() => onRemove(item.id)} hitSlop={8} style={styles.removeBtn}>
          <Ionicons name="trash-outline" size={20} color={theme.colors.danger} />
        </Pressable>
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#F5F5F7" },
  scroll: { flex: 1 },
  scrollContent: { paddingTop: 6, paddingBottom: 110, flexGrow: 1 },
  headerBlock: {
    backgroundColor: "#FFFFFF",
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  addrRow: {
    width: "100%",
    height: 44,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  addrText: {
    fontSize: 18,
    color: "#1F1F23",
    maxWidth: "80%",
  },
  selectRow: {
    height: 56,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selectLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  allText: { fontSize: 18, color: "#1F1F23" },
  selectActions: { flexDirection: "row", alignItems: "center", gap: 12 },
  actionBtn: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxHit: {
    width: 44,
    height: 44,
    margin: -10,
    alignItems: "center",
    justifyContent: "center",
  },
  checkboxBox: {
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  indetDash: {
    width: 10,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: "#FFFFFF",
  },
  rowCheckbox: {
    position: "absolute",
    top: 4,
    left: 4,
  },

  row: {
    flexDirection: "row",
    backgroundColor: theme.colors.surface,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.colors.border,
    paddingHorizontal: 14,
    paddingVertical: 14,
    gap: 14,
    marginBottom: 6,
  },
  skelRow: { flexDirection: "row", marginBottom: 20 },
  skelText: { flex: 1, marginLeft: 12 },
  thumbWrap: {
    width: 104,
    height: 136,
    borderRadius: theme.radius.sm,
    overflow: "hidden",
    backgroundColor: "#F0F0F3",
  },
  thumb: { width: 104, height: 136, backgroundColor: "#F0F0F3" },
  thumbEmpty: { alignItems: "center", justifyContent: "center" },
  info: { flex: 1, gap: 3 },
  priceTopRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  walletIcon: { width: 18, height: 18 },
  title: { fontSize: 15, fontWeight: "400", color: theme.colors.text },
  variant: { fontSize: 13, color: theme.colors.textSecondary },
  price: { fontSize: 17, fontWeight: "600", color: theme.colors.text },
  comparePrice: {
    fontSize: 13,
    color: theme.colors.textTertiary,
    textDecorationLine: "line-through",
  },
  deliveryText: {
    fontSize: 14,
    fontWeight: "500",
    color: theme.colors.text,
    marginTop: 3,
  },
  controls: { flexDirection: "row", alignItems: "center", marginTop: 6, gap: 12 },
  qtyWrap: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    backgroundColor: "#F6F6F9",
    overflow: "hidden",
  },
  qtyBtn: { paddingHorizontal: 10, paddingVertical: 11 },
  qtyText: { fontSize: 15, fontWeight: "700", color: theme.colors.text, minWidth: 22, textAlign: "center" },
  removeBtn: { position: "absolute", bottom: 0, right: 0, padding: 4 },
  emptyCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    marginTop: 8,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 16,
  },
  emptyCardText: { flex: 1, paddingRight: 8 },
  emptyTitle: {
    fontSize: 22,
    fontWeight: "600",
    color: theme.colors.text,
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 14,
    color: theme.colors.textSecondary,
    lineHeight: 20,
  },
  emptyArt: { width: 84, height: 80 },
  suggestCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: 20,
    marginTop: 6,
    padding: 14,
  },
  suggestTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: theme.colors.text,
    marginBottom: 12,
  },
  suggestGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
  },
  demoNote: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 10,
    textAlign: "center",
    fontSize: 13,
    color: theme.colors.textSecondary,
  },
  // floats over the list — same slot/shadow as the wallet "All Products" pill
  checkoutBtn: {
    position: "absolute",
    left: 8,
    right: 8,
    bottom: 10,
    height: 51,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    backgroundColor: "#F97316",
    borderRadius: 16,
    paddingHorizontal: 20,
    zIndex: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 16,
    elevation: 6,
  },
  checkoutBtnText: { color: "#fff", fontSize: 15, fontWeight: "600" },
  checkoutRight: { flexDirection: "row", alignItems: "center", gap: 6 },
  checkoutWalletIcon: { width: 18, height: 18 },
  checkoutTotal: { color: "#fff", fontSize: 16, fontWeight: "600" },
  toast: {
    position: "absolute",
    alignSelf: "center",
    backgroundColor: "rgba(31,31,35,0.92)",
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  toastText: { color: "#fff", fontSize: 13, fontWeight: "600" },
});
