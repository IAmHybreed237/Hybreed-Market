// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules } from "@medusajs/framework/utils"
import { AUCTION_MODULE } from "../../../../../modules/auction/service"
import {
  COMMENT_MAX_LEN,
  COMMENT_POSTED_EVENT,
  DUPLICATE_WINDOW_MS,
  OPEN_AUCTION_STATUSES,
  RATE_LIMIT_COUNT,
  RATE_LIMIT_WINDOW_MS,
  displayName,
  normalizeCommentBody,
} from "../../../../../lib/auction-comment-rules"

const serialize = (c: any, viewerId?: string) => ({
  id: c.id,
  parent_id: c.parent_id ?? null,
  body: c.status === "removed" ? "" : c.body,
  removed: c.status === "removed",
  created_at: c.created_at,
  author: {
    name: c.author_name,
    initial: (c.author_name || "H").charAt(0).toUpperCase(),
  },
  is_own: !!viewerId && c.customer_id === viewerId,
})

/**
 * GET /store/auctions/:id/comments - public thread, newest first, replies
 * nested oldest first. Query: limit (default 20), offset.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const viewerId = req.auth_context?.actor_id as string | undefined
  const service = req.scope.resolve(AUCTION_MODULE) as any
  const limit = Math.min(Number(req.query.limit) || 20, 50)
  const offset = Number(req.query.offset) || 0

  const rows = await service.listAuctionComments(
    { auction_id: req.params.id },
    { order: { created_at: "ASC" }, take: 500 }
  )

  const replies = new Map<string, any[]>()
  const roots: any[] = []
  for (const c of rows) {
    if (c.parent_id) {
      if (c.status !== "removed") {
        const list = replies.get(c.parent_id) ?? []
        list.push(c)
        replies.set(c.parent_id, list)
      }
    } else {
      roots.push(c)
    }
  }

  // Removed roots only stay visible as a placeholder when replies exist.
  const visibleRoots = roots
    .filter((r) => r.status !== "removed" || (replies.get(r.id) ?? []).length)
    .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))

  const visibleCount = rows.filter((c) => c.status !== "removed").length

  res.json({
    comments: visibleRoots.slice(offset, offset + limit).map((r) => ({
      ...serialize(r, viewerId),
      replies: (replies.get(r.id) ?? []).map((x) => serialize(x, viewerId)),
    })),
    count: visibleCount,
    offset,
    limit,
  })
}

/**
 * POST /store/auctions/:id/comments - body: { body, parent_id? }.
 * Auth enforced by middleware. See lib/auction-comment-rules.ts.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Sign in to comment" })
    return
  }

  const service = req.scope.resolve(AUCTION_MODULE) as any
  const auction = await service
    .retrieveAuction(req.params.id)
    .catch(() => null)
  if (!auction) {
    res.status(404).json({ message: "Auction not found" })
    return
  }
  if (!OPEN_AUCTION_STATUSES.includes(auction.status)) {
    res.status(403).json({ message: "Comments are closed for this auction" })
    return
  }

  const body = normalizeCommentBody(req.body?.body)
  if (!body) {
    res.status(400).json({ message: "Comment can't be empty" })
    return
  }
  if (body.length > COMMENT_MAX_LEN) {
    res
      .status(400)
      .json({ message: `Comment is too long (max ${COMMENT_MAX_LEN})` })
    return
  }

  const now = Date.now()
  const mine = await service.listAuctionComments(
    { customer_id: customerId },
    { order: { created_at: "DESC" }, take: RATE_LIMIT_COUNT }
  )
  const recent = mine.filter(
    (c) => now - +new Date(c.created_at) < RATE_LIMIT_WINDOW_MS
  )
  if (recent.length >= RATE_LIMIT_COUNT) {
    res
      .status(429)
      .json({ message: "You're commenting too fast. Try again in a minute." })
    return
  }
  if (
    mine.some(
      (c) =>
        c.auction_id === auction.id &&
        c.body === body &&
        c.status === "visible" &&
        now - +new Date(c.created_at) < DUPLICATE_WINDOW_MS
    )
  ) {
    res.status(409).json({ message: "You already posted that comment" })
    return
  }

  // Replies always attach to the thread root.
  let parent: any = null
  let rootId: string | null = null
  const parentId = req.body?.parent_id ? String(req.body.parent_id) : null
  if (parentId) {
    parent = await service.retrieveAuctionComment(parentId).catch(() => null)
    if (!parent || parent.auction_id !== auction.id || parent.status === "removed") {
      res.status(400).json({ message: "The comment you're replying to is unavailable" })
      return
    }
    rootId = parent.parent_id ?? parent.id
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "customer",
    fields: ["id", "first_name", "last_name"],
    filters: { id: customerId },
  })
  const authorName = displayName(data?.[0]?.first_name, data?.[0]?.last_name)

  const created = await service.createAuctionComments({
    auction_id: auction.id,
    customer_id: customerId,
    author_name: authorName,
    parent_id: rootId,
    body,
  })
  const comment = Array.isArray(created) ? created[0] : created

  const eventBus = req.scope.resolve(Modules.EVENT_BUS)
  await eventBus.emit({
    name: COMMENT_POSTED_EVENT,
    data: {
      auction_id: auction.id,
      comment_id: comment.id,
      commenter_id: customerId,
      seller_id: auction.seller_id,
      parent_author_id: parent?.customer_id ?? null,
      author_name: authorName,
    },
  })

  res.status(201).json({ comment: serialize(comment, customerId) })
}
