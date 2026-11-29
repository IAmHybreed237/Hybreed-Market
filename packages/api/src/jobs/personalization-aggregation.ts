import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  ProductStatus,
} from "@medusajs/framework/utils"
import { TRENDING_MODULE } from "../modules/trending/service"
import { IMAGE_SEARCH_MODULE } from "../modules/image-search"

/**
 * Runs hourly: compresses raw behavioral events into per-actor interest
 * profiles and per-product quality stats, then prunes raw events past
 * their retention window.
 *
 * The job also builds a product lookup (categories + seller per product)
 * so client events can stay tiny — a like only needs the product id, and
 * the server fills in what it belongs to. That keeps payloads small on
 * slow networks and keeps working even when the client couldn't know the
 * full product context.
 *
 * This is the ONLY place heavy aggregation happens — request-time ranking
 * reads the small compressed outputs, so the shop stays fast no matter
 * how much event data flows in.
 */
export default async function personalizationAggregationJob(
  container: MedusaContainer
) {
  try {
    const service = container.resolve(TRENDING_MODULE)

    // product lookup for event enrichment
    const enrichment = new Map<
      string,
      { category_ids: string[]; seller_id: string | null }
    >()
    try {
      const query = container.resolve(ContainerRegistrationKeys.QUERY)
      const { data: products = [] } = await query.graph({
        entity: "product",
        fields: ["id", "categories.id", "sellers.id"],
        filters: { status: ProductStatus.PUBLISHED },
        pagination: { skip: 0, take: 2000 },
      })
      for (const p of products as any[]) {
        enrichment.set(p.id, {
          category_ids: (p.categories ?? []).map((c: any) => c.id),
          seller_id: Array.isArray(p.sellers)
            ? p.sellers[0]?.id ?? null
            : null,
        })
      }
    } catch (e) {
      // enrichment is an optimization — aggregation still works without it
      console.error(
        "[personalization] enrichment lookup failed:",
        (e as Error)?.message
      )
    }

    const result = await service.aggregate(enrichment)
    console.log(
      `[personalization] aggregated ${result.profiles} profiles, ${result.products} products`
    )

    // ---- item-to-item similarity: precompute "others are buying" lists ----
    // content signals (category tree, attributes, title tokens, image
    // embeddings) + sparse co-view pairs, all compressed into one ranked
    // id list per product. The PDP then reads a single row instead of
    // scoring live — zero added latency on slow connections.
    try {
      const query = container.resolve(ContainerRegistrationKeys.QUERY)

      const [{ data: products = [] }, { data: categories = [] }] =
        await Promise.all([
          query.graph({
            entity: "product",
            fields: [
              "id",
              "title",
              "handle",
              "metadata",
              "categories.id",
              "variants.prices.amount",
              "variants.prices.currency_code",
              "variants.inventory_quantity",
              "variants.manage_inventory",
            ],
            filters: { status: ProductStatus.PUBLISHED },
            pagination: { skip: 0, take: 5000 },
          }),
          query.graph({
            entity: "product_category",
            fields: ["id", "parent_category_id"],
            pagination: { skip: 0, take: 5000 },
          }),
        ])

      const categoryParents: Record<string, string | null> = {}
      for (const c of categories as any[]) {
        categoryParents[c.id] = c.parent_category_id ?? null
      }

      // CLIP image embeddings — sparse coverage is fine, cosine only
      // applies when BOTH sides of a pair have vectors
      const embeddings = new Map<string, number[]>()
      try {
        const imageSearch = container.resolve(IMAGE_SEARCH_MODULE)
        const rows = await imageSearch.listProductEmbeddings(
          {},
          { take: 5000 }
        )
        for (const r of rows as any[]) {
          if (Array.isArray(r.embedding)) {
            embeddings.set(r.product_id, r.embedding)
          }
        }
      } catch (e) {
        console.error(
          "[personalization] embedding lookup failed:",
          (e as Error)?.message
        )
      }

      // quality tiebreak from the stats the aggregation pass just wrote
      const quality = new Map<string, number>()
      try {
        const stats = await service.listProductStats({}, { take: 100000 })
        for (const s of stats as any[]) {
          quality.set(s.product_id, s.quality ?? 0)
        }
      } catch {}

      const sim = await service.computeSimilarities({
        products: (products as any[]).map((p) => ({
          id: p.id,
          title: p.title,
          handle: p.handle,
          metadata: p.metadata,
          category_ids: (p.categories ?? []).map((c: any) => c.id),
        })),
        categoryParents,
        embeddings,
        quality,
      })
      console.log(
        `[personalization] computed similarity lists for ${sim.products} products`
      )

      // ---- "nice deal" badges: price competitiveness vs comparable ----
      // products. Buyer-facing price = lowest variant price in the
      // dominant catalog currency; stock from inventory_quantity when
      // inventory is managed (unmanaged items count as in-stock).
      try {
        // dominant currency across the catalog (single-currency shop in
        // practice, but mixed seed data exists)
        const currencyCount = new Map<string, number>()
        for (const p of products as any[]) {
          for (const v of p.variants ?? []) {
            for (const pr of v.prices ?? []) {
              if (pr?.currency_code) {
                currencyCount.set(
                  pr.currency_code,
                  (currencyCount.get(pr.currency_code) ?? 0) + 1
                )
              }
            }
          }
        }
        const currency = [...currencyCount.entries()].sort(
          (a, b) => b[1] - a[1]
        )[0]?.[0]

        const dealDocs = (products as any[]).map((p) => {
          let price: number | null = null
          let stock = 0
          for (const v of p.variants ?? []) {
            for (const pr of v.prices ?? []) {
              if (
                pr?.currency_code === currency &&
                typeof pr.amount === "number" &&
                pr.amount > 0
              ) {
                price = price == null ? pr.amount : Math.min(price, pr.amount)
              }
            }
            if (v.manage_inventory) {
              stock += v.inventory_quantity ?? 0
            } else {
              // unmanaged variant — sellable regardless of inventory rows
              stock += 1
            }
          }
          return {
            id: p.id,
            price,
            in_stock: stock > 0,
            metadata: p.metadata,
            category_ids: (p.categories ?? []).map((c: any) => c.id),
          }
        })

        const deals = await service.computeDeals(dealDocs)
        console.log(
          `[personalization] deal badges: ${deals.badged}/${deals.products} products`
        )
      } catch (e) {
        console.error(
          "[personalization] deal computation failed:",
          (e as Error)?.message
        )
      }
    } catch (e) {
      console.error(
        "[personalization] similarity computation failed:",
        (e as Error)?.message
      )
    }
  } catch (e) {
    // never take the scheduler down — next run retries
    console.error("[personalization] aggregation failed:", (e as Error)?.message)
  }
}

export const config = {
  name: "personalization-aggregation",
  schedule: "17 * * * *", // hourly at minute 17 — offset from other top-of-hour jobs
}
