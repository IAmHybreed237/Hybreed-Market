export const BAG_TITLE =
  "DEADSKULL Spider-Man Hard-Shell Travel Backpack for PS5 Slim"

export const BAG_SUBTITLE =
  "Shockproof EVA shell · Fits console + 2 controllers · Water-resistant"

export const BAG_DESCRIPTION = `Take your gaming setup anywhere with total confidence. The DEADSKULL Spider-Man Hard-Shell Travel Backpack is engineered specifically for the PlayStation 5 Slim — rugged, impact-resistant armor outside, custom-molded padding inside, so your console, controllers, and accessories stay safe from drops, bumps, dust, and spills whether you're heading to a friend's place, a game night, or traveling between towns.

Why every PS5 Slim owner needs this bag:
- 360° shockproof hard shell: rigid, crush-resistant EVA exterior absorbs shocks and shields your console against knocks, pressure, and scratches on the road.
- Water-resistant & easy to clean: weather-resistant shell keeps rain, splashes, and dust out — and wipes clean with a damp cloth.
- All-in-one molded storage, nothing slides around:
  • Main padded console compartment: holds the PS5 Slim (Disc or Digital) with an adjustable Velcro safety strap.
  • Dedicated controller & headset slots: cushioned sections for 2 DualSense controllers, a gaming headset, or a PS Portal.
  • Accessory pockets: mesh pockets and padded dividers for your HDMI cable, power cord, USB cables, console stand, and game cases.
- Comfortable to carry: thick breathable padded back support, adjustable cushioned shoulder straps, reinforced top handle, and a rear luggage strap for easy travel.
- Limited-edition Spider-Man design: bold white, crimson-red, and royal-blue graphic shell with the DEADSKULL emblem and smooth dual-metal zippers.

Specifications:
- Brand: DEADSKULL
- Edition: Spider-Man hard-shell graphic (white / red / blue)
- Compatibility: PlayStation 5 Slim only (Disc & Digital Editions)
- Exterior: high-density shockproof & water-resistant EVA hard shell
- Interior: scratch-free soft padded velvet lining + elastic securing straps
- Carry options: padded backpack straps, top grab handle, luggage trolley strap
- Closure: heavy-duty smooth dual zippers

In the package:
1 × DEADSKULL Spider-Man hard-shell PS5 Slim travel backpack. (Console and accessories shown in the photos are for demonstration only — not included.)`

export const BAG_METADATA = {
  brand: "DEADSKULL",
  gender: "Unisex",
  condition: "New",
  product_type: "Gaming Accessories",
  breadcrumb: ["Electronics & Gaming", "Gaming Accessories"],
  edition: "Spider-Man (White / Red / Blue)",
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
  "deadskull",
  "spider-man",
  "playstation",
  "gaming accessories",
]

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const BAG_IMAGES = [1, 2, 3, 4].map(
  (i) => `${STATIC}/images/ojong-ps5-bag/bag-${i}.jpg`
)
