// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { AUCTION_MODULE } from "../../../../../../modules/auction/service"

/**
 * DELETE /store/auctions/:id/comments/:commentId - soft-removes the
 * caller's own comment.
 */
export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Sign in required" })
    return
  }

  const service = req.scope.resolve(AUCTION_MODULE) as any
  const comment = await service
    .retrieveAuctionComment(req.params.commentId)
    .catch(() => null)
  if (!comment || comment.auction_id !== req.params.id) {
    res.status(404).json({ message: "Comment not found" })
    return
  }
  if (comment.customer_id !== customerId) {
    res.status(403).json({ message: "You can only remove your own comments" })
    return
  }

  await service.updateAuctionComments({ id: comment.id, status: "removed" })
  res.json({ ok: true })
}
