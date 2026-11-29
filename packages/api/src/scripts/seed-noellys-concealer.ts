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
  CONCEALER_DESCRIPTION,
  CONCEALER_IMAGES,
  CONCEALER_METADATA,
  CONCEALER_SHADES,
  CONCEALER_SUBTITLE,
  CONCEALER_TAGS,
  CONCEALER_TITLE,
} from "./noellys-concealer-content"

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

export default async function seedNoellysConcealer({ container }: ExecArgs) {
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
  const makeupId = await ensureCategory("Makeup", "makeup", womenId)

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

  let colorAttr = attrByHandle.get("color")
  if (!colorAttr) {
    await createProductAttributesWorkflow(container).run({
      input: {
        attributes: [
          {
            name: "Color",
            handle: "color",
            type: AttributeType.MULTI_SELECT,
            is_variant_axis: true,
            is_filterable: true,
            rank: 1,
            values: CONCEALER_SHADES.map((name, i) => ({ name, rank: i })),
          },
        ],
      },
    })
    attrByHandle = await loadAttributes()
    colorAttr = attrByHandle.get("color")
  } else {
    const missing = CONCEALER_SHADES.filter(
      (s) => !colorAttr.values.find((v: any) => v.name === s)
    )
    if (missing.length) {
      await createProductAttributeValuesWorkflow(container).run({
        input: {
          attribute_id: colorAttr.id,
          values: missing.map((name, i) => ({
            name,
            rank: colorAttr.values.length + i,
          })),
        },
      })
      attrByHandle = await loadAttributes()
      colorAttr = attrByHandle.get("color")
    }
  }

  const valueId = (attr: any, name: string) =>
    attr.values.find((v: any) => v.name === name)?.id

  const handle = "noellys-rro-conceal-hd"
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
            thumbnail: CONCEALER_IMAGES[0],
            images: CONCEALER_IMAGES.map((url) => ({ url })),
            tags: await ensureTagIds(container, CONCEALER_TAGS),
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
          title: CONCEALER_TITLE,
          handle,
          subtitle: CONCEALER_SUBTITLE,
          description: CONCEALER_DESCRIPTION,
          status: "published",
          category_ids: [makeupId],
          thumbnail: CONCEALER_IMAGES[0],
          images: CONCEALER_IMAGES.map((url) => ({ url })),
          attributes: [
            {
              id: colorAttr.id,
              value_ids: CONCEALER_SHADES.map((s) =>
                valueId(colorAttr, s)
              ).filter(Boolean),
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
          variants: CONCEALER_SHADES.map((s, i) => ({
            title: s,
            sku: `NOELLYS-CONCEAL-S${String(i + 1).padStart(2, "0")}`,
            options: {
              Color: s,
              ...(conditionAttr ? { Condition: "New" } : {}),
            },
          })),
          seller_ids: [seller.id],
          tags: await ensureTagIds(container, CONCEALER_TAGS),
          metadata: CONCEALER_METADATA,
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
