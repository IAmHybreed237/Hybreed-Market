// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SITE_FLAGS_MODULE } from "../../../modules/site-flags/service"
import {
  DEFAULT_FLAG_KEY,
  PREBUILT_FLAG_KEYS,
  isConfigKey,
  isPrebuiltKey,
} from "../../../lib/site-flag-keys"
import { isBannerKey } from "../../../lib/banner-slots"

const KEY_PATTERN = /^[a-z][a-z0-9_]{1,40}$/

const shape = (f: any) => ({
  id: f.id,
  key: f.key,
  enabled: f.enabled,
  payload: f.payload ?? null,
  builtin: isPrebuiltKey(f.key),
  is_default: f.key === DEFAULT_FLAG_KEY,
})

/**
 * GET /admin/site-flags
 * Lists promotional flags. Platform-config rows (points/loyalty/price_guard)
 * are hidden — they are settings, not flags. Missing prebuilt rows are
 * auto-provisioned (disabled) so the admin always sees the full calendar.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const flags: any = req.scope.resolve(SITE_FLAGS_MODULE)
  const rows = await flags.listSiteFlags({}, { take: 200 })
  const present = new Set((rows ?? []).map((r: any) => r.key))

  const missing = PREBUILT_FLAG_KEYS.filter((k) => !present.has(k))
  for (const key of missing) {
    try {
      await flags.createSiteFlags({ key, enabled: false, payload: null })
    } catch {
      // concurrent provisioning — ignore
    }
  }

  const all = missing.length
    ? await flags.listSiteFlags({}, { take: 200 })
    : rows

  const visible = (all ?? [])
    .filter((f: any) => !isConfigKey(f.key) && !isBannerKey(f.key))
    .sort((a: any, b: any) => {
      if (a.key === DEFAULT_FLAG_KEY) return -1
      if (b.key === DEFAULT_FLAG_KEY) return 1
      if (a.enabled !== b.enabled) return a.enabled ? -1 : 1
      return String(a.key).localeCompare(String(b.key))
    })

  res.json({ flags: visible.map(shape) })
}

/**
 * POST /admin/site-flags
 * Body: { key, enabled, payload }. Creates or updates a flag.
 * Rules:
 *  - at most ONE campaign flag may be enabled — enabling one while another
 *    is live is rejected with the conflicting key so the admin turns it off
 *    first (the buyer-facing banner has a single slot)
 *  - the `default` fallback has no switch; it cannot be enabled or disabled
 *  - config rows are read-only here
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const { key, enabled, payload } = (req.body ?? {}) as {
    key?: string
    enabled?: boolean
    payload?: Record<string, unknown> | null
  }

  if (!key || typeof enabled !== "boolean") {
    res.status(400).json({ message: "key and enabled are required" })
    return
  }
  if (!KEY_PATTERN.test(key)) {
    res.status(400).json({
      message: "Key must be lowercase letters, digits and underscores",
    })
    return
  }
  if (isConfigKey(key)) {
    res.status(400).json({ message: "This key is managed by Platform settings" })
    return
  }
  if (key === DEFAULT_FLAG_KEY && enabled) {
    res.status(400).json({
      message: "The default banner has no switch — it shows when nothing else is on",
    })
    return
  }

  const flags: any = req.scope.resolve(SITE_FLAGS_MODULE)

  if (enabled) {
    const rows = await flags.listSiteFlags({}, { take: 200 })
    const conflict = (rows ?? []).find(
      (f: any) =>
        f.enabled &&
        f.key !== key &&
        f.key !== DEFAULT_FLAG_KEY &&
        !isConfigKey(f.key) &&
        !isBannerKey(f.key),
    )
    if (conflict) {
      res.status(409).json({
        message: `Turn off "${conflict.key}" first — only one banner can be live at a time`,
        conflict: conflict.key,
      })
      return
    }
  }

  const flag = await flags.upsertFlag({ key, enabled, payload })
  res.json({ flag: shape(flag) })
}

/**
 * DELETE /admin/site-flags
 * Body: { key }. Custom (ad-slot) flags can be deleted; prebuilt calendar
 * flags cannot — their product-pool semantics are wired by key.
 */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { key } = (req.body ?? {}) as { key?: string }
  if (!key) {
    res.status(400).json({ message: "key is required" })
    return
  }
  if (isPrebuiltKey(key)) {
    res.status(400).json({ message: "Built-in flags cannot be deleted" })
    return
  }
  if (isConfigKey(key)) {
    res.status(400).json({ message: "This key is managed by Platform settings" })
    return
  }

  const flags: any = req.scope.resolve(SITE_FLAGS_MODULE)
  const rows = await flags.listSiteFlags({ key }, { take: 1 })
  const row = rows?.[0]
  if (!row) {
    res.status(404).json({ message: "Flag not found" })
    return
  }
  await flags.deleteSiteFlags(row.id)
  res.json({ ok: true })
}
