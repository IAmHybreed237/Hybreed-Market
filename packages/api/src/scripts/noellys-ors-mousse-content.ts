export const MOUSSE_TITLE =
  "ORS Olive Oil Hold & Shine Wrap/Set Mousse – Coconut Oil (207ml)"

export const MOUSSE_SUBTITLE =
  "Soft-touch hold · Zero crunch or flakes · For curls, wraps & wig lay"

export const MOUSSE_DESCRIPTION = `Get soft, frizz-free curls, sleek wraps, and a flawless wig lay with ORS Olive Oil Hold & Shine Wrap/Set Mousse — the styling foam Cameroon's hair community loves for natural hair, weaves, and wigs. Enriched with nourishing Olive Oil, restorative Coconut Oil, and Panthenol, this lightweight, fast-drying mousse adds natural body and radiant shine while holding your style firmly in place — no stiffness, no stickiness, no white flakes.

Key benefits:
- Soft-touch hold, zero crunch: locks curls, waves, wraps, and roller sets in place while leaving hair soft, bouncy, and touchable.
- Deep moisture & restorative shine: Vitamin E-rich Olive Oil and Coconut Oil hydrate dry strands, smooth cuticles, and boost healthy shine.
- Fast-drying & flake-free: lightweight foam dries quickly with no sticky residue or white buildup — even in humid weather.
- Tames frizz & flyaways: smooths frizzy ends, lays baby hairs, and flattens wig hairlines cleanly.
- Multi-purpose styling essential: perfect for defining curly/coily textures, twist-outs, braid-outs, roller sets, pixie cuts, and refreshing wet-and-wavy human hair wigs.

Specifications:
- Brand: ORS (Original Root Stimulator)
- Product line: Olive Oil Hold & Shine Wrap/Set Mousse (Coconut Oil formula)
- Net volume: 207ml / 7 FL. OZ.
- Hold level: soft-to-medium flexible hold (Level 3)
- Form: lightweight foaming mousse
- Suitable for: natural hair, relaxed hair, weaves, and human/synthetic wigs

How to use:
- For curls, twist-outs & wigs: pump a generous amount into your palm and apply evenly through damp or dry hair from roots to ends. Scrunch, finger-coil, or comb through to define curls, then air-dry or diffuse.
- For wraps, roller sets & wig hairlines: apply evenly to damp hair or along the wig hairline, mold or wrap smoothly into place, tie down with a satin scarf or melt band, and let dry completely before styling.`

export const MOUSSE_METADATA = {
  brand: "ORS",
  gender: "Women",
  condition: "New",
  product_type: "Hair Styling",
  breadcrumb: ["Beauty & Hair", "Women", "Hair Styling"],
  product_line: "Olive Oil Hold & Shine Wrap/Set Mousse",
  net_volume: "207ml",
  hold_level: "Soft-to-medium (Level 3)",
  suitable_for: "Natural, relaxed, weaves & wigs",
  country_of_origin: "Imported",
}

export const MOUSSE_TAGS = [
  "wrap mousse",
  "styling mousse",
  "ors olive oil",
  "hair mousse",
  "wig mousse",
  "curl mousse",
  "hair styling",
]

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const MOUSSE_IMAGES = [1, 2, 3, 4].map(
  (i) => `${STATIC}/images/noellys-ors-mousse/mousse-${i}.jpg`
)
