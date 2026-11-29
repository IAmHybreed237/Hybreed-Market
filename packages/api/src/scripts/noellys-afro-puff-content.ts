export const AFRO_PUFF_TITLE =
  "Afro Puff Drawstring Ponytail Extension (Afro Postiche)"

export const AFRO_PUFF_SUBTITLE =
  "Natural 4C kinky curly · Drawstring + internal combs · Natural Black"

export const AFRO_PUFF_DESCRIPTION = `Get instant volume and effortless style with this Afro Postiche (Afro Puff Drawstring Ponytail Extension)!

Why spend hours trying to get the perfect puff when you can achieve it in seconds? This extension is specially designed to give you a flawless, natural kinky-curly look that blends perfectly with textured hair.

Key benefits:
- Super easy to wear: put your own hair in a small bun, place the postiche cap over it, insert the securing combs, and pull the drawstring tight.
- Secure fit: the internal combs and adjustable cord lock keep the puff firmly attached all day, no matter how much you move.
- Premium quality: made from high-temperature synthetic fibers that mimic natural Afro-textured hair. It's fluffy, full, soft, and heat-resistant.
- Affordable glam: a premium salon-style look for just 1,800 FCFA.

Specifications:
- Product name: Afro Puff Drawstring Ponytail Extension (Afro Postiche)
- Hair texture: Afro kinky curly / tight 4C curls
- Attachment: adjustable drawstring with cord lock toggle + built-in internal combs
- Color: Natural Black (1B)
- Material: high-temperature premium synthetic fiber (heat-resistant, soft, natural look)
- Size: medium-to-large full puff volume
- Price: 1,800 FCFA

Perfect for daily wear, office, traditional events, or a quick evening outing. Na the ultimate bad hair day lifesaver! Transform your look in less than 2 minutes. Add this essential piece to your beauty collection today.`

export const AFRO_PUFF_METADATA = {
  brand: "Noellys' Hair",
  gender: "Women",
  condition: "New",
  product_type: "Hair Extensions",
  breadcrumb: ["Beauty & Hair", "Women", "Wigs & Extensions"],
  texture: "Afro Kinky Curly / 4C",
  color: "Natural Black (1B)",
  size: "Medium-to-large full puff volume",
  attachment:
    "Adjustable drawstring with cord lock toggle + built-in internal combs",
  material: "High-temperature premium synthetic fiber (heat-resistant)",
  country_of_origin: "Imported",
}

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const AFRO_PUFF_IMAGES = [1, 2, 3].map(
  (i) => `${STATIC}/images/noellys-afropuff/afro-${i}.png`
)
