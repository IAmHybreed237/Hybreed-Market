import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { AUCTION_MODULE } from "../../../modules/auction/service"

const PUBLIC_STATUSES = ["scheduled", "live", "ended"]

/**
 * GET /store/auctions - list auctions visible to buyers.
 * Query: status (scheduled|live|ended), limit, offset.
 * Each auction is enriched with `bid_count` and a `product` summary
 * (title/thumbnail/images) so clients can render cards without N+1 calls.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const service = req.scope.resolve(AUCTION_MODULE) as any
  const query = req.scope.resolve("query") as any
  const status = req.query.status as string | undefined
  const limit = Math.min(Number(req.query.limit) || 20, 100)
  const offset = Number(req.query.offset) || 0

  const filters: Record<string, unknown> = {
    status: status && PUBLIC_STATUSES.includes(status) ? status : PUBLIC_STATUSES,
  }

  const [auctions, count] = await service.listAndCountAuctions(filters, {
    order: { end_at: "ASC" },
    skip: offset,
    take: limit,
  })

  const auctionIds = (auctions as any[]).map((a) => a.id)
  const productIds = [
    ...new Set(
      (auctions as any[]).map((a) => a.product_id).filter(Boolean) as string[]
    ),
  ]

  // bid counts for the page
  const bidCountByAuction = new Map<string, number>()
  if (auctionIds.length) {
    const bids = await service.listBids(
      { auction_id: auctionIds },
      { select: ["id", "auction_id"] }
    )
    for (const b of bids as any[]) {
      const key = b.auction_id ?? b.auction?.id
      bidCountByAuction.set(key, (bidCountByAuction.get(key) ?? 0) + 1)
    }
  }

  const commentCountByAuction = new Map<string, number>()
  if (auctionIds.length) {
    const comments = await service.listAuctionComments(
      { auction_id: auctionIds, status: "visible" },
      { select: ["id", "auction_id"], take: 5000 }
    )
    for (const c of comments as any[]) {
      commentCountByAuction.set(
        c.auction_id,
        (commentCountByAuction.get(c.auction_id) ?? 0) + 1
      )
    }
  }

  // product + seller summaries
  const productById = new Map<string, any>()
  if (productIds.length) {
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "title", "handle", "thumbnail", "images.url"],
      filters: { id: productIds },
    })
    for (const p of products as any[]) productById.set(p.id, p)
  }

  const sellerIds = [
    ...new Set(
      (auctions as any[]).map((a) => a.seller_id).filter(Boolean) as string[]
    ),
  ]
  const sellerById = new Map<string, any>()
  if (sellerIds.length) {
    const { data: sellers } = await query.graph({
      entity: "seller",
      fields: ["id", "name", "handle"],
      filters: { id: sellerIds },
    })
    for (const s of sellers as any[]) sellerById.set(s.id, s)
  }

  res.json({
    auctions: (auctions as any[]).map((a) => ({
      ...a,
      bid_count: bidCountByAuction.get(a.id) ?? 0,
      comment_count: commentCountByAuction.get(a.id) ?? 0,
      product: a.product_id ? productById.get(a.product_id) ?? null : null,
      seller: a.seller_id ? sellerById.get(a.seller_id) ?? null : null,
    })),
    count,
    limit,
    offset,
  })
}
