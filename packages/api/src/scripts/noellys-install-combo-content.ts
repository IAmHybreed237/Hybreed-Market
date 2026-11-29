export const COMBO_TITLE =
  "All-in-One 18-Piece Lace Wig Installation Combo Kit – Dryer, Flat Iron, Curling Wand, Hot Comb, Lace Bond & Styling Set"

export const COMBO_SUBTITLE =
  "18 pieces · 4 heat tools + adhesives + melt band · Salon & beginner ready"

export const COMBO_DESCRIPTION = `Achieve a flawless, salon-quality lace wig install at home or in your studio with this complete 18-piece wig installation and styling combo. Curated for beginners and professional hairstylists, this all-in-one bundle brings together essential heat styling tools, waterproof lace adhesives, melting sprays, and precision finishing accessories — saving you the cost and stress of buying items separately.

Whether you're melting a transparent lace frontal, laying sleek baby hairs, or creating bouncy curls and bone-straight looks, everything you need is inside this kit.

Why this complete wig install bundle:
- All-in-one convenience: 4 full-size electric styling tools, 10 trusted lace adhesives and styling products, and 4 precision prep accessories.
- Salon-grade lace melt & hold: top-rated bonding products like Ebin Wonder Lace Bond, Bold Hold Glue, and Foisten Lace Tint Mousse for an undetectable, long-lasting melt.
- Heat styling versatility: press roots flat with the high-heat ceramic hot comb, curl, straighten, and blow-dry — with heat protectant included.
- Beginner & stylist friendly: plucking tweezers, lace-trimming scissors, Tinkle razors, and an elastic melt band for a seamless finish start to end.

What's in the box (18 items):

Heat styling tools (4):
- Sonar professional hair dryer: powerful airflow for drying wigs and setting lace melts quickly.
- Sonar straight iron (SN-698): high-heat flat iron for sleek, bone-straight styles.
- Waer professional curling wand (14mm, WA-2030): slim barrel for defined curls, waves, and baby hairs.
- High-heat electric pressing hot comb: gold ceramic comb to flatten tracks, parts, and hairlines.

Lace adhesives, melting sprays & care (10):
- Ebin Wonder Lace Bond adhesive spray: strong-hold melting spray, no residue.
- Bold Hold lace glue: waterproof liquid adhesive for multi-day hold.
- Foisten lace tint mousse: blends lace to your skin tone while laying hair flat.
- Foisten melting spray: extra-hold spray for seamless lace bonding.
- Butterfly Shadow hair spray: firm-hold spray to lock curls and updos.
- Spritz designing & holding spray: fast-drying spritz for sculpting and finishing.
- Heat protectant spray: shields human hair wigs and extensions from heat damage.
- TIGI Bed Head wax stick: smooths flyaways and creates crisp, flat parts.
- Foisten edge control: tames edges and lays baby hairs without flaking.
- Nourishing hair serum: adds healthy shine and reduces frizz.

Precision prep & finishing (4):
- Curved lace-trimming scissors: clean, accurate cutting around hairline and ears.
- Precision plucking tweezers: fine-tip tweezers for customizing hairlines and parts.
- Tinkle eyebrow & lace razors (pack of 3): jagged-cut lace edges for a natural melt and shape baby hairs.
- Black elastic melt band & rat-tail comb: secures lace while adhesives dry; fine-tooth comb for clean parting.

Specifications:
- Product type: complete lace wig installation & styling kit
- Total pieces: 18 items
- Suitable for: lace front wigs, 360 lace wigs, closures, human hair & heat-resistant synthetic wigs
- User level: beginners, everyday wig wearers & professional stylists`

export const COMBO_METADATA = {
  brand: "Noellys Hair",
  gender: "Women",
  condition: "New",
  product_type: "Wig Installation Kit",
  breadcrumb: ["Beauty & Hair", "Women", "Hair Accessories"],
  total_pieces: "18 items",
  includes: "4 heat tools, 10 styling products, 4 accessories",
  suitable_for: "Lace fronts, 360 wigs, closures, human & synthetic hair",
  user_level: "Beginner to professional",
  country_of_origin: "Imported",
}

export const COMBO_TAGS = [
  "wig install kit",
  "lace wig kit",
  "wig installation",
  "melt kit",
  "hot comb",
  "lace glue",
  "ebin lace bond",
  "bold hold",
  "hair styling tools",
]

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const COMBO_IMAGES = [1, 2, 3, 4, 5].map(
  (i) => `${STATIC}/images/noellys-install-combo/combo-${i}.jpg`
)
