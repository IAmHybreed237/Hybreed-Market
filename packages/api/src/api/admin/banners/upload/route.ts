// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import sharp from "sharp"
import { SLOT_SPECS, isBannerSlot } from "../../../../lib/banner-slots"

const MAX_BYTES = 5 * 1024 * 1024 // 5MB decoded

/**
 * POST /admin/banners/upload
 * Body: { slot, filename, content_type, data } — base64 (data-url ok).
 * Validates the image against the slot's aspect-ratio window (each slot has
 * its own shape — a hero slide is not a profile strip), stores via the file
 * module (the optimizing provider emits .webp + card/thumb siblings) and
 * returns the hostless static path.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const slot = String(req.body?.slot ?? "")
  if (!isBannerSlot(slot)) {
    res.status(400).json({
      message: "slot must be one of home_hero, home_mid, profile_promo",
    })
    return
  }
  const spec = SLOT_SPECS[slot]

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
    if (ratio < spec.minRatio || ratio > spec.maxRatio) {
      res.status(400).json({
        message: `This slot needs artwork around ${spec.hint}. Yours is ${meta.width}x${meta.height} (${ratio.toFixed(1)}:1)`,
      })
      return
    }
    if (meta.width < spec.minWidth) {
      res.status(400).json({
        message: `Artwork too small — width should be at least ${spec.minWidth}px for this slot (yours: ${meta.width}px)`,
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
  const filename = `images/banners/${slot}-${base}.png`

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
