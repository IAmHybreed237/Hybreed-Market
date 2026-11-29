export const SPRAY_TITLE =
  "Glamour Beauty RL Extra Mega Hold Lace Wig Spray – 150ml"

export const SPRAY_SUBTITLE =
  "Extra mega hold · Fast drying · No residue · For lace, frontals & closures"

export const SPRAY_DESCRIPTION = `Achieve a seamless, long-lasting lace melt with Glamour Beauty RL Extra Mega Hold Spray. Specially formulated for lace wigs, frontals, and closures, this fast-drying holding spray secures your hairline firmly in place all day — no messy liquid glues, no flaking, no white buildup.

Key benefits:
- Extra mega hold: delivers an ultra-strong, reliable grip that keeps lace frontals and closures laid flat from morning to night.
- Fast-drying formula: sets quickly upon application, saving time during wig installation and daily touch-ups.
- Zero residue & flake-free: dries completely clear and non-sticky for a natural, scalp-like finish with no white cast.
- Gentle & easy removal: holds securely against humidity yet washes out cleanly with water or standard wig remover — no damage to delicate lace or natural edges.
- Multi-purpose styling: ideal for melting lace hairlines, laying baby hairs and edges, and locking sleek styles in place.

Specifications:
- Brand: Glamour Beauty (RL Series)
- Product type: Lace wig melting & holding spray
- Hold level: Extra mega hold
- Net volume: 150ml / 5.3 fl. oz.
- Suitable for: all lace wigs, HD lace, transparent lace, frontals, and closures

How to use:
1. Ensure your hairline is clean, dry, and free of oils.
2. Spray evenly along the hairline from a short distance and wait a few seconds until slightly tacky.
3. Press the lace gently into place with a comb or fingertips, then tie down with an elastic melt band for 5–10 minutes for a flawless finish.`

export const SPRAY_METADATA = {
  brand: "Glamour Beauty",
  gender: "Women",
  condition: "New",
  product_type: "Hair Styling",
  breadcrumb: ["Beauty & Hair", "Women", "Hair Styling"],
  series: "RL Series",
  hold_level: "Extra mega hold",
  net_volume: "150ml / 5.3 fl. oz.",
  suitable_for: "All lace wigs, HD lace, transparent lace, frontals, closures",
  package_includes: "1 × 150ml spray bottle",
  country_of_origin: "Imported",
}

export const SPRAY_TAGS = [
  "lace spray",
  "wig spray",
  "lace melt",
  "mega hold",
  "glamour beauty",
  "hair styling",
]

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const SPRAY_IMAGES = [1, 2, 3].map(
  (i) => `${STATIC}/images/noellys-glamour-spray/spray-${i}.jpg`
)
