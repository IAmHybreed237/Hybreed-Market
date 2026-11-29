import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  ProductStatus,
  QueryContext,
} from "@medusajs/framework/utils"
import { SEARCH_MODULE } from "../../../modules/search/service"
import { runSearch } from "../../../lib/search-engine"

/**
 * GET /store/search?q=...&region_id=...&limit=..&offset=..
 *
 * FR/EN-tolerant product search: accent-insensitive normalization, synonym
 * expansion (shoes↔sneakers↔basket↔chaussures…), matching across title,
 * categories, attributes and seller, plus typo correction. Returns the same
 * product shape as /store/products (calculated prices included when
 * region_id is provided).
 */

const SEARCH_FIELDS = [
  "id",
  "title",
  "subtitle",
  "description",
  "handle",
  "thumbnail",
  "metadata",
  "created_at",
  // NOTE: query.graph here does not support the "*relation" shorthand —
  // it silently drops the relation. Use "relation.*" instead.
  "images.*",
  "categories.*",
  "attribute_values.*",
  "attribute_values.attribute.*",
  "variants.prices.*",
  "variants.options.*",
  "options.*",
  "options.values.*",
  // the product↔seller link is isList — it resolves as "sellers" array
  "sellers.id",
  "sellers.name",
  "sellers.handle",
  "sellers.logo",
  "sellers.banner",
  "sellers.is_premium",
]

const parseAttributes = (raw: unknown): Record<string, string[]> | null => {
  if (typeof raw !== "string" || !raw.trim()) return null
  try {
    const parsed = JSON.parse(raw)
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, string[]>
    }
  } catch {
    // also accept "handle:v1|v2,handle2:w1" compact form
    const out: Record<string, string[]> = {}
    for (const pair of raw.split(",")) {
      const [k, vs] = pair.split(":")
      if (k && vs) out[k.trim()] = vs.split("|").filter(Boolean)
    }
    return Object.keys(out).length ? out : null
  }
  return null
}

const productInCategory = (
  p: any,
  ids: string[],
): boolean =>
  (p.categories ?? []).some((c: any) => ids.includes(c.id))

const productMatchesAttributes = (
  p: any,
  attrs: Record<string, string[]>,
): boolean =>
  Object.entries(attrs).every(([handle, values]) =>
    (p.attribute_values ?? []).some(
      (av: any) =>
        av.attribute?.handle === handle &&
        values.includes(String(av.value)),
    ),
  )

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const q = String(req.query?.q ?? "").trim()
  if (!q) {
    res.json({ products: [], count: 0, offset: 0, limit: 0 })
    return
  }

  const limit = Math.min(Math.max(Number(req.query?.limit) || 24, 1), 100)
  const offset = Math.max(Number(req.query?.offset) || 0, 0)
  const regionId = req.query?.region_id
    ? String(req.query.region_id)
    : undefined

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  // pricing context so variants get calculated_price like /store/products
  let pricingContext: Record<string, unknown> = {}
  if (regionId) {
    try {
      const { data: regions } = await query.graph({
        entity: "region",
        fields: ["id", "currency_code"],
        filters: { id: regionId },
      })
      const region = regions?.[0]
      if (region) {
        pricingContext = {
          region_id: regionId,
          currency_code: region.currency_code,
        }
      }
    } catch {
      // no region → raw prices only
    }
  }

  // NOTE: no sales-channel filter — Mercur products aren't exposed through
  // the product↔sales_channel link in query.graph, and the store currently
  // runs a single channel. Revisit if multi-channel is introduced.
  const fields = pricingContext.currency_code
    ? [...SEARCH_FIELDS, "variants.calculated_price.*"]
    : SEARCH_FIELDS
  const { data: products = [] } = await query.graph({
    entity: "product",
    fields,
    filters: { status: ProductStatus.PUBLISHED },
    pagination: { skip: 0, take: 500 },
    context:
      regionId && pricingContext.currency_code
        ? { variants: { calculated_price: QueryContext(pricingContext) } }
        : {},
  })

  let pool = products as any[]
  // normalize the isList seller link to the single-seller shape the
  // engine and clients expect
  for (const p of pool) {
    p.seller = Array.isArray(p.sellers) ? (p.sellers[0] ?? null) : (p.seller ?? null)
    delete p.sellers
  }

  // hard filters (category / product attributes) applied before matching
  const catParam = req.query?.category_id
  const categoryIds = catParam
    ? String(catParam)
        .split(",")
        .map(s => s.trim())
        .filter(Boolean)
    : []
  const attributes = parseAttributes(req.query?.attributes)

  if (categoryIds.length) {
    pool = pool.filter(p => productInCategory(p, categoryIds))
  }
  if (attributes && Object.keys(attributes).length) {
    pool = pool.filter(p => productMatchesAttributes(p, attributes))
  }

  // synonyms from DB (editable) — fall back silently if not seeded yet
  let synonymRows: any[] = []
  try {
    const search = req.scope.resolve(SEARCH_MODULE) as any
    synonymRows = (await search.listSearchSynonyms({}, { take: 500 })) ?? []
  } catch {
    synonymRows = []
  }

  const { products: matched, count, suggestion } = runSearch(
    pool,
    q,
    synonymRows,
  )

  res.json({
    products: matched.slice(offset, offset + limit),
    count,
    offset,
    limit,
    ...(suggestion ? { suggestion } : {}),
  })
}
