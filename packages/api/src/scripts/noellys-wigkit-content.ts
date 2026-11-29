export const WIGKIT_TITLE =
  "Ultimate 11-in-1 Professional Wig Installation & Styling Combo Kit"

export const WIGKIT_SUBTITLE =
  "11 pieces · 220V–240V · For stylists & DIY wig lovers"

export const WIGKIT_DESCRIPTION = `Salon-in-a-box wey take you from raw wig to flawless melted install — one combo, one price.

Why this combo kit be our best-seller:
- Unbeatable value: buying a 5000W dryer, hot comb, flat iron and premium lace melting sprays separately go cost you well well over 35,000 frs. Get the entire 11-piece collection for just 20,000 frs.
- The secret to glueless scalp melt: Foistien Tint Mousse + Ukebuy Spray + heavy-duty elastic melt band make your lace blend invisible into your skin — no harsh lines.
- Professional salon finish at home: flatten crowns with the gold hot pressing comb, get glass-like straight hair with the Sonar flat iron, and lock everything down against humidity with Butterfly Shadow spray.
- Beginner-friendly customization: no more kitchen scissors on expensive lace! Biyoma curved scissors and precision tweezers help you customize your hairline cleanly and safely.

What's inside (11 items):

Styling tools:
- Sonar 5000W professional hair dryer (SN-1265) with 5-in-1 attachment kit (stretch combs + concentrator nozzles)
- Gold-insulated electric hot pressing comb — fast heat, flat finish, no lace burn
- Sonar ceramic flat iron / hair straightener — bone-straight finish or fast silky curls

Lace adhesives & melting:
- Ukebuy lace melting spray — fast-drying, residue-free, strong comfortable hold for glueless installs
- Foistien lace tint mousse (dark brown) — matches wig lace to dark skin tones instantly
- Waterproof liquid lace adhesive — dries clear, sweat-proof multi-day hold
- Butterfly Shadow hard hold hairspray (large can) — kills flyaways, holds baby hairs all day

Installation accessories:
- "My Life My Style" elastic melt band — compresses lace tight while glue dries
- Biyoma curved precision lace scissors — trims excess lace safely around forehead and ears
- Slanted eyebrow & hairline tweezers — pluck hairlines and parting spaces for a realistic look

Perfect for:
- Professional hairdressers and bridal stylists stocking their salon
- Mobile stylists wey need one compact complete kit
- Everyday wig wearers wey wan save money on salon visits

Specifications:
- Product name: Ultimate 11-in-1 Professional Wig Installation & Styling Combo Kit
- Brands included: Sonar Professional, Butterfly Shadow, Foistien, Ukebuy, Biyoma, My Life My Style
- Kit contents: 3 electronic styling tools + 4 adhesives/liquids + 4 installation accessories (11 items total)
- Voltage: 220V–240V (standard Cameroon outlets, no adapter needed)
- Price: 20,000 CFA francs`

export const WIGKIT_METADATA = {
  brand: "Noellys' Hair",
  gender: "Unisex",
  condition: "New",
  product_type: "Hair Tools & Accessories",
  breadcrumb: ["Beauty & Hair", "Tools & Accessories"],
  kit_contents: "11-in-1 combo: dryer, hot comb, flat iron, 4 adhesives, 4 accessories",
  voltage: "220V–240V",
  item_count: "11 pieces",
  material: "Professional salon-grade tools and adhesives",
  style: "Wig installation & styling combo kit",
  country_of_origin: "Imported",
}

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const WIGKIT_IMAGES = [1, 2, 3].map(
  (i) => `${STATIC}/images/noellys-wigkit/kit-${i}.png`
)
