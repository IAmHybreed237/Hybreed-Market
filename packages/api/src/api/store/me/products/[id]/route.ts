// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SELLER_APPLICATION_MODULE } from "../../../../../modules/seller-application/service"
import { notify } from "../../../../../lib/notify"
import { sendPush } from "../../../../../lib/push"
import {
  checkCompare,
  manualCompare,
  autoCompare,
  activeSaleEnd,
  realHigh,
  withHistory,
  bigChange,
  DAY,
  type PriceMeta,
  type GuardError,
  type GuardCfg,
} from "../../../../../lib/price-guard"
import { loadPlatformConfig } from "../../../../../lib/platform-config"

/**
 * The seller's own product detail + instant edits for the mobile app.
 *
 * GET   /store/me/products/:id — product with variants, prices, stock flags
 * PATCH /store/me/products/:id — { hidden?, variants?: [{ id, in_stock?, price? }] }
 *
 * Every call verifies the product is linked to the caller's shop through
 * the product_seller link table — a seller can only touch their own items.
 */

async function resolveSellerId(req: MedusaRequest): Promise<string | null> {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) return null
  const appService = req.scope.resolve(SELLER_APPLICATION_MODULE)
  const customerModule = req.scope.resolve("customer") as any
  const [customer] = await customerModule.listCustomers({ id: customerId })
  const applications = await appService.listSellerApplications(
    { customer_id: customerId },
    { order: { created_at: "DESC" }, take: 1 }
  )
  return (
    applications?.[0]?.seller_id ??
    (customer?.metadata?.seller_id as string | undefined) ??
    null
  )
}

async function ownsProduct(
  req: MedusaRequest,
  sellerId: string,
  productId: string
): Promise<boolean> {
  const query = req.scope.resolve("query") as any
  const { data: links } = await query.graph({
    entity: "product_seller",
    fields: ["product_id"],
    filters: { seller_id: sellerId, product_id: productId },
  })
  return (links?.length ?? 0) > 0
}

