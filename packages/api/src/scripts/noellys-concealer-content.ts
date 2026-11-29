export const CONCEALER_TITLE =
  "Romantic May RRO.conceal HD High-Definition Concealer – 8g"

export const CONCEALER_SUBTITLE =
  "Full coverage · Crease-free · Built-in brush · 6 shades"

export const CONCEALER_DESCRIPTION = `Achieve a smooth, airbrushed, crease-free complexion with Romantic May RRO.conceal HD High-Definition Concealer. This lightweight, creamy formula delivers buildable full coverage that effortlessly hides dark circles, blemishes, dark spots, and uneven skin tone — without ever looking cakey.

Choose your shade — made for every complexion:
- Shade 01 – Fair Ivory: bright under-eye highlighting on fair skin.
- Shade 02 – Light Beige: light skin tones and soft brightening under the eyes and brow bone.
- Shade 03 – Natural Sand: light-to-medium complexions and spot concealing.
- Shade 04 – Warm Honey: medium to golden-tan skin tones for seamless everyday coverage — a local favorite.
- Shade 05 – Rich Caramel: warm brown and tan complexions, or soft natural contouring — perfect for most Cameroonian skin tones.
- Shade 06 – Deep Espresso / Bronze: deep skin tones, or sculpting and contouring on medium complexions.

Pro tip: pick one shade lighter than your skin tone to brighten under your eyes, your exact shade to cover blemishes, and one to two shades deeper to contour!

Key benefits:
- Full, crease-free coverage: smooths over fine lines and covers dark circles, acne marks, and discoloration effortlessly.
- Built-in brush applicator: soft precision brush tip for mess-free, targeted application straight from the tube.
- Lightweight & blendable: creamy liquid formula blends seamlessly with a makeup sponge, brush, or fingertips.
- Natural HD matte finish: sets comfortably on the skin for long-lasting wear throughout the day — even in the heat.
- Multi-purpose essential: highlight, conceal, color-correct, carve clean eyebrows, or contour.

Specifications:
- Brand: Romantic May
- Product line: RRO.conceal HD (NO:YR-1062)
- Net weight: 8g
- Finish: natural soft-matte
- Suitable for: all skin types

How to use:
1. Gently squeeze the tube until a small amount of concealer appears on the brush tip.
2. Dab directly under the eyes, over blemishes, or along the brow bone and bridge of the nose.
3. Blend outward with a damp beauty sponge, concealer brush, or your ring finger, then set lightly with powder.`

export const CONCEALER_SHADES = [
  "Shade 01 – Fair Ivory",
  "Shade 02 – Light Beige",
  "Shade 03 – Natural Sand",
  "Shade 04 – Warm Honey",
  "Shade 05 – Rich Caramel",
  "Shade 06 – Deep Espresso",
]

export const CONCEALER_METADATA = {
  brand: "Romantic May",
  gender: "Women",
  condition: "New",
  product_type: "Makeup",
  breadcrumb: ["Beauty & Hair", "Women", "Makeup"],
  product_line: "RRO.conceal HD (NO:YR-1062)",
  net_weight: "8g",
  finish: "Natural soft-matte",
  coverage: "Full, buildable",
  suitable_for: "All skin types",
  shades_available: "6 shades",
  country_of_origin: "Imported",
}

export const CONCEALER_TAGS = [
  "concealer",
  "makeup",
  "hd concealer",
  "romantic may",
  "dark circles",
  "beauty",
]

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const CONCEALER_IMAGES = [3, 2, 1].map(
  (i) => `${STATIC}/images/noellys-concealer/concealer-${i}.jpg`
)
