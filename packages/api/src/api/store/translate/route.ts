// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { translateText } from "../../../lib/review-extras"

/**
 * GET /store/translate?q=...&tl=en — lightweight translation for ad-hoc
 * strings (question bodies, seller answers). Reuses the review translation
 * chain: DeepL when configured, else Google gtx, else MyMemory.
 * Source language auto-detects; target defaults to English.
 */
const MAX_LEN = 2000

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const q = String(req.query.q ?? "").slice(0, MAX_LEN)
  const tl = String(req.query.tl ?? "").toLowerCase() === "fr" ? "fr" : "en"
  if (!q.trim()) {
    res.status(400).json({ message: "q is required" })
    return
  }
  const out = await translateText(q, tl)
  res.json({
    translated: out?.text ?? q,
    source: out?.detected?.slice(0, 2) ?? null,
  })
}
