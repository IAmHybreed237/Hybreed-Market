import AsyncStorage from "@react-native-async-storage/async-storage";
import { setAnalyticsCity } from "./analytics";

/**
 * Coarse city detection for "Trending in {city}" and location-aware ranking.
 *
 * Design rules (Cameroon constraints):
 * - ONE GPS fix per app session at most, cached for days — GPS is battery
 *   and time expensive, and a city doesn't change while sitting still
 * - coarse accuracy only: we need a city, not a street
 * - permission denial is permanent until the user picks manually — no
 *   nagging loops
 * - manual picker is always available as an escape hatch
 * - everything degrades silently: no location → region-level behavior
 */

const CITY_KEY = "hb_user_city";
const CITY_SOURCE_KEY = "hb_user_city_source"; // "gps" | "manual"
const PERM_DENIED_KEY = "hb_location_perm_denied";
const GPS_CACHE_MS = 3 * 24 * 60 * 60 * 1000; // re-fix at most every 3 days
const GPS_AT_KEY = "hb_user_city_at";

// Cameroon cities covered by the marketplace, ordered by population —
// the picker shows this list, and GPS snaps to the nearest entry
export const KNOWN_CITIES = [
  "Douala",
  "Yaoundé",
  "Bamenda",
  "Bafoussam",
  "Garoua",
  "Maroua",
  "Buea",
  "Nkongsamba",
  "Ngaoundéré",
  "Kumba",
  "Limbe",
  "Kribi",
  "Bertoua",
  "Ebolowa",
  "Dschang",
];

type LocationState = {
  city: string | null;
  source: "gps" | "manual" | null;
  loading: boolean;
  permissionDenied: boolean;
};

let state: LocationState = {
  city: null,
  source: null,
  loading: false,
  permissionDenied: false,
};

const listeners = new Set<() => void>();
const emit = () => {
  for (const fn of listeners) {
    try {
      fn();
    } catch {}
  }
};

export const subscribeLocation = (fn: () => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export const getLocationState = (): LocationState => state;

const persist = async () => {
  try {
    if (state.city) {
      await AsyncStorage.setItem(CITY_KEY, state.city);
      await AsyncStorage.setItem(CITY_SOURCE_KEY, state.source ?? "");
    } else {
      await AsyncStorage.removeItem(CITY_KEY);
      await AsyncStorage.removeItem(CITY_SOURCE_KEY);
    }
  } catch {}
};

const apply = async (city: string | null, source: "gps" | "manual" | null) => {
  state = { ...state, city, source, loading: false };
  setAnalyticsCity(city);
  emit();
  await persist();
};

/** hydrate from storage — call once at app start */
export const initLocation = async () => {
  try {
    const [city, source, denied] = await Promise.all([
      AsyncStorage.getItem(CITY_KEY),
      AsyncStorage.getItem(CITY_SOURCE_KEY),
      AsyncStorage.getItem(PERM_DENIED_KEY),
    ]);
    state = {
      city,
      source: source === "gps" || source === "manual" ? source : null,
      loading: false,
      permissionDenied: denied === "1",
    };
    if (city) setAnalyticsCity(city);
    emit();
  } catch {}
};

/** snap coordinates to the nearest known city. Cameroon spans roughly
 *  lat 1.7–13, lng 8.5–16.2 — a simple nearest-neighbour over the city
 *  table is plenty at city scale. */
const CITY_COORDS: Record<string, [number, number]> = {
  Douala: [4.05, 9.7],
  "Yaoundé": [3.87, 11.52],
  Bamenda: [5.96, 10.15],
  Bafoussam: [5.48, 10.42],
  Garoua: [9.3, 13.4],
  Maroua: [10.59, 14.32],
  Buea: [4.16, 9.23],
  Nkongsamba: [4.95, 9.93],
  "Ngaoundéré": [7.32, 13.58],
  Kumba: [4.64, 9.45],
  Limbe: [4.02, 9.2],
  Kribi: [2.95, 9.91],
  Bertoua: [4.58, 13.68],
  Ebolowa: [2.9, 11.15],
  Dschang: [5.45, 10.06],
};

const nearestCity = (lat: number, lng: number): string => {
  let best = "Douala";
  let bestD = Infinity;
  for (const [city, [clat, clng]] of Object.entries(CITY_COORDS)) {
    const d = (clat - lat) ** 2 + (clng - lng) ** 2;
    if (d < bestD) {
      bestD = d;
      best = city;
    }
  }
  return best;
};

/**
 * Attempt a one-shot GPS fix. Silent on every failure path — denial,
 * timeout, offline — because location is enhancement, never requirement.
 * Respects the 3-day re-fix cache unless forced.
 */
export const detectCityFromGps = async (force = false): Promise<void> => {
  if (state.loading) return;
  try {
    if (!force) {
      const at = await AsyncStorage.getItem(GPS_AT_KEY);
      if (at && Date.now() - Number(at) < GPS_CACHE_MS && state.city) return;
      if (state.permissionDenied) return;
    }

    state = { ...state, loading: true };
    emit();

    // lazy require so the module loads even if expo-location isn't linked
    // (Expo Go / dev-build differences) — location just stays manual-only
    let Location: any;
    try {
      Location = require("expo-location");
    } catch {
      state = { ...state, loading: false };
      emit();
      return;
    }

    const perm = await Location.requestForegroundPermissionsAsync();
    if (!perm.granted) {
      state = { ...state, loading: false, permissionDenied: true };
      AsyncStorage.setItem(PERM_DENIED_KEY, "1").catch(() => {});
      emit();
      return;
    }

    const fix = await Promise.race([
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Low, // city-scale, fast + battery-light
      }),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 8000)),
    ]);

    const { latitude, longitude } = (fix as any).coords;
    const city = nearestCity(latitude, longitude);
    AsyncStorage.setItem(GPS_AT_KEY, String(Date.now())).catch(() => {});
    await apply(city, "gps");
  } catch {
    state = { ...state, loading: false };
    emit();
  }
};

/** manual picker selection — always honored, overrides GPS */
export const setManualCity = async (city: string | null) => {
  await apply(city, city ? "manual" : null);
};
