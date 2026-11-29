import { LocalFileService } from "@medusajs/file-local"
import { Modules, ModuleProvider } from "@medusajs/framework/utils"
import fs from "fs/promises"
import path from "path"
import {
  isOptimizableImage,
  optimizeImage,
  variantFileKey,
} from "../../lib/image-optimize"

/**
 * Optimizing wrapper around the local file provider.
 *
 * Same storage layout and URL scheme as file-local, but image uploads are:
 *   - auto-rotated per EXIF, then metadata-stripped (phone GPS privacy)
 *   - capped at FULL_EDGE px on the longest edge
 *   - re-encoded as WebP
 *   - written with `-card` and `-thumb` sibling derivatives
 *
 * Non-image files and formats sharp can't handle pass through untouched, so
 * every existing upload path (admin /admin/uploads, vendor portal, wallet
 * receipts, module uploads) keeps working with zero route changes.
 *
 * PRODUCTION: swap the storage backend by mirroring this wrapper around the
 * S3/R2 provider — keep the same filename convention and clients keep working.
 * See PRODUCTION.md at the repo root.
 */
class OptimizedLocalFileService extends (LocalFileService as any) {
  static identifier = "localfs"

  async upload(file: any) {
    if (!file?.filename) return super.upload(file)
    if (!isOptimizableImage(file.mimeType)) return super.upload(file)

    // Reproduce file-local's content decoding (base64 or binary string).
    const raw = String(file.content ?? "")
    const b64 = Buffer.from(raw, "base64")
    const content =
      b64.toString("base64") === raw ? b64 : Buffer.from(raw, "binary")

    const optimized = await optimizeImage(content)
    if (!optimized) return super.upload(file)

    const parsed = path.parse(file.filename)
    const baseDir =
      file.access === "public" ? this.uploadDir_ : this.privateUploadDir_
    await this.ensureDirExists(baseDir, parsed.dir)

    const baseName = parsed.name.replace(/\.[^.]+$/, "")
    const fileKey = path.join(
      parsed.dir,
      `${file.access === "public" ? "" : "private-"}${Date.now()}-${baseName}.webp`,
    )

    const writes: Promise<unknown>[] = [
      fs.writeFile(this.getUploadFilePath(baseDir, fileKey), optimized.full),
      fs.writeFile(
        this.getUploadFilePath(baseDir, variantFileKey(fileKey, "card")),
        optimized.card,
      ),
      fs.writeFile(
        this.getUploadFilePath(baseDir, variantFileKey(fileKey, "thumb")),
        optimized.thumb,
      ),
    ]
    await Promise.all(writes)

    return { key: fileKey, url: this.getUploadFileUrl(fileKey) }
  }

  async delete(files: any) {
    const list = Array.isArray(files) ? files : [files]
    for (const f of list) {
      if (!f?.fileKey?.endsWith(".webp")) continue
      for (const variant of ["card", "thumb"] as const) {
        const baseDir = f.fileKey.startsWith("private-")
          ? this.privateUploadDir_
          : this.uploadDir_
        try {
          await fs.unlink(
            this.getUploadFilePath(baseDir, variantFileKey(f.fileKey, variant)),
          )
        } catch {}
      }
    }
    return super.delete(files)
  }
}

export default ModuleProvider(Modules.FILE, {
  services: [OptimizedLocalFileService],
})
