export const UKEBAY_TITLE =
  "Ukebay Lace Melting Spray – Extreme Hold & Edge Protect (120ml)"

export const UKEBAY_SUBTITLE =
  "Invisible lace melt · Extreme hold · Edge-protect formula · Glueless"

export const UKEBAY_DESCRIPTION = `Get a seamless, natural scalp-like hairline with Ukebay Lace Melting Spray. Specially formulated to blend lace frontals and closures invisibly into your skin, this fast-drying glueless spray delivers an extreme, all-day hold while protecting your delicate natural edges from breakage and harsh glue buildup.

Key benefits:
- Invisible lace melt: dissolves the appearance of lace grids into your skin for a smooth, natural-looking hairline.
- Extreme all-day hold: keeps lace wigs, frontals, and closures firmly secured against sweat and humidity without lifting.
- Protects natural edges: gentle, skin-friendly formula holds securely without pulling out baby hairs or damaging your hairline.
- Fast-drying & residue-free: dries quickly and completely clear — no sticky mess, white cast, or flaking.
- Easy glueless application & removal: perfect for daily wear and quick touch-ups; washes off easily with water — no harsh adhesive removers needed.

Specifications:
- Brand: Ukebay
- Product type: Glueless lace melting & holding spray
- Hold strength: Extreme hold (edge-protect formula)
- Net volume: 120ml / 4.2 fl. oz.
- Suitable for: HD lace, transparent lace, Swiss lace frontals, closures, and baby hairs

How to use:
1. Cleanse your hairline with alcohol or a gentle cleanser so it is free of oils and makeup.
2. Spray a light, even layer along your hairline and let it sit for a few seconds until tacky.
3. Carefully lay your lace down and press it into place using a rat-tail comb or your fingertips.
4. Tie down with an elastic melt band for 5–10 minutes for a flawless, long-lasting melt.`

export const UKEBAY_METADATA = {
  brand: "Ukebay",
  gender: "Women",
  condition: "New",
  product_type: "Hair Styling",
  breadcrumb: ["Beauty & Hair", "Women", "Hair Styling"],
  hold_level: "Extreme hold (edge protect)",
  net_volume: "120ml / 4.2 fl. oz.",
  suitable_for:
    "HD lace, transparent lace, Swiss lace frontals, closures, baby hairs",
  package_includes: "1 × 120ml spray bottle",
  country_of_origin: "Imported",
}

export const UKEBAY_TAGS = [
  "lace melting spray",
  "wig spray",
  "lace melt",
  "edge protect",
  "ukebay",
  "glueless wig",
]

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const UKEBAY_IMAGES = [1, 2, 3, 4].map(
  (i) => `${STATIC}/images/noellys-ukebay-spray/spray-${i}.jpg`
)
