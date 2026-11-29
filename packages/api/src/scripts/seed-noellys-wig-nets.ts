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
  NETS_DESCRIPTION,
  NETS_IMAGES,
  NETS_METADATA,
  NETS_SUBTITLE,
  NETS_TAGS,
  NETS_TITLE,
} from "./noellys-wig-nets-content"

const SELLER_EMAIL = "noellys@hybreed.dev"
const PRICE = 500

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

export default async function seedNoellysWigNets({ container }: ExecArgs) {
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

  const beautyId = await ensureCategory("Beauty & Hair", "beauty-hair")
  const womenId = await ensureCategory("Women", "women", beautyId)
  const accessoriesId = await ensureCategory(
    "Hair Accessories",
    "hair-accessories",
    womenId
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
  const colorAttr = attrByHandle.get("color")

  const valueId = (attr: any, name: string) =>
    attr.values.find((v: any) => v.name === name)?.id

  const handle = "noellys-invisible-wig-nets"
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
            thumbnail: NETS_IMAGES[0],
            images: NETS_IMAGES.map((url) => ({ url })),
            tags: await ensureTagIds(container, NETS_TAGS),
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
          title: NETS_TITLE,
          handle,
          subtitle: NETS_SUBTITLE,
          description: NETS_DESCRIPTION,
          status: "published",
          category_ids: [accessoriesId],
          thumbnail: NETS_IMAGES[0],
          images: NETS_IMAGES.map((url) => ({ url })),
          attributes: [
            ...(colorAttr
              ? [
                  {
                    id: colorAttr.id,
                    value_ids: [valueId(colorAttr, "Natural Black")].filter(
                      Boolean
                    ),
                  },
                ]
              : []),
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
              title: "1 Bundle (~20–50 Nets)",
              sku: "NOELLYS-WIG-NETS-BUNDLE",
              options: {
                ...(colorAttr ? { Color: "Natural Black" } : {}),
                ...(conditionAttr ? { Condition: "New" } : {}),
              },
            },
          ],
          seller_ids: [seller.id],
          tags: await ensureTagIds(container, NETS_TAGS),
          metadata: NETS_METADATA,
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
          { location_id: stockLocation.id, stocked_quantity: 40 },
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