async function fetchDetail(req: MedusaRequest, productId: string) {
  const query = req.scope.resolve("query") as any
  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "description",
      "handle",
      "thumbnail",
      "status",
      "images.url",
      "variants.id",
      "variants.title",
      "variants.sku",
      "variants.manage_inventory",
      "variants.metadata",
      "variants.options.value",
    ],
    filters: { id: productId },
  })
  const p = (products ?? [])[0] as any
  if (!p) return null

  const variants = (p.variants ?? []) as any[]
  const variantIds = variants.map((v) => v.id)

  // prices: variant -> price_set -> price (xaf)
  const priceByVariant = new Map<string, number | null>()
  if (variantIds.length) {
    const { data: links } = await query.graph({
      entity: "product_variant_price_set",
      fields: ["variant_id", "price_set_id"],
      filters: { variant_id: variantIds },
    })
    const setIds = [
      ...new Set(((links ?? []) as any[]).map((l) => l.price_set_id)),
    ]
    if (setIds.length) {
      const { data: prices } = await query.graph({
        entity: "price",
        fields: ["id", "amount", "currency_code", "price_set_id"],
        filters: { price_set_id: setIds, currency_code: "xaf" },
      })
      const amountBySet = new Map<string, number>()
      for (const pr of (prices ?? []) as any[]) {
        amountBySet.set(pr.price_set_id, Number(pr.amount))
      }
      for (const l of links ?? []) {
        priceByVariant.set(l.variant_id, amountBySet.get(l.price_set_id) ?? null)
      }
    }
  }

  // stock: variant -> inventory item -> level (any location)
  const inStockByVariant = new Map<string, boolean>()
  if (variantIds.length) {
    const { data: invLinks } = await query.graph({
      entity: "product_variant_inventory_item",
      fields: ["variant_id", "inventory_item_id"],
      filters: { variant_id: variantIds },
    })
    const itemIds = [
      ...new Set(((invLinks ?? []) as any[]).map((l) => l.inventory_item_id)),
    ]
    const qtyByItem = new Map<string, number>()
    if (itemIds.length) {
      const { data: levels } = await query.graph({
        entity: "inventory_level",
        fields: ["inventory_item_id", "stocked_quantity"],
        filters: { inventory_item_id: itemIds },
      })
      for (const lv of (levels ?? []) as any[]) {
        qtyByItem.set(
          lv.inventory_item_id,
          (qtyByItem.get(lv.inventory_item_id) ?? 0) +
            Number(lv.stocked_quantity ?? 0)
        )
      }
    }
    const itemByVariant = new Map<string, string>()
    for (const l of invLinks ?? []) itemByVariant.set(l.variant_id, l.inventory_item_id)
    for (const v of variants) {
      if (!v.manage_inventory) {
        inStockByVariant.set(v.id, true) // untracked = always available
      } else {
        const itemId = itemByVariant.get(v.id)
        inStockByVariant.set(
          v.id,
          itemId ? (qtyByItem.get(itemId) ?? 0) > 0 : false
        )
      }
    }
  }

  // quantity: what the storefront actually sees — the OFFER inventory
  // item levels summed across locations. Untracked variants report null.
  const qtyByVariant = new Map<string, number | null>()
  if (variantIds.length) {
    const { data: offers } = await query.graph({
      entity: "offer",
      fields: ["id", "variant_id"],
      filters: { variant_id: variantIds },
    })
    const offerIds = [...new Set(((offers ?? []) as any[]).map((o) => o.id))]
    const variantByOffer = new Map<string, string>()
    for (const o of offers ?? []) variantByOffer.set(o.id, o.variant_id)
    if (offerIds.length) {
      const { data: oLinks } = await query.graph({
        entity: "offer_inventory_item",
        fields: ["offer_id", "inventory_item_id"],
        filters: { offer_id: offerIds },
      })
      const itemIds = [
        ...new Set(((oLinks ?? []) as any[]).map((l) => l.inventory_item_id)),
      ]
      const qtyByItem = new Map<string, number>()
      if (itemIds.length) {
        const { data: levels } = await query.graph({
          entity: "inventory_level",
          fields: ["inventory_item_id", "stocked_quantity"],
          filters: { inventory_item_id: itemIds },
        })
        for (const lv of (levels ?? []) as any[]) {
          qtyByItem.set(
            lv.inventory_item_id,
            (qtyByItem.get(lv.inventory_item_id) ?? 0) +
              Number(lv.stocked_quantity ?? 0)
          )
        }
      }
      for (const l of (oLinks ?? []) as any[]) {
        const vid = variantByOffer.get(l.offer_id)
        if (!vid) continue
        const q = qtyByItem.get(l.inventory_item_id) ?? 0
        qtyByVariant.set(vid, Math.max(qtyByVariant.get(vid) ?? 0, q))
      }
    }
  }

  return {
    id: p.id,
    title: p.title,
    description: p.description,
    handle: p.handle,
    thumbnail: p.thumbnail ?? p.images?.[0]?.url ?? null,
    status: p.status,
    hidden: p.status !== "published",
    variants: variants.map((v) => {
      const rawQty = qtyByVariant.get(v.id)
      // the seeded "infinite" baseline is not a real count — report
      // untracked variants as null so the app can offer to set one
      const tracked =
        v.manage_inventory && rawQty != null && rawQty < 999999
          ? Math.round(rawQty)
          : null
      const now = Date.now()
      const meta = (v.metadata ?? {}) as PriceMeta
      const metaCompare = manualCompare(meta, now)
      const autoCmp = autoCompare(meta, now)
      const compareAt = metaCompare > 0 ? metaCompare : autoCmp
      return {
        id: v.id,
        title: v.title,
        sku: v.sku,
        options: (v.options ?? []).map((o: any) => o.value).filter(Boolean),
        price: priceByVariant.get(v.id) ?? null,
        in_stock: inStockByVariant.get(v.id) ?? true,
        manage_inventory: !!v.manage_inventory,
        quantity: tracked,
        compare_at: compareAt > 0 ? compareAt : null,
        compare_at_auto: metaCompare <= 0 && autoCmp > 0,
        compare_at_until:
          metaCompare > 0 && Number(meta.compare_at_until ?? 0) > now
            ? Number(meta.compare_at_until)
            : metaCompare <= 0 && autoCmp > 0
              ? Number(meta.auto_compare_at_until ?? 0)
              : null,
        sale_ends_at: activeSaleEnd(meta, now) || null,
      }
    }),
  }
}

