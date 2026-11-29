import { ExecArgs } from "@medusajs/framework/types"
import type { CreateOfferDTO } from "@mercurjs/types"
import {
  createOffersWorkflow,
  createProductAttributeValuesWorkflow,
  createProductAttributesWorkflow,
  createProductsWorkflow,
} from "@mercurjs/core/workflows"
import { AttributeType } from "@mercurjs/types"
import {
  createProductCategoriesWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows"
import { Modules } from "@medusajs/framework/utils"

import {
  WAX_DESCRIPTION,
  WAX_IMAGES,
  WAX_METADATA,
  WAX_SUBTITLE,
  WAX_TAGS,
  WAX_TITLE,
  WAX_VARIANTS,
} from "./noellys-la-fresh-wax-content"

const SELLER_EMAIL = "noellys@hybreed.dev"
const PRICE = 1500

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

export default async function seedNoellysLaFreshWax({ container }: ExecArgs) {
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
  const stylingId = await ensureCategory(
    "Hair Styling",
    "hair-styling",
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

  let attrByHandle = await loadAttributes()
  const conditionAttr = attrByHandle.get("condition")

  let variantAttr = attrByHandle.get("variant")
  if (!variantAttr) {
    await createProductAttributesWorkflow(container).run({
      input: {
        attributes: [
          {
            name: "Variant",
            handle: "variant",
            type: AttributeType.MULTI_SELECT,
            is_variant_axis: true,
            is_filterable: true,
            rank: 13,
            values: WAX_VARIANTS.map((v, i) => ({ name: v.name, rank: i })),
          },
        ],
      },
    })
    attrByHandle = await loadAttributes()
    variantAttr = attrByHandle.get("variant")
  } else {
    const missing = WAX_VARIANTS.filter(
      (v) => !variantAttr.values.find((val: any) => val.name === v.name)
    )
    if (missing.length) {
      await createProductAttributeValuesWorkflow(container).run({
        input: {
          attribute_id: variantAttr.id,
          values: missing.map((v, i) => ({
            name: v.name,
            rank: variantAttr.values.length + i,
          })),
        },
      })
      attrByHandle = await loadAttributes()
      variantAttr = attrByHandle.get("variant")
    }
  }

  const valueId = (attr: any, name: string) =>
    attr.values.find((v: any) => v.name === name)?.id

  const handle = "noellys-la-fresh-hair-wax-300ml"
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
            title: WAX_TITLE,
            subtitle: WAX_SUBTITLE,
            description: WAX_DESCRIPTION,
            thumbnail: WAX_IMAGES[0],
            images: WAX_IMAGES.map((url) => ({ url })),
            tags: await ensureTagIds(container, WAX_TAGS),
            metadata: WAX_METADATA,
          },
        ],
      },
    } as any)
    logger.info(`Product already exists, fields updated: ${existing[0].id}`)
    return
  }

  const { result: products } = await createProductsWorkflow(container).run({
    input: {
      created_by: memberId,
      products: [
        {
          title: WAX_TITLE,
          handle,
          subtitle: WAX_SUBTITLE,
          description: WAX_DESCRIPTION,
          status: "published",
          category_ids: [stylingId],
          thumbnail: WAX_IMAGES[0],
          images: WAX_IMAGES.map((url) => ({ url })),
          attributes: [
            {
              id: variantAttr.id,
              value_ids: WAX_VARIANTS.map((v) =>
                valueId(variantAttr, v.name)
              ).filter(Boolean),
            },
            ...(conditionAttr
              ? [
                  {
                    id: conditionAttr.id,
                    value_ids: [valueId(conditionAttr, "New")].filter(Boolean),
                  },
                ]
              : []),
          ],
          variants: WAX_VARIANTS.map((v) => ({
            title: v.name,
            sku: v.sku,
            options: {
              Variant: v.name,
              ...(conditionAttr ? { Condition: "New" } : {}),
            },
          })),
          seller_ids: [seller.id],
          tags: await ensureTagIds(container, WAX_TAGS),
          metadata: WAX_METADATA,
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
          { location_id: stockLocation.id, stocked_quantity: 20 },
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
