#!/usr/bin/env node
/**
 * Syncs storefront public images into the API static layer and generates the
 * WebP variant set (full/card/thumb) the mobile app expects.
 *
 * Why this exists: the app resolves relative media URLs through the API's
 * /static layer (packages/api/static), but product artwork is committed in the
 * storefront's public folder — api/static is gitignored runtime state. In a
 * fresh environment (Codespaces, new dev machine) this script reproduces the
 * optimized static layer without booting Medusa.
 *
 * Usage: node scripts/optimize-static-images.js
 * Idempotent: skips variants that already exist.
 */
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
// sharp is a dependency of packages/api — resolve it from there so this
// script runs in bun's isolated node_modules layout from the repo root.
const sharp = require(require.resolve("sharp", {
  paths: [path.join(ROOT, "packages/api")],
}));
const SRC = path.join(ROOT, "apps/storefront/public/images");
const DEST = path.join(ROOT, "packages/api/static/images");

const FULL_EDGE = 1600;
const CARD_EDGE = 800;
const THUMB_EDGE = 320;
const QUALITY = 78;
const EXT = new Set([".png", ".jpg", ".jpeg", ".webp"]);
const SKIP = /-(card|thumb)\.webp$/i;

async function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(p);
    else yield p;
  }
}

(async () => {
  if (!fs.existsSync(SRC)) {
    console.error(`no storefront images at ${SRC}`);
    process.exit(1);
  }
  let copied = 0;
  let optimized = 0;
  let skipped = 0;
  let failed = 0;

  for await (const file of walk(SRC)) {
    const ext = path.extname(file).toLowerCase();
    if (!EXT.has(ext) || SKIP.test(file)) continue;

    const rel = path.relative(SRC, file);
    const target = path.join(DEST, rel);
    fs.mkdirSync(path.dirname(target), { recursive: true });

    // Copy the original so legacy URLs resolve.
    if (!fs.existsSync(target)) {
      fs.copyFileSync(file, target);
      copied++;
    }

    // Generate webp variants next to the static copy.
    try {
      const base = target.replace(/\.(png|jpe?g|webp)$/i, "");
      const wantsWebpOriginal = ext === ".webp";
      const variants = [
        [wantsWebpOriginal ? null : `${base}.webp`, FULL_EDGE],
        [`${base}-card.webp`, CARD_EDGE],
        [`${base}-thumb.webp`, THUMB_EDGE],
      ];
      const missing = variants.filter(([out]) => out && !fs.existsSync(out));
      if (missing.length === 0) {
        skipped++;
        continue;
      }
      const img = sharp(target, { failOn: "none" }).rotate();
      for (const [out, edge] of missing) {
        await img
          .clone()
          .resize({ width: edge, height: edge, fit: "inside", withoutEnlargement: true })
          .webp({ quality: QUALITY, effort: 4 })
          .toFile(out);
      }
      optimized++;
    } catch (e) {
      failed++;
      console.error(`failed: ${rel} — ${e.message}`);
    }
  }

  console.log(
    `static images synced: ${copied} copied, ${optimized} optimized, ${skipped} already done, ${failed} failed`,
  );
})();
