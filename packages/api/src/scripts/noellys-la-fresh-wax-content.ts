const STATIC = process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const WAX_IMAGES = [1, 2, 3, 4, 5, 6, 7].map(
  (i) => `${STATIC}/images/noellys-la-fresh-wax/wax-${i}.jpg`
)

// each variant gets its own jar photo — wax-4..7 are the labeled variant shots
export const WAX_OPTION_IMAGES: Record<string, string> = {
  "Extra Hold": `${STATIC}/images/noellys-la-fresh-wax/wax-4.jpg`,
  "Firm Look": `${STATIC}/images/noellys-la-fresh-wax/wax-5.jpg`,
  "Super Hard Look": `${STATIC}/images/noellys-la-fresh-wax/wax-6.jpg`,
  "Wet Look": `${STATIC}/images/noellys-la-fresh-wax/wax-7.jpg`,
}

export const WAX_TITLE =
  "LA Fresh Professional Hair Styling Wax – 300ml (Extra Hold, Firm Look, Super Hard Look & Wet Look)"

export const WAX_SUBTITLE =
  "Salon-size 300ml jar · Non-greasy, zero flaking · 4 hold & finish formulas"

export const WAX_DESCRIPTION = `Buy LA Fresh Professional Hair Wax in Cameroon — the 300ml salon-size styling wax barbershops and home stylists reach for in Douala, Yaoundé, Bamenda and beyond. Formulated for all hair types and textures, this high-performance wax delivers reliable hold, smooth definition, and effortless control without stiffness, white residue, or flaking. Whether you're sculpting sharp fades, taming flyaways, laying sleek edges, or building textured waves, LA Fresh gives you complete styling freedom — and it washes out easily with water.

Choose your variant (hold & finish guide):
- Extra Hold (White/Orange jar): flexible, medium-to-strong hold with a natural finish. Ideal for textured everyday styles you can reshape and restyle through the day without stiffness.
- Firm Look (Green jar): strong, structured hold with low-to-medium shine. Keeps neat, sculpted hairstyles firmly in place from morning to night.
- Super Hard Look (Gold jar): maximum, ultra-strong control with frizz resistance. Built for demanding styles, spikes, and thick or coarse hair that needs serious staying power.
- Wet Look (Blue jar): strong hold with a sleek, high-gloss finish for that fresh, polished wet-hair look that lasts all day without drying out.

Key benefits:
- Zero flaking, no white residue: smooth, clean formula blends into hair with no crusty buildup.
- Non-greasy & lightweight: shapes and defines while keeping hair feeling clean and manageable.
- Humidity & frizz control: tames stray hairs, baby hairs, and flyaways — even in coastal heat and rain season.
- Easy wash-out formula: water-soluble wax rinses out with regular shampoo — no harsh scrubbing.
- Generous 300ml / 325g salon size: large, durable jar with a secure screw-top lid built for daily home or barbershop use.

How to use:
1. Scoop a small, dime-sized amount of wax onto your fingertips.
2. Rub between your palms until the wax warms and softens evenly.
3. Work through dry or slightly damp hair from roots to ends, styling with fingers or a comb into your desired look.

Specifications:
- Brand: LA Fresh
- Product type: hair styling wax / pomade
- Net volume / weight: 300ml / 325g per jar
- Available variants: Extra Hold (White/Orange), Firm Look (Green), Super Hard Look (Gold), Wet Look (Blue)
- Suitable for: men & women, all hair types — straight, wavy, curly, coily, fades & edges`

export const WAX_VARIANTS = [
  { name: "Extra Hold", sku: "NOELLYS-LAFRESH-WAX-EXTRA" },
  { name: "Firm Look", sku: "NOELLYS-LAFRESH-WAX-FIRM" },
  { name: "Super Hard Look", sku: "NOELLYS-LAFRESH-WAX-SUPERHARD" },
  { name: "Wet Look", sku: "NOELLYS-LAFRESH-WAX-WET" },
]

export const WAX_METADATA = {
  brand: "LA Fresh",
  gender: "Unisex",
  condition: "New",
  product_type: "Hair Styling",
  breadcrumb: ["Beauty & Hair", "Women", "Hair Styling"],
  net_volume: "300ml / 325g",
  variants: "Extra Hold, Firm Look, Super Hard Look, Wet Look",
  // variant name -> its jar photo; drives the PDP image preview cards
  color_images: WAX_OPTION_IMAGES,
  suitable_for: "All hair types — fades, edges, curls & waves",
  country_of_origin: "Imported",
}

export const WAX_TAGS = [
  "hair wax",
  "la fresh",
  "styling wax",
  "pomade",
  "hair pomade",
  "edge control",
  "mens hair wax",
  "hair styling",
]
