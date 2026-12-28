// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import sharp from "sharp"

const MAX_BYTES = 8 * 1024 * 1024 // 8MB decoded
const MIN_WIDTH = 400

/**
 * POST /admin/catalog-products/upload
 * Body: { filename, content_type, data } — base64 (data-url ok).
 * Product images have no fixed aspect — the app renders them with
 * contentFit — so validation is only "is a real image, big enough".
 * Stored via the file module; the optimizing provider emits .webp +
 * card/thumb siblings automatically. Returns the hostless static path.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const contentType = String(req.body?.content_type ?? "")
  if (!contentType.startsWith("image/")) {
    res.status(400).json({ message: "Must be an image" })
    return
  }

  let b64 = String(req.body?.data ?? "")
  b64 = b64.replace(/^data:[^;]+;base64,/, "")
  if (!b64) {
    res.status(400).json({ message: "Missing image data" })
    return
  }

  let buffer: Buffer
  try {
    buffer = Buffer.from(b64, "base64")
  } catch {
    res.status(400).json({ message: "Invalid image data" })
    return
  }
  if (!buffer.length || buffer.length > MAX_BYTES) {
    res.status(400).json({ message: "Image too large (max 8MB)" })
    return
  }

  try {
    const meta = await sharp(buffer, { failOn: "none" }).metadata()
    if (!meta.width || !meta.height) {
      res.status(400).json({ message: "Could not read image dimensions" })
      return
    }
    if (meta.width < MIN_WIDTH) {
      res.status(400).json({
        message: `Image too small — at least ${MIN_WIDTH}px wide (yours: ${meta.width}px)`,
      })
      return
    }
  } catch {
    res.status(400).json({ message: "Could not read image dimensions" })
    return
  }

  const base =
    String(req.body?.filename ?? "product.png")
      .replace(/\.[^.]+$/, "")
      .replace(/[^\w\-]/g, "_")
      .slice(0, 60) || "product"
  const filename = `images/products/${base}.png`

  try {
    const fileModule = req.scope.resolve(Modules.FILE)
    const [file] = await fileModule.createFiles([
      {
        filename,
        mimeType: contentType,
        content: b64,
        access: "public",
      } as never,
    ])
    const url = (file as { url?: string })?.url ?? ""
    const m = /\/static(\/.*)$/.exec(url)
    res.json({ url: m ? m[1] : url })
  } catch (err) {
    res.status(500).json({
      message: `Upload failed: ${(err as Error)?.message ?? "unknown error"}`,
    })
  }
}
