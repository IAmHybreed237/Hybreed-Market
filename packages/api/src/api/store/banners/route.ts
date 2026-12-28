// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SITE_FLAGS_MODULE } from "../../../modules/site-flags/service"
import { isBannerKey, BANNER_SLOTS } from "../../../lib/banner-slots"

const today = () => {
  const d = new Date()
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/**
 * GET /store/banners
 * Live advertisement banners, grouped by slot. Only enabled rows inside
 * their optional schedule window are returned, ordered for display. The app
 * falls back to its bundled artwork when a slot comes back empty.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const flags: any = req.scope.resolve(SITE_FLAGS_MODULE)
  const rows = await flags.listSiteFlags({}, { take: 500 })
  const now = today()

  const live = (rows ?? [])
    .filter((f: any) => isBannerKey(f.key) && f.enabled)
    .map((f: any) => ({
      key: f.key,
      ...(f.payload && typeof f.payload === "object" ? f.payload : {}),
    }))
    .filter((b: any) => {
      if (!b.image) return false
      if (b.starts_at && String(b.starts_at) > now) return false
      if (b.ends_at && String(b.ends_at) < now) return false
      return true
    })
    .sort((a: any, b: any) => {
      const oa = typeof a.order === "number" ? a.order : 999
      const ob = typeof b.order === "number" ? b.order : 999
      if (oa !== ob) return oa - ob
      return String(a.key).localeCompare(String(b.key))
    })

  const grouped: Record<string, any[]> = {}
  for (const slot of BANNER_SLOTS) grouped[slot] = []
  for (const b of live) {
    if (grouped[b.slot]) grouped[b.slot].push(b)
  }

  res.json({ banners: grouped })
}
