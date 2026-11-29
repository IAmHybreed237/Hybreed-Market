import { ExecArgs } from "@medusajs/framework/types"
import fs from "fs/promises"
import path from "path"
import { optimizeImage } from "../lib/image-optimize"

/**
 * Backfill: generate WebP variants for every image already under static/.
 *
 * For each `name.png|jpg|jpeg` found it writes:
 *   name.webp        full variant (<=1600px)
 *   name-card.webp   card variant (<=800px)
 *   name-thumb.webp  thumb variant (<=320px)
 *
 * Originals are left in place — existing DB URLs keep resolving while clients
 * migrate to variant URLs. Run: `medusa exec src/scripts/optimize-images.ts`.
 */
const STATIC_DIR = path.join(process.cwd(), "static")
const EXT = new Set([".png", ".jpg", ".jpeg"])
const SKIP = /-(card|thumb)\.webp$|\.webp$/i

async function* walk(dir: string): AsyncGenerator<string> {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name)
    if (entry.isDirectory()) yield* walk(p)
    else yield p
  }
}

export default async function optimizeImages({ container }: ExecArgs) {
  const logger = container.resolve("logger")
  let done = 0
  let skipped = 0
  let failed = 0
  let savedBytes = 0

  for await (const file of walk(STATIC_DIR)) {
    const ext = path.extname(file).toLowerCase()
    if (!EXT.has(ext) || SKIP.test(file)) continue

    const rel = path.relative(STATIC_DIR, file)
    try {
      const buf = await fs.readFile(file)
      const out = await optimizeImage(buf)
      if (!out) {
        skipped++
        logger.warn(`skipped (unreadable): ${rel}`)
        continue
      }
      const base = file.replace(/\.(png|jpe?g)$/i, "")
      await Promise.all([
        fs.writeFile(`${base}.webp`, out.full),
        fs.writeFile(`${base}-card.webp`, out.card),
        fs.writeFile(`${base}-thumb.webp`, out.thumb),
      ])
      savedBytes += buf.length - out.full.length
      done++
    } catch (e: any) {
      failed++
      logger.error(`failed: ${rel} — ${e?.message ?? e}`)
    }
  }

  logger.info(
    `optimize-images done: ${done} processed, ${skipped} skipped, ${failed} failed, ~${(savedBytes / 1024 / 1024).toFixed(1)}MB saved on full variants`,
  )
}