/**
 * Price-drop alerts: when the seller lowers a price by 5%+, everyone who
 * wishlisted the product gets an in-app notification + push. Throttled to
 * one alert per product per week so price fiddling can't spam buyers.
 */
async function maybeSendPriceDropAlert(
  req: MedusaRequest,
  product: { id: string; title: string; handle: string },
  oldPrice: number,
  newPrice: number,
  dropRatio = 1.05
) {
  if (!(oldPrice > 0) || !(newPrice > 0) || newPrice >= oldPrice / dropRatio)
    return

  const productService = req.scope.resolve("product") as any
  const [prod] = await productService.listProducts({ id: product.id })
  if (!prod || prod.status !== "published") return
  const lastAlert = Number(prod.metadata?.last_price_drop_alert ?? 0)
  if (Date.now() - lastAlert < 7 * 24 * 60 * 60 * 1000) return

  const query = req.scope.resolve("query") as any
  const { data: wishlists } = await query.graph({
    entity: "wishlist",
    fields: ["id", "products.id"],
  })
  const wishlistIds = ((wishlists ?? []) as any[])
    .filter((w) => (w.products ?? []).some((p: any) => p.id === product.id))
    .map((w) => w.id)
  if (!wishlistIds.length) return

  // wishlist -> customer through the link table
  const customerIds = new Set<string>()
  for (const wid of wishlistIds) {
    const { data: rows } = await query.graph({
      entity: "wishlist",
      fields: ["id", "customer.id"],
      filters: { id: wid },
    })
    const cid = (rows ?? [])[0]?.customer?.id
    if (cid) customerIds.add(cid)
  }
  if (!customerIds.size) return

  await productService.updateProducts(product.id, {
    metadata: { ...(prod.metadata ?? {}), last_price_drop_alert: Date.now() },
  })

  const fmt = (n: number) => `${Math.round(n).toLocaleString("en-US")} XAF`
  const pct = Math.round((1 - newPrice / oldPrice) * 100)
  for (const customerId of customerIds) {
    await notify(req.scope as any, {
      customer_id: customerId,
      type: "system",
      title: "Price drop",
      body: `${product.title} is now ${fmt(newPrice)} — ${pct}% off the ${fmt(oldPrice)} you saw`,
      link: `/product/${product.handle}`,
    })
    sendPush(
      req.scope,
      {
        title: "Price drop",
        body: `${product.title} is now ${fmt(newPrice)} (-${pct}%)`,
        url: `/product/${product.handle}`,
      },
      { customerId }
    ).catch(() => {})
  }
}

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const sellerId = await resolveSellerId(req)
  if (!sellerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }
  const productId = req.params.id as string
  if (!(await ownsProduct(req, sellerId, productId))) {
    res.status(404).json({ message: "Product not found" })
    return
  }
  res.json({ product: await fetchDetail(req, productId) })
}

