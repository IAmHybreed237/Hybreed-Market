import { ExecArgs } from "@medusajs/framework/types"
import type { CreateOfferDTO } from "@mercurjs/types"
import {
  createOffersWorkflow,
  createProductAttributeValuesWorkflow,
  createProductsWorkflow,
} from "@mercurjs/core/workflows"
import { createProductCategoriesWorkflow } from "@medusajs/medusa/core-flows"

const SELLER_EMAIL = "noellys@hybreed.dev"

const DESCRIPTION = `Elevate your everyday look with the Noelly's Hair Luxury Hair Blend Lace Front Wig. Designed for effortless glamour, this unit features lush, bouncy body waves and a sleek side part that frames the face beautifully.

Crafted from a high-quality hair blend, it combines the soft movement and natural luster of real hair with lasting curl retention — giving you full-bodied volume without heavy maintenance. The pre-shaped lace front creates a seamless, realistic hairline, while the secure inner cap ensures a comfortable fit all day long.

- Natural Movement & Shine: Silky-soft strands with healthy luster and bounce that mimic natural virgin hair.
- Seamless Lace Front: Blends smoothly into the skin for an undetectable hairline and realistic side parting.
- Long-Lasting Waves: Holds its deep, voluminous S-wave pattern wear after wear with minimal frizz.
- Easy to Wear: Comes pre-styled with a secure elastic band for a snug, glueless-friendly fit right out of the package.

Specifications:
- Hair Type: Premium Hair Blend (human hair & high-grade heat-resistant fiber)
- Style & Texture: Voluminous Loose Body Wave with Side Part
- Cap Construction: Lace Front with natural-looking hairline
- Color: Natural Black (1B)
- Density: Full / High Volume (approx. 150%-180%)
- Estimated Length: Medium-Long (chest / mid-back length)
- Heat Friendly: Yes — safe for low-to-medium heat styling tools up to 160°C / 320°F
- Condition: New

Care Instructions:
- Gently detangle from ends to roots using a wide-tooth comb or your fingers before washing.
- Wash in cool to lukewarm water with a mild sulfate-free shampoo.
- Apply conditioner, rinse thoroughly, and gently blot excess water with a towel — do not rub or wring.
- Place on a wig stand and allow to air-dry completely to preserve the wave pattern.`

const COLOR = "Natural Black"

export default async function seedNoellysBodywave({ container }: ExecArgs) {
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

  // --- category: Wigs & Extensions (existing) ---
  const { data: cats } = await query.graph({
    entity: "product_category",
    fields: ["id"],
    filters: { handle: "wigs-extensions" },
  })
  let catId = cats[0]?.id
  if (!catId) {
    const { result } = await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: [
          {
            name: "Wigs & Extensions",
            handle: "wigs-extensions",
            is_active: true,
          },
        ],
      },
    })
    catId = result[0].id
  }

  // --- attributes ---
  const loadAttributes = async () => {
    const { data } = await query.graph({
      entity: "product_attribute",
      fields: ["id", "handle", "values.id", "values.name"],
      filters: { product_id: null },
    })
    return new Map((data as any[]).map((a: any) => [a.handle, a]))
  }

  let attrByHandle = await loadAttributes()
  let colorAttr = attrByHandle.get("color")
  const conditionAttr = attrByHandle.get("condition")

  if (!colorAttr.values.find((v: any) => v.name === COLOR)) {
    await createProductAttributeValuesWorkflow(container).run({
      input: {
        attribute_id: colorAttr.id,
        values: [{ name: COLOR, rank: colorAttr.values.length }],
      },
    })
    attrByHandle = await loadAttributes()
    colorAttr = attrByHandle.get("color")
  }

  const valueId = (attr: any, name: string) =>
    attr.values.find((v: any) => v.name === name)?.id

  const handle = "noellys-hair-blend-body-wave-lace-front"
  const { data: existing } = await query.graph({
    entity: "product",
    fields: ["id"],
    filters: { handle },
  })
  if (existing[0]) {
    logger.info(`Product already exists: ${existing[0].id}`)
    return
  }

  const STATIC =
    process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"
  const images = [
    `${STATIC}/images/noellys-bodywave/bodywave-1.png`,
    `${STATIC}/images/noellys-bodywave/bodywave-2.jpg`,
  ]

  const { result: products } = await createProductsWorkflow(container).run({
    input: {
      created_by: memberId,
      products: [
        {
          title: `Hair Blend Lace Front Wig – Voluminous Body Wave (Natural Black)`,
          handle,
          subtitle:
            "Premium hair blend · Lace front · Voluminous body wave · Natural black",
          description: DESCRIPTION,
          status: "published",
          category_ids: [catId],
          thumbnail: images[0],
          images: images.map((url) => ({ url })),
          attributes: [
            {
              id: colorAttr.id,
              value_ids: [valueId(colorAttr, COLOR)].filter(Boolean),
            },
            ...(conditionAttr
              ? [
                  {
                    id: conditionAttr.id,
                    value_ids: [valueId(conditionAttr, "New")].filter(
                      Boolean
                    ),
                  },
                ]
              : []),
          ],
          variants: [
            {
              title: `${COLOR} / Body Wave`,
              sku: "NOELLYS-BW-NB",
              options: {
                Color: COLOR,
                ...(conditionAttr ? { Condition: "New" } : {}),
              },
            },
          ],
          seller_ids: [seller.id],
          metadata: {
            brand: "Noelly's Hair",
            gender: "Women",
            condition: "New",
            product_type: "Wigs",
            breadcrumb: ["Beauty & Hair", "Women", "Wigs & Extensions"],
            hair_type: "Premium Hair Blend (human hair & heat-resistant fiber)",
            texture: "Voluminous Loose Body Wave",
            color: COLOR,
            parting: "Side Part (Lace Front)",
            density: "Full / High Volume (approx. 150%-180%)",
            length: "Medium-Long (chest / mid-back)",
            heat_friendly: "Yes (up to 160°C / 320°F)",
            country_of_origin: "Imported",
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
    prices: [{ amount: 12000, currency_code: "xaf" }],
  }))

  await createOffersWorkflow(container).run({ input: { offers } })
  logger.info(
    `Product seeded: ${product.id} (${handle}), ${offers.length} offers`
  )
}
