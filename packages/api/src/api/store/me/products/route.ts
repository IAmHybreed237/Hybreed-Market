// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SELLER_APPLICATION_MODULE } from "../../../../modules/seller-application/service"

/**
 * GET /store/me/products — the seller's own product list for the mobile app.
 * Resolves the shop through the customer↔seller link (same as
 * /store/me/seller-application), then reads products via the
 * product_seller link table.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }

  const appService = req.scope.resolve(SELLER_APPLICATION_MODULE)
  const customerModule = req.scope.resolve("customer") as any
  const [customer] = await customerModule.listCustomers({ id: customerId })

  const applications = await appService.listSellerApplications(
    { customer_id: customerId },
    { order: { created_at: "DESC" }, take: 1 }
  )
  const sellerId =
    applications?.[0]?.seller_id ??
    (customer?.metadata?.seller_id as string | undefined)
  if (!sellerId) {
    res.status(404).json({ message: "No shop linked to this account" })
    return
  }

  const query = req.scope.resolve("query") as any

  // products link to sellers through the product_seller link table
  const { data: links } = await query.graph({
    entity: "product_seller",
    fields: ["product_id"],
    filters: { seller_id: sellerId },
  })
  const productIds = [
    ...new Set(
      ((links ?? []) as any[]).map((l) => l.product_id).filter(Boolean)
    ),
  ] as string[]

  let products: any[] = []
  if (productIds.length) {
    const { data } = await query.graph({
      entity: "product",
      fields: [
        "id",
        "title",
        "handle",
        "thumbnail",
        "status",
        "created_at",
        "images.url",
        "variants.id",
      ],
      filters: { id: productIds },
      pagination: { take: 200, order: { created_at: "DESC" } },
    })
    products = (data ?? []) as any[]
  }

  // engagement stats come from the precomputed product_stats rows — the
  // hourly aggregation job keeps them fresh, so this stays a cheap lookup
  const statsByProduct = new Map<string, any>()
  if (productIds.length) {
    try {
      const { TRENDING_MODULE } = await import(
        "../../../../../modules/trending/service"
      )
      const trending = req.scope.resolve(TRENDING_MODULE) as any
      const rows = await trending.listProductStats({
        product_id: productIds,
      })
      for (const r of rows ?? []) statsByProduct.set(r.product_id, r)
    } catch {
      // stats are decorative — never fail the list over them
    }
  }

  res.json({
    products: products.map((p) => {
      const s = statsByProduct.get(p.id)
      return {
        id: p.id,
        title: p.title,
        handle: p.handle,
        thumbnail: p.thumbnail ?? p.images?.[0]?.url ?? null,
        status: p.status,
        variants_count: p.variants?.length ?? 0,
        stats: s
          ? {
              views: Number(s.views ?? 0),
              likes: Number(s.likes ?? 0),
              purchases: Number(s.purchases ?? 0),
            }
          : null,
      }
    }),
    count: products.length,
  })
}
