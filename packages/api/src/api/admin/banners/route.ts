// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { randomBytes } from "crypto"
import { SITE_FLAGS_MODULE } from "../../../modules/site-flags/service"
import {
  BANNER_KEY_PREFIX,
  isBannerKey,
  isBannerSlot,
  isBannerLinkType,
} from "../../../lib/banner-slots"

const shape = (f: any) => ({
  id: f.id,
  key: f.key,
  enabled: f.enabled,
  ...(f.payload && typeof f.payload === "object" ? f.payload : {}),
})

const sortBanners = (rows: any[]) =>
  rows.sort((a: any, b: any) => {
    const sa = String(a.slot ?? "")
    const sb = String(b.slot ?? "")
    if (sa !== sb) return sa.localeCompare(sb)
    const oa = typeof a.order === "number" ? a.order : 999
    const ob = typeof b.order === "number" ? b.order : 999
    if (oa !== ob) return oa - ob
    return String(a.key).localeCompare(String(b.key))
  })

/**
 * GET /admin/banners
 * Every banner row (active or not), grouped-sortable by slot/order. The
 * admin sees the full inventory; the store feed filters to live ones.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const flags: any = req.scope.resolve(SITE_FLAGS_MODULE)
  const rows = await flags.listSiteFlags({}, { take: 500 })
  const banners = (rows ?? []).filter((f: any) => isBannerKey(f.key))
  const shaped = banners.map(shape)
  sortBanners(shaped)
  res.json({ banners: shaped })
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/

/**
 * POST /admin/banners
 * Upsert a banner. Body:
 *   key            — present for updates, absent to create
 *   slot           — home_hero | home_mid | profile_promo (required on create)
 *   enabled        — on/off switch
 *   image          — uploaded artwork path (/images/banners/...)
 *   link_type      — none|catalog|category|product|seller|campaign|url
 *   link_value     — handle / id / key / URL depending on link_type
 *   order          — carousel sequence (lower first)
 *   starts_at      — optional YYYY-MM-DD; banner hidden before this date
 *   ends_at        — optional YYYY-MM-DD; banner hidden after this date
 *   text_chip/heading/sub/cta — home_mid editable copy
 *   _delete        — true removes the banner entirely
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as any
  const flags: any = req.scope.resolve(SITE_FLAGS_MODULE)

  if (body.key && !isBannerKey(String(body.key))) {
    res.status(400).json({ message: "Not a banner key" })
    return
  }

  // ---- delete path
  if (body._delete) {
    if (!body.key) {
      res.status(400).json({ message: "key is required" })
      return
    }
    const rows = await flags.listSiteFlags({ key: body.key }, { take: 1 })
    const row = rows?.[0]
    if (!row) {
      res.status(404).json({ message: "Banner not found" })
      return
    }
    await flags.deleteSiteFlags(row.id)
    res.json({ ok: true })
    return
  }

  // ---- validate
  const existing = body.key
    ? (await flags.listSiteFlags({ key: body.key }, { take: 1 }))?.[0]
    : null
  if (body.key && !existing) {
    res.status(404).json({ message: "Banner not found" })
    return
  }

  const prev = (existing?.payload ?? {}) as any
  const slot = body.slot ?? prev.slot
  if (!slot || !isBannerSlot(String(slot))) {
    res.status(400).json({
      message: "slot must be one of home_hero, home_mid, profile_promo",
    })
    return
  }

  const linkType = body.link_type ?? prev.link_type ?? "none"
  if (!isBannerLinkType(String(linkType))) {
    res.status(400).json({
      message:
        "link_type must be one of none, catalog, category, product, seller, campaign, url",
    })
    return
  }

  for (const field of ["starts_at", "ends_at"] as const) {
    const v = body[field] ?? prev[field]
    if (v != null && v !== "" && !DATE_RE.test(String(v))) {
      res.status(400).json({
        message: `${field} must be YYYY-MM-DD (or empty for no limit)`,
      })
      return
    }
  }

  const payload: Record<string, unknown> = {
    slot,
    image: body.image ?? prev.image ?? null,
    link_type: linkType,
    link_value: body.link_value ?? prev.link_value ?? null,
    order:
      typeof body.order === "number"
        ? body.order
        : typeof prev.order === "number"
          ? prev.order
          : 100,
    starts_at: body.starts_at !== undefined ? body.starts_at || null : (prev.starts_at ?? null),
    ends_at: body.ends_at !== undefined ? body.ends_at || null : (prev.ends_at ?? null),
  }
  // home_mid editable copy — only meaningful for that slot, harmless elsewhere
  for (const t of ["text_chip", "text_heading", "text_sub", "text_cta"] as const) {
    const v = body[t] ?? prev[t]
    if (v) payload[t] = v
  }

  const enabled = typeof body.enabled === "boolean" ? body.enabled : (existing?.enabled ?? false)
  const key =
    body.key ??
    `${BANNER_KEY_PREFIX}${slot}:${randomBytes(4).toString("hex")}`

  const row = await flags.upsertFlag({ key, enabled, payload })
  res.json({ banner: shape(row) })
}
