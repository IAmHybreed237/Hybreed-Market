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
  WIG_DESCRIPTION,
  WIG_IMAGES,
  WIG_LENGTHS,
  WIG_METADATA,
  WIG_SUBTITLE,
  WIG_TAGS,
  WIG_TITLE,
} from "./noellys-99j-wig-content"

const SELLER_EMAIL = "noellys@hybreed.dev"
const WIG_COLOR = "Burgundy"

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

export default async function seedNoellys99jWig({ container }: ExecArgs) {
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
  const wigsId = await ensureCategory(
    "Wigs & Extensions",
    "wigs-extensions",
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
  const colorAttr = attrByHandle.get("color")
  const capSizeAttr = attrByHandle.get("cap-size")

  let lengthAttr = attrByHandle.get("length")
  if (!lengthAttr) {
    await createProductAttributesWorkflow(container).run({
      input: {
        attributes: [
          {
            name: "Length",
            handle: "length",
            type: AttributeType.MULTI_SELECT,
            is_variant_axis: true,
            is_filterable: true,
            rank: 12,
            values: WIG_LENGTHS.map((l, i) => ({ name: l.name, rank: i })),
          },
        ],
      },
    })
    attrByHandle = await loadAttributes()
    lengthAttr = attrByHandle.get("length")
  } else {
    const missing = WIG_LENGTHS.filter(
      (l) => !lengthAttr.values.find((v: any) => v.name === l.name)
    )
    if (missing.length) {
      await createProductAttributeValuesWorkflow(container).run({
        input: {
          attribute_id: lengthAttr.id,
          values: missing.map((l, i) => ({
            name: l.name,
            rank: lengthAttr.values.length + i,
          })),
        },
      })
      attrByHandle = await loadAttributes()
      lengthAttr = attrByHandle.get("length")
    }
  }

  const valueId = (attr: any, name: string) =>
    attr.values.find((v: any) => v.name === name)?.id

  const handle = "noellys-99j-bone-straight-wig"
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
            thumbnail: WIG_IMAGES[0],
            images: WIG_IMAGES.map((url) => ({ url })),
            tags: await ensureTagIds(container, WIG_TAGS),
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
          title: WIG_TITLE,
          handle,
          subtitle: WIG_SUBTITLE,
          description: WIG_DESCRIPTION,
          status: "published",
          category_ids: [wigsId],
          thumbnail: WIG_IMAGES[0],
          images: WIG_IMAGES.map((url) => ({ url })),
          attributes: [
            ...(colorAttr
              ? [
                  {
                    id: colorAttr.id,
                    value_ids: [valueId(colorAttr, WIG_COLOR)].filter(
                      Boolean
                    ),
                  },
                ]
              : []),
            {
              id: lengthAttr.id,
              value_ids: WIG_LENGTHS.map((l) =>
                valueId(lengthAttr, l.name)
              ).filter(Boolean),
            },
            ...(capSizeAttr
              ? [
                  {
                    id: capSizeAttr.id,
                    value_ids: [valueId(capSizeAttr, "One Size")].filter(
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
          variants: WIG_LENGTHS.map((l) => ({
            title: `${WIG_COLOR} / ${l.name}`,
            sku: `NOELLYS-99J-WIG-${l.name.replace('"', "IN")}`,
            options: {
              ...(colorAttr ? { Color: WIG_COLOR } : {}),
              Length: l.name,
              ...(capSizeAttr ? { "Cap Size": "One Size" } : {}),
              ...(conditionAttr ? { Condition: "New" } : {}),
            },
          })),
          seller_ids: [seller.id],
          tags: await ensureTagIds(container, WIG_TAGS),
          metadata: WIG_METADATA,
        },
      ],
    } as any,
  })
  const product = products[0]

  const { data: prod } = await query.graph({
    entity: "product",
    fields: ["id", "variants.id", "variants.sku", "variants.title"],
    filters: { id: product.id },
  })
  const variants = (prod[0] as any).variants as {
    id: string
    sku: string
    title: string
  }[]

  const offers: CreateOfferDTO[] = variants.map((v) => {
    const length = WIG_LENGTHS.find((l) => v.title.endsWith(l.name))!
    return {
      seller_id: seller.id,
      created_by: memberId,
      sku: `OFFER-NOELLYS-${v.sku}`,
      variant_id: v.id,
      shipping_profile_id: shippingProfileId,
      inventory_items: [
        {
          sku: `OFFER-NOELLYS-${v.sku}`,
          stock_levels: [
            { location_id: stockLocation.id, stocked_quantity: 8 },
          ],
        },
      ],
      prices: [{ amount: length.price, currency_code: "xaf" }],
    }
  })

  await createOffersWorkflow(container).run({ input: { offers } })
  logger.info(
    `Product seeded: ${product.id} (${handle}), ${offers.length} offers`
  )
}
