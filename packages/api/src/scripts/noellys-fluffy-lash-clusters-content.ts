export const LASH_CLUSTERS_TITLE =
  "Fluffy Lash Clusters – Soft & Lightweight DIY Eyelash Extensions"

export const LASH_CLUSTERS_SUBTITLE =
  "Wispy volume · Reusable · Beginner friendly · 10-row tray"

export const LASH_CLUSTERS_DESCRIPTION = `Achieve a salon-quality lash look from the comfort of home with Fluffy Lash Clusters. Designed for effortless application and maximum comfort, these ultra-soft, wispy clusters let you customize your volume and length for any occasion — from an everyday natural lift to full, glamorous volume.

Key features:
- Ultra-soft & lightweight: crafted from premium synthetic plant-based fibers that feel weightless on your eyes for all-day and overnight comfort.
- Customizable lash mapping: mix and match cluster lengths across your lash line to create cat-eye, doll-eye, or wispy hybrid styles in minutes.
- Thin, seamless band: flexible, knot-free bases blend invisibly with your natural lashes without poking or irritation.
- Reusable & durable: holds its curl beautifully and can be cleaned and reused multiple times with proper care.
- Beginner friendly: easy to pick up with lash tweezers and apply underneath your natural lashes using your favorite lash bond and seal.

Specifications:
- Style: Fluffy / Wispy Volume
- Material: Soft synthetic plant fiber (cruelty-free)
- Color: Natural matte black
- Package includes: 1 tray of Fluffy Lash Clusters (10 rows)

How to apply:
1. Curl your natural lashes and apply a thin coat of lash bond at the base.
2. Gently pick up a cluster from the tray using tweezers.
3. Place the cluster underneath your natural lashes, about 1–2mm away from the waterline.
4. Repeat from outer to inner corner, then lock in place with a lash seal.`

export const LASH_CLUSTERS_METADATA = {
  brand: "Noellys' Hair",
  gender: "Women",
  condition: "New",
  product_type: "False Eyelashes",
  breadcrumb: ["Beauty & Hair", "Women", "False Eyelashes"],
  style: "Fluffy / Wispy Volume",
  material: "Soft synthetic plant fiber (cruelty-free)",
  color: "Natural Matte Black",
  skill_level: "Beginner friendly",
  package_includes: "1 tray of Fluffy Lash Clusters (10 rows)",
  country_of_origin: "Imported",
}

export const LASH_CLUSTERS_TAGS = [
  "lash clusters",
  "eyelash extensions",
  "diy lashes",
  "false eyelashes",
  "fluffy lashes",
  "beauty",
]

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const LASH_CLUSTERS_IMAGES = [1, 2, 3, 4, 5, 6].map(
  (i) => `${STATIC}/images/noellys-fluffy-lash-clusters/lash-${i}.jpg`
)
