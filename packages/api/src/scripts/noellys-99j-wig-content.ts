export const WIG_TITLE =
  "99J Burgundy Bone Straight Lace Front Wig – Silky & Pre-Plucked"

export const WIG_SUBTITLE =
  "Deep wine-burgundy · Bone straight · Pre-plucked hairline · Glueless"

export const WIG_DESCRIPTION = `Turn heads effortlessly with this 99J Burgundy Bone Straight Lace Front Wig — a rich, deep wine-burgundy shade with a sleek, ultra-smooth bone-straight finish. Salon-level glamour straight out of the package: pre-plucked natural hairline, soft baby hairs, and sheer transparent lace that melts seamlessly into your skin.

Choose your length:
- 20 inches (25,000 FCFA): falls gracefully past the collarbone — chic everyday glam.
- 24 inches (35,000 FCFA): glamorous waist-grazing length.
- 26 inches (40,000 FCFA): extra-long, dramatic luxury statement length.

Why you'll love this wig:
- Rich 99J wine-burgundy color: a deep, sophisticated dark-red shade that flatters melanin skin tones beautifully without looking overly bright or artificial.
- Ultra-sleek bone straight texture: silky, soft, and lightweight with a healthy natural luster — minimal shedding, zero tangling.
- Natural pre-plucked hairline & baby hairs: delicately pre-plucked along the front so your install looks like hair growing straight from your scalp.
- Invisible transparent lace: soft, breathable sheer lace blends into all skin tones using lace melting spray, glue, or a glueless melt band.
- Heat-friendly styling: wear it bone-straight or bump the ends for a polished everyday or occasion look.
- Secure glueless fit: breathable elastic dome cap, interior security combs, and adjustable straps — comfortable all day, no glue needed.

Specifications:
- Color: 99J deep burgundy (wine red)
- Texture: bone straight / silky straight
- Lace type: transparent lace front (uncut — ready to customize to your hairline)
- Available lengths: 20", 24", 26"
- Cap size: average universal fit (21.5"–22.5", adjustable straps + combs)
- Installation: glueless, or with lace melting spray / wig adhesive

Care tips:
1. Brush gently from the ends upward with a paddle brush or wide-tooth comb.
2. Wrap in a silk or satin scarf or bonnet at night to preserve the sleek shine.
3. Wash with mild sulfate-free shampoo and conditioner in cool water; air-dry on a wig stand.`

export const WIG_LENGTHS: { name: string; price: number }[] = [
  { name: "20\"", price: 25000 },
  { name: "24\"", price: 35000 },
  { name: "26\"", price: 40000 },
]

export const WIG_METADATA = {
  brand: "Noellys Hair",
  gender: "Women",
  condition: "New",
  product_type: "Lace Front Wig",
  breadcrumb: ["Beauty & Hair", "Women", "Wigs & Extensions"],
  color: "99J Deep Burgundy",
  texture: "Bone Straight",
  lace_type: "Transparent lace front",
  cap_size: "Average (adjustable)",
  country_of_origin: "Imported",
}

export const WIG_TAGS = [
  "bone straight wig",
  "burgundy wig",
  "99j wig",
  "lace front wig",
  "wig",
  "human hair wig",
  "glueless wig",
]

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const WIG_IMAGES = [1, 2, 3, 4].map(
  (i) => `${STATIC}/images/noellys-99j-wig/wig-${i}.jpg`
)
