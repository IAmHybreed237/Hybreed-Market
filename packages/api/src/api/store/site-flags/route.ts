import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SITE_FLAGS_MODULE } from "../../../modules/site-flags/service"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const flags: any = req.scope.resolve(SITE_FLAGS_MODULE)
  const rows = await flags.listSiteFlags({}, { take: 100 })
  res.json({
    flags: (rows ?? []).map((f: any) => ({
      key: f.key,
      enabled: f.enabled,
      ...(f.payload && typeof f.payload === "object" ? f.payload : {}),
    })),
  })
}
