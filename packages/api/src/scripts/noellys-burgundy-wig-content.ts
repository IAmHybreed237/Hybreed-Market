export const BURGUNDY_WIG_TITLE =
  "Silky Bone Straight Burgundy Lace Frontal Wig (#99J Wine Red)"

export const BURGUNDY_WIG_SUBTITLE =
  "30 inches · Silky bone straight · HD lace · #99J Wine Red"

export const BURGUNDY_WIG_DESCRIPTION = `Turn heads everywhere you go with this 30" Silky Burgundy Slay! Why be ordinary when you fit be unforgettable? This Lace Frontal Unit na the ultimate crown for the woman wey love luxury, high-end fashion and vibrant colors. Premium silky bone-straight hair wey feel like pure silk and e dey move with class.

Why this unit worth every franc:
- Flawless HD lace melt: ultra-thin, transparent Swiss lace wey blend well well into any skin tone. Pre-plucked hairline and neat baby hairs — your install go look like e dey grow from your scalp.
- True bone-straight texture: no puffing, no random frizz. The hair stay perfectly straight, sleek and high-shine all day, and e handle heat well if you wan bone-straight touch-up.
- Stunning 30-inch length: designed for the bold. Dramatic full-density hang from root to tip — that ultimate celebrity/influencer look.
- Rich, luxurious shade: #99J Wine Red na deep, vibrant color wey shine well on dark skin tones. Perfect for birthdays, weddings, festive seasons or special night outings.
- Unbeatable value: 30 inches of high-grade colored straight frontal luxury for just 60,000 frs.

Specifications:
- Product name: Silky Bone Straight Burgundy Lace Frontal Wig (#99J Wine Red)
- Hair texture: 100% premium silky bone straight (super sleek, glass-like shine)
- Color: #99J Burgundy / Deep Wine Red
- Length: 30 inches (maximum length, full dramatic hang)
- Lace construction: high-definition (HD) transparent lace frontal for an invisible scalp melt
- Cap: stretchable, breathable cap with adjustable straps and secure internal combs
- Price: 60,000 CFA francs`

export const BURGUNDY_WIG_METADATA = {
  brand: "Noellys' Hair",
  gender: "Women",
  condition: "New",
  product_type: "Lace Front Wigs",
  breadcrumb: ["Beauty & Hair", "Women", "Wigs & Extensions"],
  texture: "Silky Bone Straight",
  color: "#99J Burgundy / Deep Wine Red",
  length: "30 inches",
  lace_type: "HD transparent Swiss lace frontal",
  cap: "Stretchable breathable cap, adjustable straps, internal combs",
  material: "100% premium silky bone straight hair",
  style: "Lace frontal wig",
  country_of_origin: "Imported",
}

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const BURGUNDY_WIG_IMAGES = [1, 2, 3, 4].map(
  (i) => `${STATIC}/images/noellys-burgundy-wig/wig-${i}.png`
)
