// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import sharp from "sharp"

const MAX_BYTES = 5 * 1024 * 1024 // 5MB decoded
// Banner artwork is a wide strip — the reference design is 600x139 (~4.3:1).
// Rendered with "contain" in fixed boxes, so wrong ratios letterbox badly;
// reject anything outside a generous wide-strip window instead of rescaling
// art we didn't design.
const MIN_RATIO = 3.3
const MAX_RATIO = 5.0
const MIN_WIDTH = 480

/**
 * POST /admin/site-flags/upload
 * Body: { filename, content_type, data } — base64 (data-url ok).
 * Validates the wide-strip aspect ratio, stores via the file module (the
 * optimizing provider emits .webp + card/thumb siblings automatically) and
 * returns the hostless static path for the flag payload.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const contentType = String(req.body?.content_type ?? "")
  if (!contentType.startsWith("image/")) {
    res.status(400).json({ message: "Banner must be an image" })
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
    res.status(400).json({ message: "Image too large (max 5MB)" })
    return
  }

  try {
    const meta = await sharp(buffer, { failOn: "none" }).metadata()
    if (!meta.width || !meta.height) {
      res.status(400).json({ message: "Could not read image dimensions" })
      return
    }
    const ratio = meta.width / meta.height
    if (ratio < MIN_RATIO || ratio > MAX_RATIO) {
      res.status(400).json({
        message: `Banner must be a wide strip (about 4.3:1, e.g. 1200x279). Yours is ${meta.width}x${meta.height} (${ratio.toFixed(1)}:1)`,
      })
      return
    }
    if (meta.width < MIN_WIDTH) {
      res.status(400).json({
        message: `Banner is too small — width should be at least ${MIN_WIDTH}px (yours: ${meta.width}px)`,
      })
      return
    }
  } catch {
    res.status(400).json({ message: "Could not read image dimensions" })
    return
  }

  const base =
    String(req.body?.filename ?? "banner.png")
      .replace(/\.[^.]+$/, "")
      .replace(/[^\w\-]/g, "_")
      .slice(0, 60) || "banner"
  const filename = `images/banners/${base}.png`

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
    // Store hostless path — the app prefixes its own API origin.
    const m = /\/static(\/.*)$/.exec(url)
    res.json({ url: m ? m[1] : url })
  } catch (err) {
    res.status(500).json({
      message: `Upload failed: ${(err as Error)?.message ?? "unknown error"}`,
    })
  }
}
