/**
 * Site-flag key taxonomy.
 *
 * PREBUILT_FLAG_KEYS are the platform's promotional calendar — they exist in
 * the database at all times (auto-provisioned) and cannot be deleted, because
 * their product-pool semantics get wired by key. Any other key an admin
 * creates is a custom (ad-slot) flag and is deletable.
 *
 * CONFIG_FLAG_KEYS share the same table but are platform settings owned by
 * lib/platform-config.ts — they must never appear in flag UIs or the public
 * store feed, and the flags API must never overwrite their payloads.
 *
 * DEFAULT_FLAG_KEY is the fallback artwork shown when no campaign is live.
 * It has no on/off switch — it is implicitly active whenever nothing else is.
 */

export const DEFAULT_FLAG_KEY = "default"

export const PREBUILT_FLAG_KEYS = [
  DEFAULT_FLAG_KEY,
  "black_friday",
  "valentines_day",
  "womens_day",
  "mothers_day",
  "fathers_day",
  "eid_fitr",
  "tabaski",
  "back_to_school",
  "christmas_ny",
  "flash_sale",
] as const

export const CONFIG_FLAG_KEYS = ["points", "loyalty", "price_guard"] as const

export const isConfigKey = (key: string) =>
  (CONFIG_FLAG_KEYS as readonly string[]).includes(key)

export const isPrebuiltKey = (key: string) =>
  (PREBUILT_FLAG_KEYS as readonly string[]).includes(key)
