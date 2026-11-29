export const NETS_TITLE =
  "Invisible Elastic Wig & Hair Nets – Value Bundle (20–50 Nets)"

export const NETS_SUBTITLE =
  "Wind protection on the move · Wig storage · Ultra-fine breathable mesh"

export const NETS_DESCRIPTION = `Keep your wigs sleek, tangle-free, and protected anywhere you go with these Invisible Elastic Wig Nets. Made from ultra-fine, high-stretch nylon mesh, one compact bundle packs approximately 20 to 50 individual nets — unbeatable value whether you're protecting your daily wig on the move, storing styled units at home, or packaging wigs for clients.

Why you'll love them:
- Wind protection on the go: slip one over your wig when riding a bike, okada, or walking in dusty weather — it stops strands from tangling or blowing out of place without flattening your curls or waves.
- Keeps stored wigs fresh: safely wraps curled, straightened, or wet-and-wavy wigs inside drawers, boxes, or travel bags so they stay smooth and ready to wear.
- Virtually invisible & breathable: ultra-thin black mesh disappears into dark hair while letting your scalp and wig breathe.
- Strong, gentle elastic: stretches easily over full-length and high-density wigs without snagging hair or leaving tight marks.
- Multi-purpose: also great for flattening natural hair or braids under a wig cap, sleeping, or securing neat buns and updos.

Specifications:
- Product type: invisible elastic-edge wig & hair nets
- Color: natural black
- Material: soft, high-elasticity fine nylon mesh
- Quantity: 1 rolled bundle (approx. 20–50 individual nets)

How to use:
1. Gently pull one net free from the rolled bundle and stretch the elastic opening with both hands.
2. For storage or commuting: slip the net smoothly over your styled wig from front to back to hold the hair neatly in place.
3. Under a wig: gather your natural hair or braids flat against your head, stretch the net over, and tuck in any loose ends before applying your wig.`

export const NETS_METADATA = {
  brand: "Noellys Hair",
  gender: "Women",
  condition: "New",
  product_type: "Wig Accessories",
  breadcrumb: ["Beauty & Hair", "Women", "Hair Accessories"],
  color: "Natural Black",
  material: "Fine nylon mesh",
  quantity: "1 bundle (~20–50 nets)",
  country_of_origin: "Imported",
}

export const NETS_TAGS = [
  "wig net",
  "hair net",
  "wig accessories",
  "invisible net",
  "hair protection",
  "wig storage",
]

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const NETS_IMAGES = [1, 2, 3, 4].map(
  (i) => `${STATIC}/images/noellys-wig-nets/net-${i}.jpg`
)
