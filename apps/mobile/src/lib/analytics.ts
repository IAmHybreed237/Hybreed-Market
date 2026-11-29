import AsyncStorage from "@react-native-async-storage/async-storage";
import { AppState } from "react-native";
import { apiFetch } from "./api";

/**
 * Behavioral analytics — data-frugal by design for slow/expensive networks:
 *
 * - events are compact objects queued in memory
 * - persisted to AsyncStorage so app kills don't lose them (capped)
 * - flushed in ONE batched request when: 15 events queued, 45s elapsed,
 *   or the app goes to background — never one request per tap
 * - flush failures keep the queue (capped) for the next flush; the queue
 *   never grows unboundedly — oldest events drop first
 * - everything here is fire-and-forget: tracking must never block, slow
 *   or break a user-facing flow
 */

const DEVICE_KEY = "hb_device_id";
const QUEUE_KEY = "hb_analytics_queue";
const FLUSH_AT = 15; // events per batch
const FLUSH_INTERVAL_MS = 45_000;
const MAX_QUEUED = 150; // FIFO cap — on a dead connection we drop oldest

export type AnalyticsEvent = {
  type:
    | "view"
    | "impression"
    | "search"
    | "like"
    | "unlike"
    | "list_add"
    | "cart_add"
    | "purchase"
    | "follow_seller"
    | "share"
    | "promo";
  product_id?: string;
  seller_id?: string;
  category_ids?: string[];
  term?: string;
  price?: number;
  weight?: number;
  city?: string;
};

// ---- device identity: stable anonymous id, generated once ----
let deviceId: string | null = null;
export const getDeviceId = async (): Promise<string> => {
  if (deviceId) return deviceId;
  try {
    const stored = await AsyncStorage.getItem(DEVICE_KEY);
    if (stored) {
      deviceId = stored;
      return stored;
    }
  } catch {}
  const id =
    "dev_" +
    Date.now().toString(36) +
    Math.random().toString(36).slice(2, 12);
  deviceId = id;
  AsyncStorage.setItem(DEVICE_KEY, id).catch(() => {});
  return id;
};

// ---- city: set by the location module once known ----
let currentCity: string | null = null;
export const setAnalyticsCity = (city: string | null) => {
  currentCity = city;
};

// ---- queue ----
let queue: AnalyticsEvent[] = [];
let loaded = false;
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let flushing = false;

const persist = async () => {
  try {
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
  } catch {}
};

const loadQueue = async () => {
  if (loaded) return;
  loaded = true;
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) queue = parsed.slice(-MAX_QUEUED);
    }
  } catch {}
};

const flush = async () => {
  if (flushing || !queue.length) return;
  flushing = true;
  // send at most FLUSH_AT*2 per flush so one request stays small on 2G
  const batch = queue.slice(0, FLUSH_AT * 2);
  try {
    const did = await getDeviceId();
    await apiFetch("/store/tracking/events", {
      method: "POST",
      body: {
        events: batch.map((e) => ({ ...e, device_id: did })),
      },
      timeoutMs: 10_000,
    });
    queue = queue.slice(batch.length);
    void persist();
  } catch {
    // keep the queue — next flush retries. the cap prevents unbounded growth.
  } finally {
    flushing = false;
  }
};

const scheduleFlush = () => {
  if (flushTimer) return;
  flushTimer = setTimeout(() => {
    flushTimer = null;
    void flush();
    // re-arm if there's still a backlog
    if (queue.length) scheduleFlush();
  }, FLUSH_INTERVAL_MS);
};

// flush on backgrounding — the natural batching boundary of a session
let appStateHooked = false;
const hookAppState = () => {
  if (appStateHooked) return;
  appStateHooked = true;
  AppState.addEventListener("change", (state) => {
    if (state === "background" || state === "inactive") {
      void flush();
    }
  });
};

/** Queue a behavioral event. Never throws, never awaits the network. */
export const track = (event: AnalyticsEvent) => {
  try {
    hookAppState();
    void loadQueue();
    const e = { ...event };
    if (!e.city && currentCity) e.city = currentCity;
    queue.push(e);
    if (queue.length > MAX_QUEUED) queue = queue.slice(-MAX_QUEUED);
    if (queue.length >= FLUSH_AT) {
      void flush();
    } else {
      scheduleFlush();
      // persist lazily — cheap insurance against process death
      void persist();
    }
  } catch {}
};

// ---- convenience wrappers with consistent shapes ----

export const trackProductView = (p: {
  id: string;
  categoryIds?: string[];
  sellerId?: string;
  price?: number | null;
}) =>
  track({
    type: "view",
    product_id: p.id,
    category_ids: p.categoryIds,
    seller_id: p.sellerId,
    price: p.price ?? undefined,
  });

export const trackSearch = (term: string) =>
  track({ type: "search", term });

export const trackLike = (p: {
  id: string;
  categoryIds?: string[];
  sellerId?: string;
  price?: number | null;
}) =>
  track({
    type: "like",
    product_id: p.id,
    category_ids: p.categoryIds,
    seller_id: p.sellerId,
    price: p.price ?? undefined,
  });

export const trackUnlike = (productId: string) =>
  track({ type: "unlike", product_id: productId });

export const trackCartAdd = (p: {
  id: string;
  categoryIds?: string[];
  sellerId?: string;
  price?: number | null;
}) =>
  track({
    type: "cart_add",
    product_id: p.id,
    category_ids: p.categoryIds,
    seller_id: p.sellerId,
    price: p.price ?? undefined,
  });

export const trackPurchase = (
  items: {
    id: string;
    categoryIds?: string[];
    sellerId?: string;
    price?: number | null;
  }[],
) => {
  for (const p of items) {
    track({
      type: "purchase",
      product_id: p.id,
      category_ids: p.categoryIds,
      seller_id: p.sellerId,
      price: p.price ?? undefined,
    });
  }
};

export const trackSellerFollow = (sellerId: string) =>
  track({ type: "follow_seller", seller_id: sellerId });

export const trackShare = (productId: string) =>
  track({ type: "share", product_id: productId });

/** debug helper — how many events are waiting to flush */
export const pendingEventCount = () => queue.length;
