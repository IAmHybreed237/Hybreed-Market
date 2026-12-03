import { ExecArgs } from "@medusajs/framework/types"
import type { CreateOfferDTO } from "@mercurjs/types"
import {
  createOffersWorkflow,
  createProductsWorkflow,
} from "@mercurjs/core/workflows"

const SELLER_EMAIL = "kizo@hybreed.dev"

const DESCRIPTION = `Next-generation gaming, ready for two players the moment it arrives.

The PlayStation 5 Standard Edition is Sony's original disc-drive console: ultra-fast SSD that makes loading screens disappear, 4K graphics at up to 120fps, ray tracing, and Tempest 3D audio. This bundle includes two DualSense wireless controllers, so FIFA/EA Sports FC, Mortal Kombat and every co-op game are playable head-to-head right away - no extra pad to buy.

Condition: used, like new
Carefully used and fully working - console and both controllers perform perfectly. One controller has a custom red-accented left thumbstick grip (cosmetic only, plays exactly the same). What you see in the first photo is the exact bundle you receive.

What's Included
- 1x PlayStation 5 Standard console (original disc-drive edition, 825GB)
- 2x DualSense wireless controllers
- Power cable, HDMI cable and USB-C charging cable
- No games included - console and accessories only

Key Features
- Ultra-high-speed SSD: near-instant loading in supported games
- 4K gaming at up to 120fps on compatible titles and TVs
- Ray tracing and HDR for lifelike lighting, shadows and color
- DualSense haptic feedback and adaptive triggers on both controllers
- Tempest 3D AudioTech through headphones or TV speakers
- Backward compatible with supported PS4 disc and digital games
- Disc drive: plays physical PS5/PS4 game discs and Blu-ray movies`

export default async function seedKizoPs5({ container }: ExecArgs) {
  const query = container.resolve("query") as any
  const logger = container.resolve("logger") as any

  const { data: sellers } = await query.graph({
    entity: "seller",
    fields: ["id"],
    filters: { email: SELLER_EMAIL },
  })
  const sellerId = sellers[0]?.id as string | undefined
  if (!sellerId) throw new Error("Kizo Gadgets seller not found — run seed-kizo-gadgets first")

  const { data: members } = await query.graph({
    entity: "member",
    fields: ["id"],
    filters: { email: SELLER_EMAIL },
  })
  const memberId = members[0]?.id
  if (!memberId) throw new Error("Kizo Gadgets member not found")

  const { data: locs } = await query.graph({
    entity: "stock_location",
    fields: ["id"],
    filters: { name: "Kizo Gadgets Shop" },
  })
  const stockLocation = locs[0]
  if (!stockLocation) throw new Error("Kizo Gadgets stock location not found")

  const { data: profiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
    filters: {},
  })
  const shippingProfileId = profiles[0]?.id
  if (!shippingProfileId) throw new Error("No shipping profile found")

  const { data: cats } = await query.graph({
    entity: "product_category",
    fields: ["id"],
    filters: { handle: "gaming-consoles" },
  })
  const consolesId = cats[0]?.id
  if (!consolesId) throw new Error("Gaming Consoles category not found")

  const handle = "ps5-standard-console-bundle-2-controllers"
  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["id"],
    filters: { handle },
  })
  if (existingProducts[0]) {
    logger.info(`Product already exists: ${existingProducts[0].id}`)
    return
  }

  const base = "/images/kizo-gadgets/ps5-console-bundle"
  const images = ["a", "b"].map((l) => `${base}/${l}.webp`)

  const { result: products } = await createProductsWorkflow(container).run({
    input: {
      created_by: memberId,
      products: [
        {
          title: "PS5 Standard Console + 2 DualSense Controllers – Disc Edition, 825GB, Like New",
          handle,
          subtitle:
            "Disc-drive edition · 825GB SSD · two controllers included · used, like new · no games included",
          description: DESCRIPTION,
          status: "published",
          category_ids: [consolesId],
          thumbnail: images[0],
          images: images.map((url) => ({ url })),
          variants: [
            {
              title: "PS5 Standard Bundle with 2 DualSense Controllers",
              sku: "KIZO-PS5-STD-BUNDLE-2PADS",
              options: {},
            },
          ],
          seller_ids: [sellerId],
          metadata: {
            brand: "Sony",
            model: "PlayStation 5 Standard (disc edition)",
            condition: "Used - like new",
            storage: "825GB SSD",
            resolution: "4K up to 120fps",
            controllers: "2x DualSense wireless",
            includes: "Console, 2 controllers, power cable, HDMI cable, USB-C cable",
            games_included: "None",
            note: "One controller has a custom red-accented thumbstick grip",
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
    seller_id: sellerId,
    created_by: memberId,
    sku: `OFFER-KIZO-${v.sku}`,
    variant_id: v.id,
    shipping_profile_id: shippingProfileId,
    inventory_items: [
      {
        sku: `OFFER-KIZO-${v.sku}`,
        stock_levels: [
          { location_id: stockLocation.id, stocked_quantity: 1 },
        ],
      },
    ],
    prices: [{ amount: 255000, currency_code: "xaf" }],
  }))

  await createOffersWorkflow(container).run({ input: { offers } })
  logger.info(
    `Product seeded: ${product.id} (${handle}), ${offers.length} offers @ 255,000 XAF, stock 1`
  )
  logger.info("Kizo PS5 bundle seed complete")
}
