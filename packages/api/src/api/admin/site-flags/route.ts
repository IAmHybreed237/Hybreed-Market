import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SITE_FLAGS_MODULE } from "../../../modules/site-flags/service"

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const flags: any = req.scope.resolve(SITE_FLAGS_MODULE)
  const rows = await flags.listSiteFlags({}, { take: 100 })
  res.json({ flags: rows ?? [] })
}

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

  const flags: any = req.scope.resolve(SITE_FLAGS_MODULE)
  const flag = await flags.upsertFlag({ key, enabled, payload })
  res.json({ flag })
}
