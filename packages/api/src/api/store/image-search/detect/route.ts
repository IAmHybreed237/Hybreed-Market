import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { detectComponents } from "../../../../lib/vision"

/**
 * POST /store/image-search/detect
 * Body: { image: "data:image/...;base64,..." }
 * Returns { width, height, components: [{ label, x, y, score, box }] }
 * where x/y and box are percentages of the image dimensions — the app
 * renders dots + a selection window from these.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const image = (req.body as { image?: string })?.image
  if (!image || typeof image !== "string") {
    res.status(400).json({ message: "image is required" })
    return
  }

  try {
    res.json(await detectComponents(image))
  } catch (e: any) {
    res.status(500).json({ message: e?.message || "Detection failed" })
  }
}
