// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SITE_FLAGS_MODULE } from "../../../modules/site-flags/service"
import { loadPlatformConfig } from "../../../lib/platform-config"

const SECTIONS = ["points", "loyalty", "price_guard"] as const

/**
 * GET  /admin/platform-settings - current config merged over defaults.
 * POST /admin/platform-settings - { section, values } — replaces that
 * section's payload in the site-flag store. Unknown keys are ignored.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const config = await loadPlatformConfig(req.scope)
  res.json({ config })
}

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as {
    section?: string
    values?: Record<string, unknown>
  }
  if (!SECTIONS.includes(body.section as (typeof SECTIONS)[number])) {
    res
      .status(400)
      .json({ message: `section must be one of: ${SECTIONS.join(", ")}` })
    return
  }
  if (!body.values || typeof body.values !== "object") {
    res.status(400).json({ message: "values object is required" })
    return
  }

  const flags: any = req.scope.resolve(SITE_FLAGS_MODULE)
  await flags.upsertFlag({
    key: body.section,
    enabled: true,
    payload: body.values,
  })

  const config = await loadPlatformConfig(req.scope)
  res.json({ config })
}
