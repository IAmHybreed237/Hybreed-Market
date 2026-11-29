import { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { sendPush } from "../lib/push"
import { notify } from "../lib/notify"
import { NOTIFICATIONS_MODULE } from "../modules/notifications/service"
import {
  COMMENT_POSTED_EVENT,
  PUSH_THROTTLE_MS,
} from "../lib/auction-comment-rules"

type Payload = {
  auction_id: string
  comment_id: string
  commenter_id: string
  seller_id?: string
  parent_author_id?: string | null
  author_name: string
}

/**
 * Notifies the author of a comment when someone replies to it.
 * Rules live in lib/auction-comment-rules.ts.
 */
export default async function auctionCommentNotify({
  event,
  container,
}: SubscriberArgs<Payload>) {
  const d = event.data
  const recipient = d?.parent_author_id
  if (!recipient || recipient === d.commenter_id) return

  const logger = container.resolve("logger")
  const link = `/auction/${d.auction_id}`
  const title = "New reply to your comment"
  const body = `${d.author_name} replied to your comment on an auction.`

  try {
    // Push at most once per recipient per auction in the throttle window.
    let throttled = false
    try {
      const notifications = container.resolve(NOTIFICATIONS_MODULE) as any
      const last = await notifications.listNotifications(
        { customer_id: recipient, type: "auction", link },
        { order: { created_at: "DESC" }, take: 1 }
      )
      const at = last?.[0]?.created_at
      throttled = !!at && Date.now() - +new Date(at) < PUSH_THROTTLE_MS
    } catch {}

    await notify(container, {
      customer_id: recipient,
      type: "auction",
      title,
      body,
      link,
    })

    if (!throttled) {
      await sendPush(container, { title, body, url: link }, { customerId: recipient })
    }
  } catch (e) {
    logger.error(`Failed to notify comment reply ${d.comment_id}: ${e}`)
  }
}

export const config: SubscriberConfig = {
  event: COMMENT_POSTED_EVENT,
}
