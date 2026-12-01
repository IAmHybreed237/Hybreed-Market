import { ExecArgs } from "@medusajs/framework/types"
import type { CreateOfferDTO } from "@mercurjs/types"
import {
  createOffersWorkflow,
  createProductsWorkflow,
} from "@mercurjs/core/workflows"
import { createProductCategoriesWorkflow } from "@medusajs/medusa/core-flows"

const SELLER_EMAIL = "kizo@hybreed.dev"

const DESCRIPTION = `The gift that keeps them busy, learning and smiling.

The BML B2000 Labubu Edition is a kids' tablet that arrives ready to use - 256GB of storage, dual SIM slots for mobile data and calls anywhere, and a thick shockproof Labubu silicone case with a built-in stand already fitted. No extra purchases needed, no setup stress.

Key Features
- 256GB storage: room for hundreds of educational apps, games, cartoons and videos
- Dual SIM (5G ready): insert a SIM card for mobile data and calls even without Wi-Fi
- Kid-proof protection: drop-resistant blue 3D Labubu silicone case with hands-free stand included
- 7-inch eye-friendly display: bright, clear and sized for small hands
- Smooth Android system with kid-friendly features preloaded
- Front and rear cameras for photos and video calls
- Long-lasting battery for school runs, car rides and weekends

What's in the Box
- 1x BML B2000 tablet (256GB)
- 1x shockproof 3D Labubu silicone case with stand
- 1x charger + USB cable
- Bonus Labubu stickers and free gifts

Condition: brand new, factory sealed.`

export default async function seedKizoB2000({ container }: ExecArgs) {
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

  // --- categories: Electronics & Gaming > Tablets ---
  const ensureCategory = async (
    name: string,
    handle: string,
    parentId?: string
  ) => {
    const { data } = await query.graph({
      entity: "product_category",
      fields: ["id"],
      filters: { handle },
    })
    if (data[0]) return data[0].id
    const { result } = await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: [
          {
            name,
            handle,
            is_active: true,
            parent_category_id: parentId,
          },
        ],
      },
    })
    return result[0].id
  }

  const electronicsId = await ensureCategory(
    "Electronics & Gaming",
    "electronics-gaming"
  )
  const tabletsId = await ensureCategory("Tablets", "tablets", electronicsId)

  const handle = "bml-b2000-labubu-kids-tablet-256gb"
  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["id"],
    filters: { handle },
  })
  if (existingProducts[0]) {
    logger.info(`Product already exists: ${existingProducts[0].id}`)
    return
  }

  const base = "/images/kizo-gadgets/b2000-labubu"
  const images = ["a", "b", "c", "d", "e"].map((l) => `${base}/${l}.webp`)

  const { result: products } = await createProductsWorkflow(container).run({
    input: {
      created_by: memberId,
      products: [
        {
          title: "Kids Tablet BML B2000 Labubu – 256GB, Dual SIM 5G, Shockproof Case + Free Gifts",
          handle,
          subtitle:
            "256GB storage · Dual SIM 5G cellular · shockproof Labubu case + free gifts · brand new sealed",
          description: DESCRIPTION,
          status: "published",
          category_ids: [tabletsId],
          thumbnail: images[0],
          images: images.map((url) => ({ url })),
          variants: [
            {
              title: "BML B2000 Labubu Edition 256GB",
              sku: "KIZO-BML-B2000-LABUBU-256",
              options: {},
            },
          ],
          seller_ids: [sellerId],
          metadata: {
            brand: "BML",
            model: "B2000 Labubu Edition",
            condition: "New (sealed)",
            storage: "256GB",
            display: "7-inch",
            connectivity: "Dual SIM, 5G ready cellular",
            os: "Android",
            target_age: "Kids",
            color: "Blue case",
            includes: "Protective case with stand, charger, USB cable, stickers, gifts",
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
          { location_id: stockLocation.id, stocked_quantity: 5 },
        ],
      },
    ],
    prices: [{ amount: 35000, currency_code: "xaf" }],
  }))

  await createOffersWorkflow(container).run({ input: { offers } })
  logger.info(
    `Product seeded: ${product.id} (${handle}), ${offers.length} offers @ 35,000 XAF`
  )
  logger.info("Kizo B2000 tablet seed complete")
}
