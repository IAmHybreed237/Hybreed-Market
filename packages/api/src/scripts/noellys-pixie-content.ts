export const PIXIE_TITLE =
  "Premium #613 Light Blonde Short Pixie Cut Bob Frontal Wig"

export const PIXIE_SUBTITLE =
  "#613 Honey Blonde · 13x4 lace frontal · Short bob cut"

export const PIXIE_DESCRIPTION = `Blonde baddie era activated! This 613 White Pixie Cut 13x4 Frontal Wig na short, classy and full of style — an instant attention grabber wey no be standard look.

Why you go love this unit:
- True 13x4 frontal design: ear-to-ear transparent lace give you total parting freedom. Pluck, part and melt your hairline until e look 100% natural.
- Vibrant #613 shade: na the famous "White Hair" blonde — platinum/honey blonde wey shine well on all skin tones. E also be perfect blank canvas if you wan dye am your own color — pink, blue, red, anything.
- Effortless styling: no need spend hours with flat iron. The short pixie cut don pre-styled — sleek, bouncy, neat straight out of the box with swept-back bangs and curved flip ends.
- Unmatched price value: full 13x4 lace frontal in premium light shade for just 9,000 frs — the best budget glam deal you go find this season.

Specifications:
- Product name: Premium #613 Light Blonde Short Pixie Cut Bob Frontal Wig
- Alternative name: White Pixie Cut Frontal Wig
- Hair texture: straight pixie bob with stylized curved ends
- Color code: #613 (platinum / honey blonde)
- Length: short (approx. 8–10 inches standard bob cut)
- Lace size: 13x4 frontal cap (ear-to-ear coverage)
- Lace quality: light transparent lace for seamless melt
- Price: 9,000 CFA francs`

export const PIXIE_METADATA = {
  brand: "Noellys' Hair",
  gender: "Women",
  condition: "New",
  product_type: "Lace Front Wigs",
  breadcrumb: ["Beauty & Hair", "Women", "Wigs & Extensions"],
  color: "#613 Honey Blonde / Platinum",
  length: "Short (8–10 inches)",
  lace_type: "13x4 transparent lace frontal",
  cap: "13x4 frontal cap, ear-to-ear coverage",
  material: "100% premium straight hair",
  style: "Pixie cut bob with curved flip ends",
  country_of_origin: "Imported",
}

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const PIXIE_IMAGES = [1, 2, 3].map(
  (i) => `${STATIC}/images/noellys-pixie/pixie-${i}.png`
)
