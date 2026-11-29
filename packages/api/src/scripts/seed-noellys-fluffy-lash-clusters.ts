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
  LASH_CLUSTERS_DESCRIPTION,
  LASH_CLUSTERS_IMAGES,
  LASH_CLUSTERS_METADATA,
  LASH_CLUSTERS_SUBTITLE,
  LASH_CLUSTERS_TAGS,
  LASH_CLUSTERS_TITLE,
} from "./noellys-fluffy-lash-clusters-content"

const SELLER_EMAIL = "noellys@hybreed.dev"
// 2,000 XAF each — drops to 1,800 XAF each on orders of 3+.
const UNIT_PRICE = 2000
const BULK_PRICE = 1800
const BULK_MIN_QTY = 3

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

export default async function seedNoellysFluffyLashClusters({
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

  const { data: cats } = await query.graph({
    entity: "product_category",
    fields: ["id"],
    filters: { handle: "false-eyelashes" },
  })
  let catId = cats[0]?.id
  if (!catId) {
    const { result } = await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: [
          {
            name: "False Eyelashes",
            handle: "false-eyelashes",
            is_active: true,
          },
        ],
      },
    })
    catId = result[0].id
  }

  const { data: attrs } = await query.graph({
    entity: "product_attribute",
    fields: ["id", "handle", "values.id", "values.name"],
    filters: { product_id: null },
  })
  const attrByHandle = new Map(
    (attrs as any[]).map((a: any) => [a.handle, a])
  )
  const conditionAttr = attrByHandle.get("condition")
  const valueId = (attr: any, name: string) =>
    attr.values.find((v: any) => v.name === name)?.id

  const handle = "noellys-fluffy-lash-clusters"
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
            thumbnail: LASH_CLUSTERS_IMAGES[0],
            images: LASH_CLUSTERS_IMAGES.map((url) => ({ url })),
            tags: await ensureTagIds(container, LASH_CLUSTERS_TAGS),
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
          title: LASH_CLUSTERS_TITLE,
          handle,
          subtitle: LASH_CLUSTERS_SUBTITLE,
          description: LASH_CLUSTERS_DESCRIPTION,
          status: "published",
          category_ids: [catId],
          thumbnail: LASH_CLUSTERS_IMAGES[0],
          images: LASH_CLUSTERS_IMAGES.map((url) => ({ url })),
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
              title: "1 Tray (10 Rows)",
              sku: "NOELLYS-LASHCLU-TRAY",
              options: {
                ...(conditionAttr ? { Condition: "New" } : {}),
              },
            },
          ],
          seller_ids: [seller.id],
          tags: await ensureTagIds(container, LASH_CLUSTERS_TAGS),
          metadata: LASH_CLUSTERS_METADATA,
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
          { location_id: stockLocation.id, stocked_quantity: 50 },
        ],
      },
    ],
    prices: [
      {
        amount: UNIT_PRICE,
        currency_code: "xaf",
        min_quantity: 1,
        max_quantity: BULK_MIN_QTY - 1,
      },
      {
        amount: BULK_PRICE,
        currency_code: "xaf",
        min_quantity: BULK_MIN_QTY,
      },
    ],
  }))

  await createOffersWorkflow(container).run({ input: { offers } })
  logger.info(
    `Product seeded: ${product.id} (${handle}), ${offers.length} offers`
  )
}
