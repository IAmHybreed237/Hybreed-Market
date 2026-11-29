import AsyncStorage from "@react-native-async-storage/async-storage";
import { getAuthToken } from "./api";

/**
 * Favorite-list storage, namespaced per customer.
 *
 * These keys used to be device-global — every account that signed in on the
 * same phone saw the same lists and the same list contents. Keys are now
 * suffixed with the customer id decoded from the auth JWT, so each account
 * reads only its own. Legacy global data is claimed once by the first
 * account that reads it (in practice the phone's owner) and then deleted,
 * so it can never surface for anyone else.
 */

const LISTS_BASE = "hb_favorite_lists";
const ITEMS_BASE = "hb_favorite_list_items";

const decodeActorId = (token: string): string | null => {
  try {
    const part = token.split(".")[1];
    if (!part) return null;
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const json = decodeURIComponent(
      atob(b64)
        .split("")
        .map(c => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
        .join(""),
    );
    const payload = JSON.parse(json);
    return typeof payload?.actor_id === "string" ? payload.actor_id : null;
  } catch {
    return null;
  }
};

/** Storage keys scoped to the signed-in customer — null when signed out. */
const scopedKeys = async (): Promise<{ lists: string; items: string } | null> => {
  const token = await getAuthToken();
  const actor = token ? decodeActorId(token) : null;
  if (!actor) return null;
  return {
    lists: `${LISTS_BASE}:${actor}`,
    items: `${ITEMS_BASE}:${actor}`,
  };
};

/** Move legacy device-global data into the caller's namespace exactly once. */
const claimLegacy = async (scoped: string, legacyBase: string) => {
  try {
    const [existing, legacy] = await Promise.all([
      AsyncStorage.getItem(scoped),
      AsyncStorage.getItem(legacyBase),
    ]);
    if (existing == null && legacy != null) {
      await AsyncStorage.setItem(scoped, legacy);
    }
    if (legacy != null) await AsyncStorage.removeItem(legacyBase);
  } catch {}
};

export const getFavoriteLists = async (): Promise<string[]> => {
  const keys = await scopedKeys();
  if (!keys) return [];
  await claimLegacy(keys.lists, LISTS_BASE);
  try {
    const raw = await AsyncStorage.getItem(keys.lists);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((x): x is string => typeof x === "string")
      : [];
  } catch {
    return [];
  }
};

export const saveFavoriteLists = async (names: string[]): Promise<void> => {
  const keys = await scopedKeys();
  if (!keys) return;
  await AsyncStorage.setItem(keys.lists, JSON.stringify(names)).catch(
    () => {},
  );
};

export const getFavoriteListItems = async (): Promise<
  Record<string, string[]>
> => {
  const keys = await scopedKeys();
  if (!keys) return {};
  await claimLegacy(keys.items, ITEMS_BASE);
  try {
    const raw = await AsyncStorage.getItem(keys.items);
    const parsed = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
};

export const saveFavoriteListItems = async (
  map: Record<string, string[]>,
): Promise<void> => {
  const keys = await scopedKeys();
  if (!keys) return;
  await AsyncStorage.setItem(keys.items, JSON.stringify(map)).catch(() => {});
};
