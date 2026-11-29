/**
 * Single source of truth for auction-comment behaviour. Routes and the
 * notification subscriber both read from here so the rules stay consistent.
 *
 * POSTING
 *  - Reading is public; posting, replying and deleting require a signed-in
 *    customer.
 *  - Comments are open while the auction is `scheduled` or `live`. Once it
 *    is `ended`/`canceled` the thread becomes read-only.
 *  - Body is trimmed, whitespace-collapsed, 1..COMMENT_MAX_LEN chars.
 *  - Threads are one level deep: replying to a reply attaches to the root.
 *
 * ABUSE PROTECTION
 *  - At most RATE_LIMIT_COUNT comments per customer per RATE_LIMIT_WINDOW_MS.
 *  - The same text from the same customer on the same auction within
 *    DUPLICATE_WINDOW_MS is rejected.
 *
 * REMOVAL
 *  - A customer may remove their own comment (soft delete). A removed root
 *    that still has replies is shown as "Comment removed" so replies keep
 *    context; otherwise it is hidden.
 *
 * NOTIFICATIONS (see subscribers/auction-comment-notify.ts)
 *  - Reply -> the parent comment's author gets an in-app notification and a
 *    push. Never notify someone about their own activity.
 *  - Push is throttled to one per recipient per auction per
 *    PUSH_THROTTLE_MS; the in-app notification is always written.
 *  - The event also carries `seller_id` so the seller (the poster) can be
 *    notified once sellers have a notification channel - sellers are not
 *    customers, so there is none today.
 */
export const COMMENT_MAX_LEN = 500

export const RATE_LIMIT_COUNT = 5
export const RATE_LIMIT_WINDOW_MS = 60_000

export const DUPLICATE_WINDOW_MS = 5 * 60_000

export const PUSH_THROTTLE_MS = 10 * 60_000

export const OPEN_AUCTION_STATUSES = ["scheduled", "live"]

export const COMMENT_POSTED_EVENT = "auction.comment_posted"

export const normalizeCommentBody = (raw: unknown): string =>
  String(raw ?? "")
    .replace(/\s+/g, " ")
    .trim()

export const displayName = (first?: string | null, last?: string | null) => {
  const f = (first ?? "").trim()
  const l = (last ?? "").trim()
  if (f && l) return `${f} ${l.charAt(0).toUpperCase()}.`
  return f || "Hybreed customer"
}
