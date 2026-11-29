export const TWEEZERS_TITLE =
  "Ergonomic False Eyelash Applicator Tweezers – Curved Lash Placement & Removal Tool"

export const TWEEZERS_SUBTITLE =
  "Precision curved tip · Beginner & pro friendly · 6 colors"

export const TWEEZERS_DESCRIPTION = `Achieve salon-quality lashes in seconds with these Ergonomic False Eyelash Applicator Tweezers. Designed with a precision-curved tip that mimics the natural contour of your eyelid, this tool makes applying strip lashes, magnetic lashes, and individual lash clusters effortless and mess-free.

Whether you are a makeup beginner or a professional lash artist, the lightweight, non-slip grip provides maximum control and stability — eliminating the frustration of shaky hands or misaligned lashes. Simply clamp your false lashes into the curved tip, align them with your natural lash line, and press gently to secure them in place.

Key benefits:
- Precision curved tip: contours smoothly to the eye shape for seamless, accurate placement along the lash line.
- Secure & gentle grip: holds false lashes firmly without damaging delicate lash fibers or pinching your eyelids.
- Lightweight & ergonomic: comfortable handle reduces hand fatigue, ideal for daily makeup routines.
- Beginner & pro friendly: simplifies lash application, saves time and prevents glue smudges.
- Durable & easy to clean: built for long-lasting use and easily wiped clean after applying lash glue.

Specifications:
- Product type: False eyelash applicator / lash tweezers
- Material: High-durability lightweight plastic / ABS
- Tip shape: Curved / contoured clamp
- Compatibility: Strip lashes, lash clusters, individual lashes, magnetic lashes
- Available colors: Hot Pink, Orange, Yellow, Purple, Teal, Black
- Skill level: Suitable for beginners & professionals
- Package includes: 1 × eyelash applicator tweezer

Care instructions: wipe clean with makeup remover or alcohol wipe after each use.`

export const TWEEZERS_METADATA = {
  brand: "Noellys' Hair",
  gender: "Women",
  condition: "New",
  product_type: "Beauty Tools",
  breadcrumb: ["Beauty & Hair", "Women", "Hair Tools & Accessories"],
  material: "High-durability lightweight plastic / ABS",
  tip_shape: "Curved / contoured clamp",
  compatibility:
    "Strip lashes, lash clusters, individual lashes, magnetic lashes",
  skill_level: "Beginners & professionals",
  package_includes: "1 × eyelash applicator tweezer",
  country_of_origin: "Imported",
}

export const TWEEZERS_COLORS = [
  "Hot Pink",
  "Orange",
  "Yellow",
  "Purple",
  "Teal",
  "Black",
]

const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"

export const TWEEZERS_IMAGES = [3, 2, 1].map(
  (i) => `${STATIC}/images/noellys-lash-tweezers/lash-tweezers-${i}.jpg`
)
