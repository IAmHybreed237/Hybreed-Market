// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { AUCTION_MODULE } from "../../../modules/auction/service"

/**
 * GET /store/my-bids - auctions the signed-in customer has bid on.
 * One row per auction with the customer's highest bid and a derived state:
 *   winning | outbid | won | lost | cancelled
 * Customer auth enforced by middleware.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Sign in to see your bids" })
    return
  }

  const service = req.scope.resolve(AUCTION_MODULE) as any
  const query = req.scope.resolve("query") as any

  const bids = await service.listBids(
    { bidder_id: customerId },
    {
      select: ["id", "auction_id", "amount", "status", "created_at"],
      order: { created_at: "DESC" },
      take: 500,
    }
  )

  const best = new Map<string, any>()
  for (const b of bids as any[]) {
    const auctionId = b.auction_id ?? b.auction?.id
    if (!auctionId) continue
    const cur = best.get(auctionId)
    if (!cur || Number(b.amount) > Number(cur.amount)) best.set(auctionId, b)
  }

  const auctionIds = [...best.keys()]
  if (!auctionIds.length) {
    res.json({ bids: [], count: 0 })
    return
  }

  const auctions = await service.listAuctions({ id: auctionIds })
  const productIds = [
    ...new Set(auctions.map((a) => a.product_id).filter(Boolean)),
  ]
  const productById = new Map<string, any>()
  if (productIds.length) {
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "title", "handle", "thumbnail", "images.url"],
      filters: { id: productIds },
    })
    for (const p of products) productById.set(p.id, p)
  }

  const rows = auctions.map((a) => {
    const mine = best.get(a.id)
    let state = "outbid"
    if (a.status === "ended") {
      state = a.winner_id === customerId ? "won" : "lost"
    } else if (a.status === "canceled" || mine.status === "cancelled") {
      state = "cancelled"
    } else if (mine.status === "leading" || a.leading_bid_id === mine.id) {
      state = "winning"
    }
    return {
      auction: {
        id: a.id,
        title: a.title,
        status: a.status,
        end_at: a.end_at,
        current_price: a.current_price,
        starting_price: a.starting_price,
        product: a.product_id ? productById.get(a.product_id) ?? null : null,
      },
      my_bid: {
        amount: Number(mine.amount),
        created_at: mine.created_at,
      },
      state,
    }
  })

  rows.sort(
    (x, y) =>
      +new Date(y.my_bid.created_at) - +new Date(x.my_bid.created_at)
  )

  res.json({ bids: rows, count: rows.length })
}
