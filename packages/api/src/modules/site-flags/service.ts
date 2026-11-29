import { MedusaService } from "@medusajs/framework/utils"
import SiteFlag from "./models/flag"

export const SITE_FLAGS_MODULE = "siteFlags"

class SiteFlagsService extends MedusaService({
  SiteFlag,
}) {
  async upsertFlag(input: {
    key: string
    enabled: boolean
    payload?: Record<string, unknown> | null
  }) {
    const existing = await this.listSiteFlags({ key: input.key }, { take: 1 })
    const row = existing?.[0]
    if (row) {
      const updated = await this.updateSiteFlags({
        id: row.id,
        enabled: input.enabled,
        payload: input.payload ?? row.payload ?? null,
      })
      return Array.isArray(updated) ? updated[0] : updated
    }
    const created = await this.createSiteFlags({
      key: input.key,
      enabled: input.enabled,
      payload: input.payload ?? null,
    })
    return Array.isArray(created) ? created[0] : created
  }
}

export default SiteFlagsService
