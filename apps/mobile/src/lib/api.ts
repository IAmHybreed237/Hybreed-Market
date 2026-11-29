import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";

const BASE_URL = process.env.EXPO_PUBLIC_MEDUSA_BACKEND_URL;
const PUBLISHABLE_KEY =
  process.env.EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY ?? "";

export const API_URL = BASE_URL;

const TOKEN_KEY = "hybreed_auth_token";

let cachedToken: string | null | undefined;

export const getAuthToken = async (): Promise<string | null> => {
  if (cachedToken !== undefined) return cachedToken;
  try {
    cachedToken = await SecureStore.getItemAsync(TOKEN_KEY);
  } catch {
    cachedToken = null;
  }
  if (cachedToken == null) {
    // one-time migration from plaintext AsyncStorage
    const legacy = await AsyncStorage.getItem(TOKEN_KEY);
    if (legacy) {
      cachedToken = legacy;
      try {
        await SecureStore.setItemAsync(TOKEN_KEY, legacy);
        await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
      } catch {
        // SecureStore unavailable — keep the AsyncStorage copy as fallback
      }
    }
  }
  return cachedToken;
};

type AuthChangeListener = (signedIn: boolean) => void;
const authChangeListeners = new Set<AuthChangeListener>();

/** Fires on sign-in, logout and 401 expiry. Returns unsubscribe. */
export const onAuthChange = (fn: AuthChangeListener) => {
  authChangeListeners.add(fn);
  return () => {
    authChangeListeners.delete(fn);
  };
};

const emitAuthChange = (signedIn: boolean) => {
  for (const fn of authChangeListeners) {
    try {
      fn(signedIn);
    } catch {}
  }
};

export const setAuthToken = async (token: string | null) => {
  cachedToken = token;
  emitAuthChange(!!token);
  try {
    if (token) {
      await SecureStore.setItemAsync(TOKEN_KEY, token);
    } else {
      await SecureStore.deleteItemAsync(TOKEN_KEY);
    }
    await AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
  } catch {
    // SecureStore unavailable (e.g. web) — degrade to AsyncStorage
    try {
      if (token) await AsyncStorage.setItem(TOKEN_KEY, token);
      else await AsyncStorage.removeItem(TOKEN_KEY);
    } catch {}
  }
};

export class ApiError extends Error {
  status: number;
  data: any;
  constructor(status: number, message: string, data?: any) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

/** Raised when a request exceeds the network timeout. */
export class ApiTimeoutError extends Error {
  constructor() {
    super("Request timed out — check your connection and try again");
    this.name = "ApiTimeoutError";
  }
}

// ---- auth lifecycle ----

type AuthListener = () => void;
const authListeners = new Set<AuthListener>();

/** Subscribe to session-invalidated events (401). Returns unsubscribe. */
export const onSessionExpired = (fn: AuthListener) => {
  authListeners.add(fn);
  return () => authListeners.delete(fn);
};

const sessionExpired = () => {
  if (cachedToken == null) return; // nothing to invalidate
  cachedToken = null;
  SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
  AsyncStorage.removeItem(TOKEN_KEY).catch(() => {});
  emitAuthChange(false);
  for (const fn of authListeners) {
    try {
      fn();
    } catch {}
  }
};

// ---- request layer ----

const TIMEOUT_MS = 20_000;
const GET_RETRY_DELAY_MS = 900;

// in-flight GET dedup: same URL resolving once serves every caller
const inflight = new Map<string, Promise<unknown>>();

const doFetch = async <T>(
  url: string,
  init: RequestInit,
  timeoutMs = TIMEOUT_MS,
): Promise<T> => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(url, { ...init, signal: ctrl.signal });
  } catch (e: any) {
    clearTimeout(timer);
    if (e?.name === "AbortError") throw new ApiTimeoutError();
    throw e;
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // non-JSON response
  }

  if (!res.ok) {
    // only an authenticated 401 invalidates the session — a failed login
    // attempt or an unauthed probe shouldn't fire session-expired listeners
    const carriedAuth = !!(init.headers as Record<string, string>)
      ?.Authorization;
    if (res.status === 401 && carriedAuth) sessionExpired();
    const message =
      json?.message ?? json?.error ?? `Request failed (${res.status})`;
    throw new ApiError(res.status, message, json);
  }

  return json as T;
};

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));

export const apiFetch = async <T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    query?: Record<
      string,
      string | number | boolean | (string | number)[] | undefined | null
    >;
    auth?: boolean;
    headers?: Record<string, string>;
    timeoutMs?: number;
  } = {},
): Promise<T> => {
  if (!BASE_URL || BASE_URL.includes("YOUR_COMPUTER_LAN_IP")) {
    throw new Error("Set EXPO_PUBLIC_MEDUSA_BACKEND_URL to your PC's Wi-Fi IP for live mode");
  }
  const {
    method = "GET",
    body,
    query,
    auth = false,
    headers: extraHeaders,
    timeoutMs,
  } = options;

  const qs = query
    ? "?" +
      Object.entries(query)
        .filter(([, v]) => v !== undefined && v !== null && v !== "")
        .flatMap(([k, v]) =>
          Array.isArray(v)
            ? v.map(
              item =>
                `${encodeURIComponent(k)}=${encodeURIComponent(String(item))}`,
              )
            : [
                `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`,
              ],
        )
        .join("&")
    : "";

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "x-publishable-api-key": PUBLISHABLE_KEY,
  };

  if (auth) {
    const token = await getAuthToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;
  }
  if (extraHeaders) Object.assign(headers, extraHeaders);

  const url = `${BASE_URL}${path}${qs}`;
  const init: RequestInit = {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  };

  // GETs: dedupe identical in-flight requests + one retry on flaky networks.
  if (method === "GET") {
    const pending = inflight.get(url);
    if (pending) return pending as Promise<T>;
    const p = (async () => {
      try {
        return await doFetch<T>(url, init, timeoutMs);
      } catch (e) {
        // retry once on network failure or 5xx, never on our own abort→timeout
        const retryable =
          e instanceof ApiTimeoutError ||
          (e instanceof ApiError && e.status >= 500) ||
          !(e instanceof ApiError);
        if (!retryable) throw e;
        await sleep(GET_RETRY_DELAY_MS);
        return await doFetch<T>(url, init, timeoutMs);
      }
    })();
    inflight.set(url, p);
    try {
      return await p;
    } finally {
      inflight.delete(url);
    }
  }

  return doFetch<T>(url, init, timeoutMs);
};
