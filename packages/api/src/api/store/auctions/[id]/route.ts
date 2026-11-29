import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { AUCTION_MODULE } from "../../../../modules/auction/service"

/**
 * GET /store/auctions/:id - fetch a single auction by ID with enrichment.
 * Enriches with bid_count, product summary, and seller summary.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params
  const service = req.scope.resolve(AUCTION_MODULE) as any
  const query = req.scope.resolve("query") as any

  const auction = await service.retrieveAuction(id)
  if (!auction) {
    res.status(404).json({ message: "Auction not found" })
    return
  }

  // bid count
  const bids = await service.listBids({ auction_id: id }, { select: ["id"] })
  const bidCount = bids.length

  // product summary
  let product = null
  if (auction.product_id) {
    const { data: products } = await query.graph({
      entity: "product",
      fields: ["id", "title", "handle", "thumbnail", "images.url"],
      filters: { id: auction.product_id },
    })
    product = products[0] ?? null
  }

  // seller summary
  let seller = null
  if (auction.seller_id) {
    const { data: sellers } = await query.graph({
      entity: "seller",
      fields: ["id", "name", "handle"],
      filters: { id: auction.seller_id },
    })
    seller = sellers[0] ?? null
  }

  res.json({
    auction: {
      ...auction,
      bid_count: bidCount,
      product,
      seller,
    },
  })
}
