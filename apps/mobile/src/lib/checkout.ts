import { apiFetch } from "./api";
import type { Cart, CartAddress } from "./data";

export const WALLET_PROVIDER_ID = "pp_wallet_wallet";
export const WALLET_PROMO_CODE = "WALLET3";

export const PRIORITY_OFFER_ID =
  process.env.EXPO_PUBLIC_PRIORITY_OFFER_ID ?? "";
export const PRIORITY_FEE = 500;

export const isWalletProvider = (id?: string) => id === WALLET_PROVIDER_ID;
export const isNotchPayProvider = (id?: string) => !!id?.startsWith("pp_notchpay");

// ---- Shipping ----

export type ShippingOption = {
  id: string;
  name?: string;
  amount?: number;
  price_type?: string;
  seller_id?: string;
  seller_name?: string;
};

/** Shipping options grouped by seller id (Mercur extension). */
export const listCartShippingOptions = async (
  cartId: string,
): Promise<Record<string, ShippingOption[]>> => {
  const res = await apiFetch<{
    shipping_options?: Record<string, ShippingOption[]> | ShippingOption[];
  }>("/store/shipping-options", {
    query: {
      cart_id: cartId,
      fields: "+service_zone.fulfillment_set.type",
    },
  });
  const raw = res.shipping_options;
  if (!raw) return {};
  if (Array.isArray(raw)) {
    const grouped: Record<string, ShippingOption[]> = {};
    for (const opt of raw) {
      const sid = (opt as ShippingOption).seller_id ?? "_default";
      (grouped[sid] ??= []).push(opt);
    }
    return grouped;
  }
  return raw;
};

/** Price for calculated-type options; flat options already carry `amount`. */
export const calculateShippingPrice = async (
  optionId: string,
  cartId: string,
): Promise<number | null> => {
  try {
    const res = await apiFetch<{ shipping_option?: { amount?: number } }>(
      `/store/shipping-options/${optionId}/calculate`,
      { method: "POST", body: { cart_id: cartId } },
    );
    return res.shipping_option?.amount ?? null;
  } catch {
    return null;
  }
};

export const setCartAddress = async (
  cartId: string,
  address: CartAddress,
  email?: string | null,
): Promise<void> => {
  await apiFetch(`/store/carts/${cartId}`, {
    method: "POST",
    body: {
      shipping_address: { ...address, country_code: address.country_code || "cm" },
      billing_address: { ...address, country_code: address.country_code || "cm" },
      ...(email ? { email } : {}),
    },
  });
};

export const setShippingMethod = async (
  cartId: string,
  optionId: string,
): Promise<void> => {
  await apiFetch(`/store/carts/${cartId}/shipping-methods`, {
    method: "POST",
    body: { option_id: optionId },
  });
};

// ---- Payment ----

export type PaymentProvider = { id: string };

export const listPaymentProviders = async (
  regionId?: string,
): Promise<PaymentProvider[]> => {
  if (!regionId) return [];
  try {
    const res = await apiFetch<{ payment_providers?: PaymentProvider[] }>(
      "/store/payment-providers",
      { query: { region_id: regionId } },
    );
    return res.payment_providers ?? [];
  } catch {
    return [];
  }
};

export const ensurePaymentCollection = async (cartId: string) => {
  const res = await apiFetch<{ payment_collection: { id: string } }>(
    "/store/payment-collections",
    { method: "POST", body: { cart_id: cartId } },
  );
  return res.payment_collection;
};

export const createPaymentSession = async (
  collectionId: string,
  providerId: string,
  data?: Record<string, unknown>,
) => {
  return apiFetch<{ payment_collection?: { payment_sessions?: unknown[] } }>(
    `/store/payment-collections/${collectionId}/payment-sessions`,
    {
      method: "POST",
      body: { provider_id: providerId, ...(data ? { data } : {}) },
      // walletBalanceGuard reads the customer off the token for wallet sessions
      auth: true,
    },
  );
};

export const applyPromo = async (cartId: string, code: string) => {
  await apiFetch(`/store/carts/${cartId}`, {
    method: "POST",
    body: { promo_codes: [code] },
  });
};

export const removePromo = async (cartId: string, promoId: string) => {
  await apiFetch(`/store/carts/${cartId}/promotions`, {
    method: "DELETE",
    body: { promo_codes: [promoId] },
  });
};

// ---- Order ----

export type CompleteResult = {
  ok: boolean;
  orderGroupId?: string;
  orderId?: string;
  error?: string;
};

export const completeCart = async (cart: Cart): Promise<CompleteResult> => {
  try {
    const res = await apiFetch<Record<string, any>>(
      `/store/carts/${cart.id}/complete`,
      { method: "POST", auth: true },
    );
    const orderGroupId = res?.order_group?.id ?? res?.data?.order_group?.id;
    const orderId = res?.order?.id ?? res?.data?.order?.id;
    return { ok: true, orderGroupId, orderId };
  } catch (e: any) {
    return {
      ok: false,
      error:
        e?.message?.replace("Error setting up the request: ", "") ||
        "Could not place the order",
    };
  }
};

export const pendingSession = (cart: Cart | null) =>
  cart?.payment_collection?.payment_sessions?.find(
    s => s.status === "pending" || s.status === "pending_authorization",
  );

// ---- Priority handling ----

/** The 500 F platform-fee offer is a real cart line item — its presence is
 *  the flag, so totals and payment sessions cover it automatically. */
export const isPriorityItem = (item: any): boolean =>
  !!item &&
  (item.metadata?.offer_id === PRIORITY_OFFER_ID ||
    item.variant_sku === "HYBREED-PRIORITY" ||
    item.product?.metadata?.service_fee === true ||
    (typeof item.title === "string" &&
      item.title.startsWith("Hybreed Priority")));

export const cartHasPriority = (cart: Cart | null): boolean =>
  (cart?.items ?? []).some(isPriorityItem);

/** Adds/removes the priority fee item; callers should refresh afterwards. */
export const setCartPriority = async (
  cartId: string,
  on: boolean,
  items: any[],
): Promise<void> => {
  if (!PRIORITY_OFFER_ID) return;
  const existing = items.find(isPriorityItem);
  if (on && !existing) {
    await apiFetch(`/store/carts/${cartId}/line-items`, {
      method: "POST",
      body: { offer_id: PRIORITY_OFFER_ID, quantity: 1 },
    });
  } else if (!on && existing) {
    await apiFetch(`/store/carts/${cartId}/line-items/${existing.id}`, {
      method: "DELETE",
    });
  }
};
