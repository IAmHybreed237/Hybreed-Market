import { model } from "@medusajs/framework/utils"

// Public comment on a live/scheduled auction post. Threads are one level
// deep: `parent_id` always points at a top-level comment. Removal is soft so
// replies keep their context.
const AuctionComment = model
  .define("auction_comment", {
    id: model.id().primaryKey(),
    auction_id: model.text().index(),
    customer_id: model.text().index(),
    author_name: model.text(),
    parent_id: model.text().nullable(),
    body: model.text(),
    status: model.enum(["visible", "removed"]).default("visible"),
    metadata: model.json().nullable(),
  })

export default AuctionComment
