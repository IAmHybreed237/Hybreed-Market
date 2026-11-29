import { ExecArgs } from "@medusajs/framework/types"
import type { CreateOfferDTO } from "@mercurjs/types"
import {
  createOffersWorkflow,
  createProductsWorkflow,
} from "@mercurjs/core/workflows"
import {
  createProductCategoriesWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { Modules } from "@medusajs/framework/utils"

import {
  BAG_DESCRIPTION,
  BAG_IMAGES,
  BAG_METADATA,
  BAG_SUBTITLE,
  BAG_TAGS,
  BAG_TITLE,
} from "./ojong-ps5-bag-fortnite-content"

const SELLER_EMAIL = "ojong@hybreed.dev"
const PRICE = 35000

const ensureTagIds = async (container: any, values: string[]) => {
  const productModule = container.resolve(Modules.PRODUCT) as any
  const existing = await productModule.listProductTags({ value: values })
  const byValue = new Map<string, string>(
    existing.map((t: any) => [t.value, t.id])
  )
  const missing = values.filter((v) => !byValue.has(v))
  if (missing.length) {
    const created = await productModule.createProductTags(
      missing.map((value) => ({ value }))
    )
    for (const t of created) byValue.set(t.value, t.id)
  }
  return values.map((v) => ({ id: byValue.get(v)! }))
}

export default async function seedOjongPs5BagFortnite({
  container,
}: ExecArgs) {
  const query = container.resolve("query") as any
  const logger = container.resolve("logger") as any

  const { data: sellers } = await query.graph({
    entity: "seller",
    fields: ["id"],
    filters: { email: SELLER_EMAIL },
  })
  const seller = sellers[0]
  if (!seller) throw new Error("Ojong Playstation seller not found")

  const { data: members } = await query.graph({
    entity: "member",
    fields: ["id"],
    filters: { email: SELLER_EMAIL },
  })
  const memberId = members[0].id

  const { data: locs } = await query.graph({
    entity: "stock_location",
    fields: ["id"],
    filters: { name: "Ojong Playstation Shop" },
  })
  const stockLocation = locs[0]
  if (!stockLocation)
    throw new Error("Ojong Playstation stock location not found")

  const { data: profiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
    filters: {},
  })
  const shippingProfileId = profiles[0].id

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
          { name, handle, is_active: true, parent_category_id: parentId },
        ],
      },
    })
    return result[0].id
  }

  const gamingId = await ensureCategory(
    "Electronics & Gaming",
    "electronics-gaming"
  )
  const accessoriesId = await ensureCategory(
    "Gaming Accessories",
    "gaming-accessories",
    gamingId
  )

  const loadAttributes = async () => {
    const { data } = await query.graph({
      entity: "product_attribute",
      fields: ["id", "handle", "values.id", "values.name"],
      filters: { product_id: null },
    })
    return new Map((data as any[]).map((a: any) => [a.handle, a]))
  }

  const attrByHandle = await loadAttributes()
  const conditionAttr = attrByHandle.get("condition")

  const valueId = (attr: any, name: string) =>
    attr.values.find((v: any) => v.name === name)?.id

  const handle = "ojong-playx-ps5-slim-backpack-fortnite"
  const { data: existing } = await query.graph({
    entity: "product",
    fields: ["id"],
    filters: { handle },
  })
  if (existing[0]) {
    await updateProductsWorkflow(container).run({
      input: {
        products: [
          {
            id: existing[0].id,
            thumbnail: BAG_IMAGES[0],
            images: BAG_IMAGES.map((url) => ({ url })),
            tags: await ensureTagIds(container, BAG_TAGS),
          },
        ],
      },
    } as any)
    logger.info(`Product already exists, images+tags updated: ${existing[0].id}`)
    return
  }

  const { result: products } = await createProductsWorkflow(container).run({
    input: {
      created_by: memberId,
      products: [
        {
          title: BAG_TITLE,
          handle,
          subtitle: BAG_SUBTITLE,
          description: BAG_DESCRIPTION,
          status: "published",
          category_ids: [accessoriesId],
          thumbnail: BAG_IMAGES[0],
          images: BAG_IMAGES.map((url) => ({ url })),
          attributes: conditionAttr
            ? [
                {
                  id: conditionAttr.id,
                  value_ids: [valueId(conditionAttr, "New")].filter(Boolean),
                },
              ]
            : [],
          variants: [
            {
              title: "Fortnite Battle Bus Edition",
              sku: "OJONG-PLAYX-PS5BAG-FN",
              options: conditionAttr ? { Condition: "New" } : {},
            },
          ],
          seller_ids: [seller.id],
          tags: await ensureTagIds(container, BAG_TAGS),
          metadata: BAG_METADATA,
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
    sku: `OFFER-OJONG-${v.sku}`,
    variant_id: v.id,
    shipping_profile_id: shippingProfileId,
    inventory_items: [
      {
        sku: `OFFER-OJONG-${v.sku}`,
        stock_levels: [
          { location_id: stockLocation.id, stocked_quantity: 10 },
        ],
      },
    ],
    prices: [{ amount: PRICE, currency_code: "xaf" }],
  }))

  await createOffersWorkflow(container).run({ input: { offers } })
  logger.info(
    `Product seeded: ${product.id} (${handle}), ${offers.length} offers`
  )
}
