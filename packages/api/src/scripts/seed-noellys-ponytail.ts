import { ExecArgs } from "@medusajs/framework/types"
import type { CreateOfferDTO } from "@mercurjs/types"
import {
  createOffersWorkflow,
  createProductAttributeValuesWorkflow,
  createProductsWorkflow,
} from "@mercurjs/core/workflows"
import { createProductCategoriesWorkflow } from "@medusajs/medusa/core-flows"

const SELLER_EMAIL = "noellys@hybreed.dev"

const DESCRIPTION = `Upgrade your everyday look in under a minute with the Noelly's Hairs Curly Hair Blend Drawstring Ponytail. Crafted for maximum volume, soft bounce, and a seamless natural finish, this easy-to-wear hairpiece blends effortlessly with Type 3C to Type 4 Afro-textured hair.

Achieve a full, defined, salon-fresh puff or ponytail without spending hours styling. Designed with tight, springy curls and a lightweight feel, this Curly Hair Blend Drawstring Ponytail gives you instant length and fullness while protecting your natural hair. Whether you are heading to work, running errands, or dressing up for a night out, the built-in comb and adjustable drawstring ensure a snug, worry-free hold that stays comfortable all day long.

Key Features & Benefits:
- Natural Texture Match: Features tight, well-defined Jerry Curl / Afro-Kinky curls that blend seamlessly with natural Type 3C-4A hair.
- 1-Minute Quick Install: Simply slick your hair into a bun, insert the inner security combs, pull the adjustable drawstring tight, and tuck the cord away.
- Full Volume & Lightweight Feel: Delivers rich body and natural movement without feeling heavy or bulky on your scalp.
- Soft, Bouncy & Tangle-Free: Made from a high-quality premium hair blend designed to hold its curl pattern and resist matting.
- Secure All-Day Hold: Equipped with a breathable inner mesh cap, top and bottom combs, and an elastic drawstring lock to keep your ponytail firmly in place.

Specifications:
- Brand: Noelly's Hairs
- Hair Type: Premium Hair Blend
- Texture: Afro Kinky Curly / Jerry Curl (Type 3C-4A)
- Color: Natural Black
- Attachment Method: Drawstring with Built-In Security Combs & Breathable Cap
- Application Time: ~1 Minute

How to Apply:
1. Gather your natural hair into a neat, slicked-back bun or ponytail.
2. Place the ponytail cap over your bun and slide the top and bottom combs into your hair for anchor support.
3. Pull the elastic drawstring to tighten the base securely around your bun.
4. Tuck the drawstring cord neatly underneath the cap and fluff the curls to your desired volume.

Care Instructions:
- Gently detangle curls using your fingers or a wide-tooth comb — avoid fine-tooth brushes to prevent frizz.
- Refresh curls lightly with water or a curl-defining mousse/leave-in spray as needed.
- Store in a satin bag or on a stand when not in use to preserve curl definition.`

const COLOR = "Natural Black"

export default async function seedNoellysPonytail({ container }: ExecArgs) {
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

  const handle = "noellys-curly-drawstring-ponytail"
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
    `${STATIC}/images/noellys-ponytail/ponytail-1.jpg`,
    `${STATIC}/images/noellys-ponytail/ponytail-2.jpg`,
    `${STATIC}/images/noellys-ponytail/ponytail-3.jpg`,
  ]

  const { result: products } = await createProductsWorkflow(container).run({
    input: {
      created_by: memberId,
      products: [
        {
          title: `Curly Hair Blend Drawstring Ponytail Extension – Natural Black (Afro Kinky / Jerry Curl)`,
          handle,
          subtitle:
            "Premium hair blend · Jerry curl · Drawstring ponytail · Natural black",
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
              title: `${COLOR} / Jerry Curl`,
              sku: "NOELLYS-PONY-NB",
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
            product_type: "Hair Extensions",
            breadcrumb: ["Beauty & Hair", "Women", "Wigs & Extensions"],
            hair_type: "Premium Hair Blend",
            texture: "Afro Kinky Curly / Jerry Curl (Type 3C-4A)",
            color: COLOR,
            attachment: "Drawstring with built-in security combs & breathable cap",
            application_time: "~1 minute",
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
          { location_id: stockLocation.id, stocked_quantity: 15 },
        ],
      },
    ],
    prices: [{ amount: 3500, currency_code: "xaf" }],
  }))

  await createOffersWorkflow(container).run({ input: { offers } })
  logger.info(
    `Product seeded: ${product.id} (${handle}), ${offers.length} offers`
  )
}
