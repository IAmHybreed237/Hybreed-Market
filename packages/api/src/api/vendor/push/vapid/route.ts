import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"

/**
 * GET /vendor/push/vapid - the public VAPID key the vendor panel needs to
 * subscribe to web push. Empty string when push is not configured.
 */
export async function GET(_req: MedusaRequest, res: MedusaResponse) {
  res.json({ public_key: process.env.VAPID_PUBLIC_KEY ?? "" })
}
