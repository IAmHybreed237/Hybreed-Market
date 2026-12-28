import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SITE_FLAGS_MODULE } from "../../../modules/site-flags/service"
import { isConfigKey } from "../../../lib/site-flag-keys"
import { isBannerKey } from "../../../lib/banner-slots"

/**
 * GET /store/site-flags
 * Public promotional flags. Platform-config rows never leave the server.
 * The app picks the single enabled campaign flag, falling back to the
 * `default` row's artwork when nothing is live.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const flags: any = req.scope.resolve(SITE_FLAGS_MODULE)
  const rows = await flags.listSiteFlags({}, { take: 200 })
  res.json({
    flags: (rows ?? [])
      .filter((f: any) => !isConfigKey(f.key) && !isBannerKey(f.key))
      .map((f: any) => ({
        key: f.key,
        enabled: f.enabled,
        ...(f.payload && typeof f.payload === "object" ? f.payload : {}),
      })),
  })
}
