// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import type { CreateOfferDTO } from "@mercurjs/types"
import {
  createOffersWorkflow,
  createProductAttributeValuesWorkflow,
  createProductAttributesWorkflow,
  createProductsWorkflow,
} from "@mercurjs/core/workflows"
import { AttributeType } from "@mercurjs/types"

/**
 * POST /admin/catalog-products
 * One-shot product creation replicating the seed-script pattern:
 * catalog product (seller-linked, options/variants, metadata) + one offer
 * per variant (XAF price + stock at the seller's location). Without the
 * offer the product is invisible in the app — that is precisely the gap
 * the built-in Products UI leaves open.
 *
 * Body:
 *   seller_id     — required, the shop this product belongs to
 *   title         — required
 *   subtitle, description, handle — optional (handle auto-slugged)
 *   category_ids  — optional string[]
 *   images        — optional string[] of uploaded paths; first = thumbnail
 *   metadata      — optional record (brand, condition, specs…)
 *   options       — optional [{ title, values: string[] }] — variant axes
 *   variants      — required, non-empty:
 *     [{ title, sku?, options: {axis: value}, price: number XAF, stock: number }]
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body ?? {}) as any
  const query = req.scope.resolve("query") as any

  // ---- validate ----
  if (!body.seller_id || typeof body.seller_id !== "string") {
    res.status(400).json({ message: "seller_id is required" })
    return
  }
  if (!body.title?.trim()) {
    res.status(400).json({ message: "title is required" })
    return
  }
  const variants = Array.isArray(body.variants) ? body.variants : []
  if (variants.length === 0) {
    res.status(400).json({ message: "At least one variant is required" })
    return
  }
  for (const [i, v] of variants.entries()) {
    if (!v.title?.trim()) {
      res.status(400).json({ message: `Variant ${i + 1}: title is required` })
      return
    }
    const price = Number(v.price)
    if (!Number.isFinite(price) || price <= 0) {
      res.status(400).json({
        message: `Variant ${i + 1}: price must be a positive XAF amount`,
      })
      return
    }
    const stock = Number(v.stock)
    if (!Number.isInteger(stock) || stock < 0) {
      res.status(400).json({
        message: `Variant ${i + 1}: stock must be a non-negative integer`,
      })
      return
    }
  }

  const options = Array.isArray(body.options) ? body.options : []
  for (const o of options) {
    if (!o.title?.trim() || !Array.isArray(o.values) || o.values.length === 0) {
      res.status(400).json({
        message: "Every option needs a title and at least one value",
      })
      return
    }
  }

  // ---- resolve seller, member, stock location, shipping profile ----
  const { data: sellers } = await query.graph({
    entity: "seller",
    fields: ["id", "email", "name", "stock_locations.id"],
    filters: { id: body.seller_id },
  })
  const seller = sellers?.[0]
  if (!seller) {
    res.status(404).json({ message: "Seller not found" })
    return
  }
  const stockLocationId = seller.stock_locations?.[0]?.id
  if (!stockLocationId) {
    res.status(400).json({
      message: `Seller "${seller.name ?? seller.email}" has no stock location — their account setup is incomplete`,
    })
    return
  }

  const { data: members } = await query.graph({
    entity: "member",
    fields: ["id"],
    filters: { email: seller.email },
  })
  const memberId = members?.[0]?.id
  if (!memberId) {
    res.status(400).json({
      message: `No member account found for ${seller.email} — the seller login is missing`,
    })
    return
  }

  const { data: profiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
    filters: {},
  })
  const shippingProfileId = profiles?.[0]?.id
  if (!shippingProfileId) {
    res.status(400).json({ message: "No shipping profile configured" })
    return
  }

  const handle =
    body.handle?.trim() ||
    body.title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 80)

  // uniqueness — a duplicate handle would fail deep inside the workflow
  const { data: existing } = await query.graph({
    entity: "product",
    fields: ["id"],
    filters: { handle },
  })
  if (existing?.[0]) {
    res.status(409).json({
      message: `A product with handle "${handle}" already exists — pass a different handle or change the title`,
    })
    return
  }

  const images = Array.isArray(body.images)
    ? body.images.filter((u: unknown) => typeof u === "string" && u)
    : []

  // ---- variant axes run through mercur's global attribute system ----
  // The create workflow hard-replaces any inline options with a placeholder
  // and derives real product options from attached multi-select variant-axis
  // attributes — the same pattern every seed script follows. So each admin
  // axis must exist as a global attribute (created if missing) with all its
  // values (created if missing), then be attached by id.
  const slug = (t: string) =>
    t.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")

  const loadAttributes = async () => {
    const { data } = await query.graph({
      entity: "product_attribute",
      fields: ["id", "handle", "name", "values.id", "values.name"],
      filters: { product_id: null },
    })
    return new Map((data as any[]).map((a: any) => [a.handle, a]))
  }

  let attributes: { id: string; value_ids: string[] }[] = []
  if (options.length > 0) {
    try {
      let attrByHandle = await loadAttributes()
      for (const axis of options) {
        const name = axis.title.trim()
        const values = axis.values.map((v: string) => v.trim()).filter(Boolean)
        const handle2 = slug(name)
        let attr = attrByHandle.get(handle2)
        if (!attr) {
          await createProductAttributesWorkflow(req.scope).run({
            input: {
              attributes: [
                {
                  name,
                  handle: handle2,
                  type: AttributeType.MULTI_SELECT,
                  is_variant_axis: true,
                  is_filterable: true,
                  rank: 10,
                  values: values.map((v: string, i: number) => ({ name: v, rank: i })),
                },
              ],
            } as any,
          })
          attrByHandle = await loadAttributes()
          attr = attrByHandle.get(handle2)
        } else {
          const missing = values.filter(
            (v: string) => !(attr.values ?? []).find((x: any) => x.name === v),
          )
          if (missing.length) {
            await createProductAttributeValuesWorkflow(req.scope).run({
              input: {
                attribute_id: attr.id,
                values: missing.map((v: string, i: number) => ({
                  name: v,
                  rank: (attr.values?.length ?? 0) + i,
                })),
              } as any,
            })
            attrByHandle = await loadAttributes()
            attr = attrByHandle.get(handle2)
          }
        }
        if (!attr) {
          res.status(500).json({ message: `Failed to prepare attribute "${name}"` })
          return
        }
        const valueIds = values
          .map((v: string) => (attr.values ?? []).find((x: any) => x.name === v)?.id)
          .filter(Boolean)
        attributes.push({ id: attr.id, value_ids: valueIds })
      }
    } catch (err) {
      res.status(500).json({
        message: `Attribute preparation failed: ${(err as Error)?.message ?? "unknown error"}`,
      })
      return
    }
  }

  // ---- create the catalog product ----
  let product: any
  try {
    const { result: products } = await createProductsWorkflow(
      req.scope,
    ).run({
      input: {
        created_by: memberId,
        products: [
          {
            title: body.title.trim(),
            handle,
            subtitle: body.subtitle?.trim() || undefined,
            description: body.description?.trim() || undefined,
            status: "published",
            category_ids: Array.isArray(body.category_ids)
              ? body.category_ids.filter(Boolean)
              : [],
            thumbnail: images[0],
            images: images.map((url: string) => ({ url })),
            attributes,
            variants: variants.map((v: any) => ({
              title: v.title.trim(),
              sku: v.sku?.trim() || undefined,
              options: v.options && typeof v.options === "object" ? v.options : {},
            })),
            seller_ids: [seller.id],
            metadata:
              body.metadata && typeof body.metadata === "object"
                ? body.metadata
                : {},
          },
        ],
      } as any,
    })
    product = products[0]
  } catch (err) {
    res.status(500).json({
      message: `Product creation failed: ${(err as Error)?.message ?? "unknown error"}`,
    })
    return
  }

  // ---- create one offer per variant (price + stock = actually sellable) ----
  try {
    const { data: prod } = await query.graph({
      entity: "product",
      fields: ["id", "variants.id", "variants.sku", "variants.title"],
      filters: { id: product.id },
    })
    const created = (prod[0] as any)?.variants as {
      id: string
      sku: string
      title: string
    }[]

    const offers: CreateOfferDTO[] = variants.map((v: any, i: number) => {
      const cv = created[i]
      // fallback must be unique across the whole catalog — the variant id is
      // the only value that guarantees it (inventory item skus are global)
      const sku = v.sku?.trim() || cv?.sku || cv?.id || `V${i + 1}-${Date.now()}`
      return {
        seller_id: seller.id,
        created_by: memberId,
        sku: `OFFER-${sku}`,
        variant_id: cv.id,
        shipping_profile_id: shippingProfileId,
        inventory_items: [
          {
            sku: `OFFER-${sku}`,
            stock_levels: [
              {
                location_id: stockLocationId,
                stocked_quantity: Number(v.stock),
              },
            ],
          },
        ],
        prices: [{ amount: Number(v.price), currency_code: "xaf" }],
      }
    })

    await createOffersWorkflow(req.scope).run({ input: { offers } })
  } catch (err) {
    res.status(500).json({
      message: `Product was created but offer creation failed — the product exists without price/stock. Fix manually or delete it. Error: ${(err as Error)?.message ?? "unknown"}`,
      product_id: product.id,
    })
    return
  }

  res.json({ product_id: product.id, handle })
}
