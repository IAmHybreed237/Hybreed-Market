export const BAG_TITLE =
  "PlayX Fortnite Battle Bus Hard-Shell Travel Backpack for PS5 Slim"

export const BAG_SUBTITLE =
  "Battle Bus sunset edition · Shockproof EVA shell · Console + 2 controllers"

export const BAG_DESCRIPTION = `Carry your gaming setup anywhere with total protection and standout style. The PlayX Fortnite Battle Bus Hard-Shell Travel Backpack is custom-engineered for the PlayStation 5 Slim — a rugged shockproof shell outside, precision-padded compartments inside, so your console, controllers, and accessories stay safe from drops, bumps, dust, and spills wherever you go.

Why every PS5 Slim gamer needs this backpack:
- 360° shockproof hard-shell armor: rigid, crush-resistant EVA exterior absorbs impacts and shields your console from knocks, pressure, and scratches on the road.
- Weather-resistant & easy to clean: water-repellent shell keeps rain, splashes, and dust out — wipes clean with a damp cloth.
- All-in-one molded storage, nothing shifts inside:
  • Main console compartment: snug fit for the PS5 Slim (Disc or Digital) with an adjustable Velcro safety strap.
  • Cushioned controller & headset slots: padded dividers for 2 DualSense controllers, a gaming headset, or a PlayStation Portal.
  • Accessory pockets: mesh pockets and compartments for your HDMI cable, power cord, USB cables, console stand, and game cases.
- Comfortable to carry: thick breathable padded back support, adjustable cushioned shoulder straps, reinforced top grab handle, and a rear luggage trolley strap.
- Iconic Fortnite Battle Bus artwork: vibrant pink-to-yellow sunset gradient shell with the classic blue flying Battle Bus, finished with the PLAYX logo and heavy-duty dual zippers.

Specifications:
- Brand: PlayX
- Edition: Fortnite Battle Bus sunset graphic (pink / orange / yellow / blue)
- Compatibility: PlayStation 5 Slim only (Disc & Digital Editions)
- Exterior: high-density shockproof & water-resistant EVA hard shell
- Interior: scratch-free soft padded velvet lining + elastic securing straps
- Carry options: padded backpack straps, reinforced top handle, luggage trolley strap
- Closure: heavy-duty smooth dual metal zippers

In the package:
1 × PlayX Fortnite Battle Bus hard-shell PS5 Slim travel backpack. (Console, controllers, and accessories shown in the photos are for demonstration only — not included.)`

export const BAG_METADATA = {
  brand: "PlayX",
  gender: "Unisex",
  condition: "New",
  product_type: "Gaming Accessories",
  breadcrumb: ["Electronics & Gaming", "Gaming Accessories"],
  edition: "Fortnite Battle Bus (Pink / Orange / Yellow / Blue)",
  compatibility: "PS5 Slim (Disc & Digital)",
  exterior_material: "Shockproof water-resistant EVA hard shell",
  interior_material: "Soft padded velvet lining",
  country_of_origin: "Imported",
}

export const BAG_TAGS = [
  "ps5 bag",
  "ps5 slim",
  "gaming bag",
  "console backpack",
  "playx",
  "fortnite",
  "battle bus",
  "playstation",
  "gaming accessories",
]

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const BAG_IMAGES = [1, 2, 3, 4].map(
  (i) => `${STATIC}/images/ojong-ps5-bag-fortnite/bag-${i}.jpg`
)