export async function PATCH(req: MedusaRequest, res: MedusaResponse) {
  const sellerId = await resolveSellerId(req)
  if (!sellerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }
  const productId = req.params.id as string
  if (!(await ownsProduct(req, sellerId, productId))) {
    res.status(404).json({ message: "Product not found" })
    return
  }

  const body = (req.body ?? {}) as {
    hidden?: boolean
    variants?: {
      id: string
      in_stock?: boolean
      price?: number
      quantity?: number
      compare_at?: number | null
      sale_days?: number
      confirm?: boolean
    }[]
  }

  const productService = req.scope.resolve("product") as any
  const query = req.scope.resolve("query") as any

  // hide / unhide — draft products disappear from the storefront
  if (typeof body.hidden === "boolean") {
    await productService.updateProducts(productId, {
      status: body.hidden ? "draft" : "published",
    })
  }

  // the seller's stock location — inventory levels attach there
  const { data: locLinks } = await query.graph({
    entity: "stock_location_seller",
    fields: ["stock_location_id"],
    filters: { seller_id: sellerId },
  })
  const locationId = (locLinks ?? [])[0]?.stock_location_id as
    | string
    | undefined

  const inventoryService = req.scope.resolve("inventory") as any
  const pricingService = req.scope.resolve("pricing") as any
  const link = req.scope.resolve("remoteLink") as any

  // snapshot current prices before writes — price drops trigger alerts
  const oldPriceByVariant = new Map<string, number>()
  const priceVariantIds = (body.variants ?? [])
    .filter((v) => typeof v?.price === "number")
    .map((v) => v.id)
  if (priceVariantIds.length) {
    const { data: psLinks } = await query.graph({
      entity: "product_variant_price_set",
      fields: ["variant_id", "price_set_id"],
      filters: { variant_id: priceVariantIds },
    })
    const setIds = [
      ...new Set(((psLinks ?? []) as any[]).map((l) => l.price_set_id)),
    ]
    if (setIds.length) {
      const { data: prices } = await query.graph({
        entity: "price",
        fields: ["amount", "price_set_id"],
        filters: { price_set_id: setIds, currency_code: "xaf" },
      })
      const amountBySet = new Map<string, number>()
      for (const pr of (prices ?? []) as any[]) {
        amountBySet.set(pr.price_set_id, Number(pr.amount))
      }
      for (const l of psLinks ?? []) {
        const amt = amountBySet.get(l.price_set_id)
        if (amt != null) oldPriceByVariant.set(l.variant_id, amt)
      }
    }
  }

  const priceDrops: { oldPrice: number; newPrice: number }[] = []

  // variant metadata needed for guard decisions + history — fetched once
  const allVariants = (await productService.listProductVariants(
    { product_id: productId },
    { take: 200 }
  )) as any[]
  const fullVariantById = new Map<string, any>(
    allVariants.map((v) => [v.id, v])
  )

  // --- validate everything BEFORE any write ---
  // A rejected edit must not leave half-applied state, so the whole
  // request fails on the first problem.
  const now = Date.now()
  const platform = await loadPlatformConfig(req.scope)
  const guardCfg: GuardCfg = {
    minDiscount: platform.price_guard.min_discount,
    freeRatio: platform.price_guard.free_ratio,
    maxRatio: platform.price_guard.max_ratio,
    maxSaleDays: platform.price_guard.max_sale_days,
    maxSalesPerQuarter: platform.price_guard.max_sales_per_quarter,
    manualTtlDays: platform.price_guard.manual_ttl_days,
    realPriceMinDays: platform.price_guard.real_price_min_days,
  }
  type CompareDecision = {
    compare: number | null
    until: number | null
    saleEnds: number | null
    newSale: boolean
  }
  const compareDecisions = new Map<string, CompareDecision>()
  for (const vu of body.variants ?? []) {
    if (!vu?.id) continue
    const variant = fullVariantById.get(vu.id)
    if (!variant) continue
    const priceNum =
      typeof vu.price === "number" && Number.isFinite(vu.price)
        ? Math.round(vu.price)
        : null
    const oldPrice = oldPriceByVariant.get(vu.id)
    if (vu.price !== undefined && !(priceNum != null && priceNum > 0)) {
      const err: GuardError = {
        status: 400,
        code: "price_invalid",
        message: "Price must be a positive whole number of XAF.",
      }
      res.status(err.status).json({ message: err.message, code: err.code })
      return
    }
    if (priceNum != null && vu.confirm !== true && bigChange(oldPrice, priceNum)) {
      const err: GuardError = {
        status: 409,
        code: "confirm_required",
        message: `Confirm: change the price from ${Math.round(oldPrice!)} to ${priceNum} XAF?`,
      }
      res
        .status(err.status)
        .json({
          message: err.message,
          code: err.code,
          old: Math.round(oldPrice!),
          new: priceNum,
        })
      return
    }
    if (vu.compare_at !== undefined) {
      const typed = Math.round(Number(vu.compare_at))
      const effectivePrice = priceNum ?? oldPrice ?? null
      if (typed > 0 && effectivePrice != null) {
        const decision = checkCompare(
          effectivePrice,
          typed,
          (variant.metadata ?? {}) as PriceMeta,
          vu.sale_days,
          now,
          guardCfg
        )
        if (!decision.ok) {
          res
            .status(decision.error.status)
            .json({ message: decision.error.message, code: decision.error.code })
          return
        }
        compareDecisions.set(vu.id, decision)
      } else {
        compareDecisions.set(vu.id, {
          compare: null,
          until: null,
          saleEnds: null,
          newSale: false,
        })
      }
    }
  }

  for (const vu of body.variants ?? []) {
    if (!vu?.id) continue

    // --- stock toggle ---
    if (typeof vu.in_stock === "boolean") {
      const [variant] = await productService.listProductVariants({
        id: vu.id,
        product_id: productId,
      })
      if (variant) {
        if (!vu.in_stock) {
          // tracked + zero level = unavailable at checkout
          await productService.updateProductVariants(variant.id, {
            manage_inventory: true,
          })
          const { data: invLinks } = await query.graph({
            entity: "product_variant_inventory_item",
            fields: ["inventory_item_id"],
            filters: { variant_id: variant.id },
          })
          let itemId = (invLinks ?? [])[0]?.inventory_item_id as
            | string
            | undefined
          if (!itemId) {
            // an item may already exist for this sku but be unlinked
            let item: any = null
            if (variant.sku) {
              ;[item] = await inventoryService.listInventoryItems({
                sku: variant.sku,
              })
            }
            if (!item) {
              ;[item] = await inventoryService.createInventoryItems([
                { sku: variant.sku ?? variant.title, title: variant.title },
              ])
            }
            await link.create({
              product: { variant_id: variant.id },
              inventory: { inventory_item_id: item.id },
            })
            itemId = item.id
          }
          if (locationId) {
            const { data: levels } = await query.graph({
              entity: "inventory_level",
              fields: ["id", "stocked_quantity"],
              filters: {
                inventory_item_id: itemId,
                location_id: locationId,
              },
            })
            const level = (levels ?? [])[0]
            if (level) {
              await inventoryService.updateInventoryLevels([
                {
                  inventory_item_id: itemId,
                  location_id: locationId,
                  stocked_quantity: 0,
                },
              ])
            } else {
              await inventoryService.createInventoryLevels([
                {
                  inventory_item_id: itemId,
                  location_id: locationId,
                  stocked_quantity: 0,
                },
              ])
            }
          }
        } else {
          // untracked again = always purchasable, same as seeded products
          await productService.updateProductVariants(variant.id, {
            manage_inventory: false,
          })
        }

        // storefront availability is read from the OFFER's own inventory
        // item (separate from the variant's) — mirror the toggle there or
        // the product page never sees the change.
        const { data: offers } = await query.graph({
          entity: "offer",
          fields: ["id"],
          filters: { variant_id: variant.id },
        })
        const offerIds = ((offers ?? []) as any[]).map((o) => o.id)
        if (offerIds.length && locationId) {
          const { data: oLinks } = await query.graph({
            entity: "offer_inventory_item",
            fields: ["inventory_item_id"],
            filters: { offer_id: offerIds },
          })
          const offerItemIds = [
            ...new Set(
              ((oLinks ?? []) as any[]).map((l) => l.inventory_item_id)
            ),
          ]
          for (const oiid of offerItemIds) {
            const { data: lv } = await query.graph({
              entity: "inventory_level",
              fields: ["id", "location_id", "stocked_quantity"],
              filters: { inventory_item_id: oiid },
            })
            const levels = (lv ?? []) as any[]
            if (!vu.in_stock) {
              // stash the real count on the item so back-in-stock can
              // restore it instead of inventing a quantity
              const prior = levels.reduce(
                (n, l) => n + Number(l.stocked_quantity ?? 0),
                0
              )
              if (prior > 0) {
                const item = await inventoryService
                  .retrieveInventoryItem(oiid)
                  .catch(() => null)
                await inventoryService.updateInventoryItems({
                  id: oiid,
                  metadata: {
                    ...(item?.metadata ?? {}),
                    pre_toggle_stock: prior,
                  },
                })
              }
              // zero every level on the item, wherever stock is held
              for (const l of levels) {
                await inventoryService.updateInventoryLevels([
                  {
                    inventory_item_id: oiid,
                    location_id: l.location_id,
                    stocked_quantity: 0,
                  },
                ])
              }
            } else {
              // restore the count we stashed when it was switched off —
              // the seeded "infinite" baseline only when nothing was saved
              let restoreTo = 1_000_000
              const item = await inventoryService
                .retrieveInventoryItem(oiid)
                .catch(() => null)
              const stashed = Number(item?.metadata?.pre_toggle_stock ?? 0)
              if (stashed > 0) restoreTo = stashed
              const target =
                levels.find((l) => l.location_id === locationId) ?? levels[0]
              if (target) {
                await inventoryService.updateInventoryLevels([
                  {
                    inventory_item_id: oiid,
                    location_id: target.location_id,
                    stocked_quantity: restoreTo,
                  },
                ])
              } else if (locationId) {
                await inventoryService.createInventoryLevels([
                  {
                    inventory_item_id: oiid,
                    location_id: locationId,
                    stocked_quantity: restoreTo,
                  },
                ])
              }
            }
          }
        }
      }
    }

    // --- quantity edit: exact stock count, implies tracked inventory ---
    if (
      typeof vu.quantity === "number" &&
      Number.isFinite(vu.quantity) &&
      vu.quantity >= 0
    ) {
      const qty = Math.round(vu.quantity)
      const [variant] = await productService.listProductVariants({
        id: vu.id,
        product_id: productId,
      })
      if (variant && locationId) {
        await productService.updateProductVariants(variant.id, {
          manage_inventory: true,
        })

        // variant inventory item (checkout enforcement)
        const { data: vLinks } = await query.graph({
          entity: "product_variant_inventory_item",
          fields: ["inventory_item_id"],
          filters: { variant_id: variant.id },
        })
        let vItemId = (vLinks ?? [])[0]?.inventory_item_id as
          | string
          | undefined
        if (!vItemId) {
          let item: any = null
          if (variant.sku) {
            ;[item] = await inventoryService.listInventoryItems({
              sku: variant.sku,
            })
          }
          if (!item) {
            ;[item] = await inventoryService.createInventoryItems([
              { sku: variant.sku ?? variant.title, title: variant.title },
            ])
          }
          await link.create({
            product: { variant_id: variant.id },
            inventory: { inventory_item_id: item.id },
          })
          vItemId = item.id
        }
        const { data: vLevels } = await query.graph({
          entity: "inventory_level",
          fields: ["id"],
          filters: { inventory_item_id: vItemId, location_id: locationId },
        })
        if ((vLevels ?? []).length) {
          await inventoryService.updateInventoryLevels([
            {
              inventory_item_id: vItemId,
              location_id: locationId,
              stocked_quantity: qty,
            },
          ])
        } else {
          await inventoryService.createInventoryLevels([
            {
              inventory_item_id: vItemId,
              location_id: locationId,
              stocked_quantity: qty,
            },
          ])
        }

        // offer inventory item (what the storefront displays)
        const { data: offers } = await query.graph({
          entity: "offer",
          fields: ["id"],
          filters: { variant_id: variant.id },
        })
        for (const offer of (offers ?? []) as any[]) {
          const { data: oLinks } = await query.graph({
            entity: "offer_inventory_item",
            fields: ["inventory_item_id"],
            filters: { offer_id: offer.id },
          })
          let oItemId = (oLinks ?? [])[0]?.inventory_item_id as
            | string
            | undefined
          if (!oItemId) {
            const [item] = await inventoryService.createInventoryItems([
              { sku: `OFFER-${variant.sku ?? variant.title}`, title: variant.title },
            ])
            await link.create({
              offer: { offer_id: offer.id },
              inventory: { inventory_item_id: item.id },
            })
            oItemId = item.id
          }
          const { data: oLevels } = await query.graph({
            entity: "inventory_level",
            fields: ["id", "location_id"],
            filters: { inventory_item_id: oItemId },
          })
          const levels = (oLevels ?? []) as any[]
          const target =
            levels.find((l) => l.location_id === locationId) ?? levels[0]
          if (target) {
            await inventoryService.updateInventoryLevels([
              {
                inventory_item_id: oItemId,
                location_id: target.location_id,
                stocked_quantity: qty,
              },
            ])
            // zero any other locations so the total can't exceed qty
            for (const l of levels) {
              if (l.location_id !== target.location_id) {
                await inventoryService.updateInventoryLevels([
                  {
                    inventory_item_id: oItemId,
                    location_id: l.location_id,
                    stocked_quantity: 0,
                  },
                ])
              }
            }
          } else {
            await inventoryService.createInventoryLevels([
              {
                inventory_item_id: oItemId,
                location_id: locationId,
                stocked_quantity: qty,
              },
            ])
          }
        }
      }
    }

    // --- compare-at ("was") price for strikethrough display ---
    // Guarded decisions were already made in the pre-pass. A seller-typed
    // value dominates; otherwise a real 5%+ drop vs the highest price that
    // actually held >= 3 days in the last month auto-anchors for 14 days.
    const priceNum =
      typeof vu.price === "number" && Number.isFinite(vu.price)
        ? Math.round(vu.price)
        : null
    const oldPrice = oldPriceByVariant.get(vu.id)
    const fullVariant = fullVariantById.get(vu.id)
    if ((vu.compare_at !== undefined || priceNum != null) && fullVariant) {
      const metadata: PriceMeta = { ...(fullVariant.metadata ?? {}) }
      const decision = compareDecisions.get(vu.id)
      if (vu.compare_at !== undefined && decision) {
        // Medusa merges metadata — a key is only dropped when its value is ""
        if (decision.compare != null) {
          metadata.compare_at_price = decision.compare
          metadata.compare_at_until = decision.until ?? ""
          metadata.sale_ends_at = decision.saleEnds ?? ""
        } else {
          metadata.compare_at_price = ""
          metadata.compare_at_until = ""
          metadata.sale_ends_at = ""
        }
      }
      if (priceNum != null) {
        const seedAt = new Date(fullVariant.created_at ?? now).getTime()
        metadata.price_history = withHistory(
          metadata,
          oldPrice,
          priceNum,
          seedAt,
          now
        )
        if (decision?.newSale) {
          metadata.sale_windows = [...(metadata.sale_windows ?? []), now]
        }
        const anchor = realHigh(
          metadata.price_history,
          now,
          30,
          platform.price_guard.real_price_min_days
        )
        const isRealDrop =
          anchor > 0 &&
          priceNum < anchor / platform.price_guard.drop_alert_ratio
        const manualLive = Number(metadata.compare_at_price ?? 0) > 0
        if (isRealDrop && !manualLive) {
          metadata.auto_compare_at_price = anchor
          metadata.auto_compare_at_until =
            now + platform.price_guard.auto_ttl_days * DAY
        } else {
          metadata.auto_compare_at_price = ""
          metadata.auto_compare_at_until = ""
        }
        await productService.updateProductVariants(fullVariant.id, { metadata })
      } else if (vu.compare_at !== undefined) {
        await productService.updateProductVariants(fullVariant.id, { metadata })
      }
    }

    // --- price edit ---
    if (priceNum != null) {
      const { data: links } = await query.graph({
        entity: "product_variant_price_set",
        fields: ["price_set_id"],
        filters: { variant_id: vu.id },
      })
      const priceSetId = (links ?? [])[0]?.price_set_id as string | undefined
      if (priceSetId) {
        await pricingService.updatePriceSets(priceSetId, {
          prices: [{ currency_code: "xaf", amount: priceNum }],
        })
        if (oldPrice != null && priceNum < oldPrice) {
          priceDrops.push({ oldPrice, newPrice: priceNum })
        }
      }
    }
  }

  // price-drop alerts fire after all writes — never block the edit on them
  if (priceDrops.length) {
    const [prod] = await productService.listProducts({ id: productId })
    if (prod) {
      const biggest = priceDrops.reduce((a, b) =>
        b.newPrice / b.oldPrice < a.newPrice / a.oldPrice ? b : a
      )
      maybeSendPriceDropAlert(
        req,
        { id: productId, title: prod.title, handle: prod.handle },
        biggest.oldPrice,
        biggest.newPrice,
        platform.price_guard.drop_alert_ratio
      ).catch(() => {})
    }
  }

  res.json({ product: await fetchDetail(req, productId) })
}
