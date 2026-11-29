import sharp from "sharp"

/**
 * Server-side image optimization.
 *
 * Every image uploaded through the file pipeline is normalized and emitted as
 * WebP derivatives next to the stored file. Cameroon mobile data is expensive —
 * a list thumbnail should be ~20KB, never the multi-MB original.
 *
 * Variant contract (sibling files next to the stored key):
 *   <key>.webp          full render, longest edge <= FULL_EDGE
 *   <key>-card.webp     card grids / PDP gallery, <= CARD_EDGE
 *   <key>-thumb.webp    lists, avatars, chips, <= THUMB_EDGE
 *
 * Clients derive a variant URL by inserting `-card` / `-thumb` before `.webp`.
 * EXIF/GPS metadata is always stripped.
 */

export const THUMB_EDGE = 320
export const CARD_EDGE = 800
export const FULL_EDGE = 1600
export const WEBP_QUALITY = 78

export type ImageVariant = "thumb" | "card" | "full"

export type OptimizedSet = Record<ImageVariant, Buffer>

/** mime types that sharp should process — svg/gif/video stay untouched. */
export function isOptimizableImage(mime: string | undefined): boolean {
  if (!mime) return false
  if (mime === "image/svg+xml" || mime === "image/gif") return false
  return mime.startsWith("image/")
}

/** True when a buffer/mime pair can go through the optimizer. */
export async function optimizeImage(
  buffer: Buffer,
): Promise<OptimizedSet | null> {
  try {
    const base = sharp(buffer, { failOn: "none" }).rotate() // honor EXIF rotation, then strip metadata
    const meta = await base.metadata()
    if (!meta.width || !meta.height) return null

    const pipeline = (edge: number) =>
      base
        .clone()
        .resize({ width: edge, height: edge, fit: "inside", withoutEnlargement: true })
        .webp({ quality: WEBP_QUALITY, effort: 4 })

    const [thumb, card, full] = await Promise.all([
      pipeline(THUMB_EDGE).toBuffer(),
      pipeline(CARD_EDGE).toBuffer(),
      pipeline(FULL_EDGE).toBuffer(),
    ])
    return { thumb, card, full }
  } catch {
    return null // unreadable image — caller falls back to storing raw
  }
}

/**
 * Sibling key for a variant: `dir/name.webp` + "card" -> `dir/name-card.webp`.
 */
export function variantFileKey(fileKey: string, variant: ImageVariant): string {
  if (variant === "full") return fileKey
  return fileKey.replace(/\.webp$/i, `-${variant}.webp`)
}

/**
 * Rewrites a stored asset URL to a variant URL. Works for keys produced by the
 * optimized provider (`*.webp`) and legacy files (`*.png/.jpg` siblings were
 * backfilled to `*.webp` variants on disk).
 * Returns the original URL for non-image/remote or un-mappable URLs.
 */
export function variantUrl(url: string, variant: ImageVariant): string {
  if (variant === "full") {
    return url
      .replace(/-(card|thumb)\.webp(\?.*)?$/i, ".webp$2")
      .replace(/\.(png|jpe?g)$/i, ".webp")
  }
  const m = url.match(/\.(webp|png|jpe?g)(\?.*)?$/i)
  if (!m) return url
  const suffix = m[2] ?? ""
  const base = url.replace(/-(card|thumb)\.webp(\?.*)?$/i, ".webp$2")
  return base.replace(/\.(webp|png|jpe?g)(\?.*)?$/i, `-${variant}.webp${suffix}`)
}
