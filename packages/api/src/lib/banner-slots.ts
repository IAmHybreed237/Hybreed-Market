/**
 * Advertisement banner slots — fixed positions in the app where the admin
 * controls content without a release.
 *
 * Banners live in the site_flag table (same pattern as platform settings)
 * with keys `banner:<slot>:<id>` so no migration is needed. The site-flags
 * surfaces must exclude them — isBannerKey() is the shared test.
 *
 * Each slot knows its artwork shape: uploads are validated against the
 * accept window so a wrong-shaped image never reaches the app.
 */

export const BANNER_KEY_PREFIX = "banner:"

export const isBannerKey = (key: string) => key.startsWith(BANNER_KEY_PREFIX)

export const BANNER_SLOTS = ["home_hero", "home_mid", "profile_promo"] as const
export type BannerSlot = (typeof BANNER_SLOTS)[number]

export const isBannerSlot = (s: string): s is BannerSlot =>
  (BANNER_SLOTS as readonly string[]).includes(s)

/**
 * Aspect-ratio acceptance windows per slot (width/height).
 *  home_hero      — the carousel is 750x400 (1.875:1)
 *  home_mid       — renders in a 4:3 box (1.333:1)
 *  profile_promo  — fixed-height 150 strip, full width (~2.4:1 at 360px)
 */
export const SLOT_SPECS: Record<
  BannerSlot,
  { minRatio: number; maxRatio: number; minWidth: number; hint: string }
> = {
  home_hero: {
    minRatio: 1.6,
    maxRatio: 2.15,
    minWidth: 750,
    hint: "750x400 (1.9:1)",
  },
  home_mid: {
    minRatio: 1.2,
    maxRatio: 1.5,
    minWidth: 600,
    hint: "800x600 (4:3)",
  },
  profile_promo: {
    minRatio: 1.9,
    maxRatio: 3.2,
    minWidth: 720,
    hint: "1080x450 (2.4:1)",
  },
}

export const BANNER_LINK_TYPES = [
  "none",
  "catalog",
  "category",
  "product",
  "seller",
  "campaign",
  "url",
] as const
export type BannerLinkType = (typeof BANNER_LINK_TYPES)[number]

export const isBannerLinkType = (s: string): s is BannerLinkType =>
  (BANNER_LINK_TYPES as readonly string[]).includes(s)
