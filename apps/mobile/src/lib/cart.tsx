import AsyncStorage from "@react-native-async-storage/async-storage";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { apiFetch, ApiError } from "./api";
import {
  getCustomer,
  getRegion,
  type Cart,
  type CartItem,
} from "./data";
import { demoMode, demoOffers, demoProducts, emptyDemoCart } from "./demo";

export const CART_ID_KEY = "hybreed_cart_id";

type CartContextValue = {
  cart: Cart | null;
  itemCount: number;
  loading: boolean;
  refresh: () => Promise<void>;
  addItem: (offerId: string, quantity?: number) => Promise<void>;
  updateQuantity: (lineId: string, quantity: number) => Promise<void>;
  removeItem: (lineId: string) => Promise<void>;
};

const CartContext = createContext<CartContextValue | null>(null);

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
};

const CART_FIELDS =
  "*items,*region,*items.product,*items.variant,*items.thumbnail,*items.metadata,+items.total,*items.offer,*items.offer.seller," +
  "*shipping_address,*billing_address,email,*shipping_methods,*payment_collection,*payment_collection.payment_sessions,*promotions," +
  "+item_subtotal,+total,+subtotal,+shipping_total,+discount_total,+tax_total";

/**
 * Optimistic line patch — applied instantly so qty taps/removals feel
 * immediate; the mutation response overwrites it with server truth, and on
 * failure the caller restores the snapshot (the snapback is the signal).
 */
const patchItems = (
  c: Cart | null,
  fn: (items: CartItem[]) => CartItem[],
): Cart | null => {
  if (!c) return c;
  const items = fn(c.items ?? []);
  const itemSubtotal = items.reduce(
    (s, i) => s + (i.subtotal ?? (i.unit_price ?? 0) * i.quantity),
    0,
  );
  const itemTotal = items.reduce(
    (s, i) => s + (i.total ?? (i.unit_price ?? 0) * i.quantity),
    0,
  );
  return {
    ...c,
    items,
    item_subtotal: itemSubtotal,
    subtotal: itemSubtotal,
    total: itemTotal + (c.shipping_total ?? 0) - (c.discount_total ?? 0),
  };
};

