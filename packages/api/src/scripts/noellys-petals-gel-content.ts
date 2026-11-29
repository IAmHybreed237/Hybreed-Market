export const GEL_TITLE =
  "Petals Super Hold Styling Gel – 700g (Big Salon Size)"

export const GEL_SUBTITLE =
  "Firm all-day hold · No flaking · Natural shine · 700g value tub"

export const GEL_DESCRIPTION = `Achieve sleek, polished, long-lasting hairstyles with Petals Super Hold Styling Gel. Specially formulated for firm control without flaking or white residue, this big 700g salon-size jar delivers professional hold and natural shine for everyday styling.

Key benefits:
- Super strong hold: locks your hairstyle in place all day without stiffness or crunch.
- Zero flaking: smooth, non-sticky formula dries clean — no white flakes, no heavy buildup.
- Rich natural shine: adds a healthy, glossy finish while taming flyaways and frizz.
- All-purpose styling: ideal for laying baby hairs and edges, sleek ponytails, buns, braids, twists, and defining curls.
- Big value size: generous 700g salon-size tub built to last.

Product details:
- Brand: Petals
- Variant: Super Hold – Black
- Net weight: 700g
- Suitable for: all hair types — natural hair, relaxed hair, weaves, and wigs

How to use: apply a small amount to dry or damp hair, smooth evenly with your fingers, a comb, or an edge brush, and style as desired.`

export const GEL_METADATA = {
  brand: "Petals",
  gender: "Unisex",
  condition: "New",
  product_type: "Hair Styling",
  breadcrumb: ["Beauty & Hair", "Hair Styling"],
  variant: "Super Hold – Black",
  net_weight: "700g",
  hold_strength: "Super hold",
  suitable_for: "All hair types — natural, relaxed, weaves, wigs",
  package_includes: "1 × 700g styling gel jar",
  country_of_origin: "Imported",
}

export const GEL_TAGS = [
  "styling gel",
  "hair gel",
  "super hold",
  "petals",
  "edge control",
  "hair styling",
]

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const GEL_IMAGES = [1, 2].map(
  (i) => `${STATIC}/images/noellys-petals-gel/gel-${i}.jpg`
)
