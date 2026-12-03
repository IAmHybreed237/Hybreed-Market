import { ExecArgs } from "@medusajs/framework/types"
import type { CreateOfferDTO } from "@mercurjs/types"
import {
  createOffersWorkflow,
  createProductsWorkflow,
} from "@mercurjs/core/workflows"

const SELLER_EMAIL = "noellys@hybreed.dev"

const DESCRIPTION = `Practice your blending, winged liner, brow shaping and lash placement without needing a live model.

This 3D silicone practice board (Jinchiniao "Everyone is a Beauty Artist" series) has a realistic textured bionic surface that mimics real human skin - the training tool of choice for beginner makeup artists, lash techs, beauty students and content creators. It arrives with a mini bottle of cleansing oil so you can wipe away each look and practice again and again.

Key Features
- Realistic 3D contours: true-to-life eye creases, brow bones and nose bridge for authentic angles and depth
- Skin-like bionic silicone: soft, smooth and flexible - eyeshadow blends and liner control feel like real skin
- 2-in-1 makeup and lash training: cut creases, smokey eyes, winged eyeliner, brow mapping and strip lash application
- Easy to clean: the included cleansing oil dissolves pigment and glue residue in seconds
- Portable flat-back design: sits steady on any table and fits inside a makeup kit or travel bag

What's in the Box
- 1x 3D open-eye silicone practice board (fair/natural tone)
- 1x mini bottle of cleansing oil

Specifications
- Brand: Jinchiniao (Everyone is a Beauty Artist series)
- Material: bionic silicone on a sturdy plastic backing tray
- Size: approx. 17 x 8.4 cm
- Design: open-eye model with realistic brown irises - bare eyelids, no built-in lash hairs

Pro Tips
- Lash extensions: the eyelids are smooth - apply a pair of practice strip lashes onto the lid first, then practice individual extensions or clusters on them
- Eyeshadow: lay down a thin layer of primer, concealer or setting powder first so pigments grip like real skin
- Cleanup: wipe gently with the included cleansing oil and a cotton pad after each session, rinse with warm water and pat dry

Condition: brand new, in box.`

export default async function seedNoellysLashBoard({ container }: ExecArgs) {
  const query = container.resolve("query") as any
  const logger = container.resolve("logger") as any

  const { data: sellers } = await query.graph({
    entity: "seller",
    fields: ["id"],
    filters: { email: SELLER_EMAIL },
  })
  const seller = sellers[0]
  if (!seller) throw new Error("Noellys' Hair seller not found")

  const { data: members } = await query.graph({
    entity: "member",
    fields: ["id"],
    filters: { email: SELLER_EMAIL },
  })
  const memberId = members[0].id

  const { data: locs } = await query.graph({
    entity: "stock_location",
    fields: ["id"],
    filters: { name: "Noellys' Hair Shop" },
  })
  const stockLocation = locs[0]
  if (!stockLocation) throw new Error("Noellys' Hair stock location not found")

  const { data: profiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
    filters: {},
  })
  const shippingProfileId = profiles[0].id

  const catId = async (handle: string) => {
    const { data } = await query.graph({
      entity: "product_category",
      fields: ["id"],
      filters: { handle },
    })
    if (!data[0]) throw new Error(`Category not found: ${handle}`)
    return data[0].id as string
  }
  // 2-in-1 training board - it belongs where both audiences browse.
  const categoryIds = [await catId("makeup"), await catId("false-eyelashes")]

  const handle = "silicone-eye-makeup-lash-practice-board"
  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["id"],
    filters: { handle },
  })
  if (existingProducts[0]) {
    logger.info(`Product already exists: ${existingProducts[0].id}`)
    return
  }

  const base = "/images/noellys/lash-practice-board"
  const images = ["a", "b"].map((l) => `${base}/${l}.webp`)

  const { result: products } = await createProductsWorkflow(container).run({
    input: {
      created_by: memberId,
      products: [
        {
          title: "Silicone Eye Makeup & Lash Practice Board – 3D Skin-Like, Reusable + Cleansing Oil",
          handle,
          subtitle:
            "3D realistic contours · skin-like bionic silicone · reusable with cleansing oil included · brand new",
          description: DESCRIPTION,
          status: "published",
          category_ids: categoryIds,
          thumbnail: images[0],
          images: images.map((url) => ({ url })),
          variants: [
            {
              title: "Practice Board + Cleansing Oil",
              sku: "NOELLYS-LASH-BOARD-STD",
              options: {},
            },
          ],
          seller_ids: [seller.id],
          metadata: {
            brand: "Jinchiniao",
            series: "Everyone is a Beauty Artist",
            condition: "New",
            material: "Bionic silicone + plastic backing tray",
            dimensions: "17 x 8.4 cm",
            design: "Open-eye, brown irises, bare eyelids",
            includes: "Practice board, mini cleansing oil",
            use: "Makeup, eyeliner, brow and lash training",
            breadcrumb: ["Beauty & Hair", "Makeup"],
            video_url:
              "https://res.cloudinary.com/mykk0ao4/video/upload/v1796329095/_JINCHINIAO_Eyebrow_Makeup_Practice_Version__Perfect_for_Eyebrow.mp4",
          },
        },
      ],
    } as any,
  })
  const product = products[0]

  const { data: prod } = await query.graph({
    entity: "product",
    fields: ["id", "variants.id", "variants.sku"],
    filters: { id: product.id },
  })
  const variants = (prod[0] as any).variants as { id: string; sku: string }[]

  const offers: CreateOfferDTO[] = variants.map((v) => ({
    seller_id: seller.id,
    created_by: memberId,
    sku: `OFFER-NOELLYS-${v.sku}`,
    variant_id: v.id,
    shipping_profile_id: shippingProfileId,
    inventory_items: [
      {
        sku: `OFFER-NOELLYS-${v.sku}`,
        stock_levels: [
          { location_id: stockLocation.id, stocked_quantity: 10 },
        ],
      },
    ],
    prices: [{ amount: 3500, currency_code: "xaf" }],
  }))

  await createOffersWorkflow(container).run({ input: { offers } })
  logger.info(
    `Product seeded: ${product.id} (${handle}), ${offers.length} offers @ 3,500 XAF, stock 10`
  )
  logger.info("Noellys lash practice board seed complete")
}