export const CartProvider = ({ children }: { children: React.ReactNode }) => {
  const [cart, setCart] = useState<Cart | null>(demoMode ? emptyDemoCart() : null);
  // "loading" tracks the initial hydration only — later refreshes leave it
  // false so consumers skeleton once instead of flashing on every refresh
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (demoMode) {
      setLoading(false);
      return;
    }
    try {
      const cartId = await AsyncStorage.getItem(CART_ID_KEY);
      if (!cartId) {
        setCart(null);
        return;
      }
      try {
        const res = await apiFetch<{ cart: Cart }>(`/store/carts/${cartId}`, {
          query: { fields: CART_FIELDS },
        });
        setCart(res.cart);
      } catch (error) {
        if (error instanceof ApiError && error.status === 404) {
          await AsyncStorage.removeItem(CART_ID_KEY);
          setCart(null);
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  // carts created or hydrated before login stay anonymous — attach the
  // signed-in customer so completed orders land on their account
  const attachCustomer = useCallback(async (c: Cart): Promise<Cart> => {
    const customer = await getCustomer();
    if (!customer || c.customer_id === customer.id) return c;
    try {
      const res = await apiFetch<{ cart: Cart }>(`/store/carts/${c.id}`, {
        method: "POST",
        auth: true,
        query: { fields: CART_FIELDS },
        body: {
          customer_id: customer.id,
          ...(customer.email ? { email: customer.email } : {}),
        },
      });
      return res.cart;
    } catch {
      return c;
    }
  }, []);

  const getOrCreateCart = useCallback(async (): Promise<Cart> => {
    // in-memory cart is authoritative while mounted — avoids a round trip
    if (cart?.id) return cart;

    const existing = await AsyncStorage.getItem(CART_ID_KEY);
    if (existing) {
      try {
        const res = await apiFetch<{ cart: Cart }>(
          `/store/carts/${existing}`,
          { auth: true, query: { fields: CART_FIELDS } },
        );
        return await attachCustomer(res.cart);
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) throw error;
        await AsyncStorage.removeItem(CART_ID_KEY);
      }
    }

    const region = await getRegion();
    if (!region) throw new Error("No region available");

    const res = await apiFetch<{ cart: Cart }>("/store/carts", {
      method: "POST",
      auth: true,
      body: { region_id: region.id },
    });
    await AsyncStorage.setItem(CART_ID_KEY, res.cart.id);
    return await attachCustomer(res.cart);
  }, [cart, attachCustomer]);

  const addItem = useCallback(
    async (offerId: string, quantity = 1) => {
      if (demoMode) {
        const offer = demoOffers.find(o => o.id === offerId);
        const product = demoProducts.find(p => p.id === offer?.product_id);
        if (!offer || !product) throw new Error("Sample item not found");
        setCart(previous => {
          const items = [...(previous?.items ?? [])];
          const existingIndex = items.findIndex(i => i.metadata?.offer_id === offerId);
          if (existingIndex >= 0) {
            items[existingIndex] = { ...items[existingIndex], quantity: items[existingIndex].quantity + quantity };
          } else {
            items.push({
              id: offer.id,
              title: product.title,
              quantity,
              unit_price: offer.calculated_price?.calculated_amount,
              metadata: { offer_id: offerId },
            });
          }
          const total = items.reduce((sum, item) => sum + (item.unit_price ?? 0) * item.quantity, 0);
          return { id: "demo-cart", items, total, subtotal: total };
        });
        return;
      }
      setLoading(true);
      try {
        const cart = await getOrCreateCart();
        const existing = cart.items?.find(
          i => i.metadata?.offer_id === offerId,
        );
        // Mutation endpoints return the refetched cart honoring `fields` —
        // use it directly instead of a second full-cart GET.
        if (existing) {
          const res = await apiFetch<{ cart: Cart }>(
            `/store/carts/${cart.id}/line-items/${existing.id}`,
            {
              method: "POST",
              query: { fields: CART_FIELDS },
              body: { quantity: existing.quantity + quantity },
            },
          );
          setCart(res.cart);
        } else {
          const res = await apiFetch<{ cart: Cart }>(
            `/store/carts/${cart.id}/line-items`,
            {
              method: "POST",
              query: { fields: CART_FIELDS },
              body: { offer_id: offerId, quantity },
            },
          );
          setCart(res.cart);
        }
      } finally {
        setLoading(false);
      }
    },
    [getOrCreateCart],
  );

  const removeItem = useCallback(
    async (lineId: string) => {
      if (demoMode) {
        setCart(previous => {
          const items = (previous?.items ?? []).filter(item => item.id !== lineId);
          const total = items.reduce((sum, item) => sum + (item.unit_price ?? 0) * item.quantity, 0);
          return { id: "demo-cart", items, total, subtotal: total };
        });
        return;
      }
      const cartId = cart?.id ?? (await AsyncStorage.getItem(CART_ID_KEY));
      if (!cartId) return;
      const snapshot = cart;
      setCart(c => patchItems(c, items => items.filter(i => i.id !== lineId)));
      try {
        const res = await apiFetch<{ parent: Cart }>(
          `/store/carts/${cartId}/line-items/${lineId}`,
          { method: "DELETE", query: { fields: CART_FIELDS } },
        );
        setCart(res.parent);
      } catch {
        setCart(snapshot);
      }
    },
    [cart],
  );

  const updateQuantity = useCallback(
    async (lineId: string, quantity: number) => {
      if (demoMode) {
        setCart(previous => {
          const items = (previous?.items ?? []).filter(item => item.id !== lineId || quantity > 0)
            .map(item => item.id === lineId ? { ...item, quantity } : item);
          const total = items.reduce((sum, item) => sum + (item.unit_price ?? 0) * item.quantity, 0);
          return { id: "demo-cart", items, total, subtotal: total };
        });
        return;
      }
      if (quantity <= 0) {
        await removeItem(lineId);
        return;
      }
      const cartId = cart?.id ?? (await AsyncStorage.getItem(CART_ID_KEY));
      if (!cartId) return;
      const snapshot = cart;
      setCart(c =>
        patchItems(c, items =>
          items.map(i =>
            i.id === lineId
              ? {
                  ...i,
                  quantity,
                  subtotal: (i.unit_price ?? 0) * quantity,
                  total: (i.unit_price ?? 0) * quantity,
                }
              : i,
          ),
        ),
      );
      try {
        const res = await apiFetch<{ cart: Cart }>(
          `/store/carts/${cartId}/line-items/${lineId}`,
          {
            method: "POST",
            query: { fields: CART_FIELDS },
            body: { quantity },
          },
        );
        setCart(res.cart);
      } catch {
        setCart(snapshot);
      }
    },
    [cart, removeItem],
  );

  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);

  const value = useMemo<CartContextValue>(
    () => ({
      cart,
      itemCount: cart?.items?.reduce((acc, i) => acc + i.quantity, 0) ?? 0,
      loading,
      refresh,
      addItem,
      updateQuantity,
      removeItem,
    }),
    [cart, loading, refresh, addItem, updateQuantity, removeItem],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};
