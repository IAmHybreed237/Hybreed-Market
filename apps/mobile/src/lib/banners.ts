import { Linking } from "react-native";
import { router } from "expo-router";
import { apiFetch } from "./api";

/**
 * Admin-managed advertisement banners. The API returns only live banners
 * (enabled, inside their optional schedule window); every surface falls back
 * to its bundled artwork when its slot comes back empty, so a network
 * failure or an empty inventory never renders blank space.
 */

export type BannerSlot = "home_hero" | "home_mid" | "profile_promo";

export type Banner = {
  key: string;
  slot: BannerSlot;
  image: string;
  link_type?: "none" | "catalog" | "category" | "product" | "seller" | "campaign" | "url";
  link_value?: string | null;
  order?: number;
  text_chip?: string;
  text_heading?: string;
  text_sub?: string;
  text_cta?: string;
};

type BannerFeed = Record<BannerSlot, Banner[]>;

// short session cache — pull-to-refresh across surfaces shouldn't refetch,
// and the admin's changes appearing within minutes is plenty for ad artwork
let cache: { at: number; feed: BannerFeed } | null = null;
const TTL_MS = 5 * 60_000;

export const getBanners = async (): Promise<BannerFeed | null> => {
  if (cache && Date.now() - cache.at < TTL_MS) return cache.feed;
  try {
    const res = await apiFetch<{ banners: BannerFeed }>("/store/banners");
    if (res?.banners) {
      cache = { at: Date.now(), feed: res.banners };
      return res.banners;
    }
  } catch {}
  return null;
};

/** True when the slot has at least one live admin banner. */
export const slotBanners = (feed: BannerFeed | null, slot: BannerSlot): Banner[] =>
  feed?.[slot] ?? [];

/**
 * Resolve a banner tap. Pure artwork with no destination does nothing;
 * external URLs leave the app for the browser — everything else routes in-app.
 */
export const openBannerLink = (banner: Banner) => {
  const value = banner.link_value?.trim();
  switch (banner.link_type) {
    case "catalog":
      router.push("/(tabs)/catalog" as never);
      break;
    case "category":
      if (value) router.push(`/category/${value}` as never);
      break;
    case "product":
      if (value) router.push(`/product/${value}` as never);
      break;
    case "seller":
      if (value) router.push(`/seller/${value}` as never);
      break;
    case "campaign":
      if (value) router.push(`/campaign/${value}` as never);
      break;
    case "url":
      if (value && /^https?:\/\//i.test(value)) {
        void Linking.openURL(value).catch(() => {});
      }
      break;
    default:
      break;
  }
};
