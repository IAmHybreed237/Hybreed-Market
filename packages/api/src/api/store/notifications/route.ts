import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework"
import { NOTIFICATIONS_MODULE } from "../../../modules/notifications/service"

/**
 * Lists the customer's in-app notifications, newest first.
 * Guests get an empty inbox.
 */
export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const customerId = (req as any).auth_context?.actor_id as
    | string
    | undefined

  if (!customerId) {
    res.json({ notifications: [], unread_count: 0 })
    return
  }

  const notifications = req.scope.resolve(NOTIFICATIONS_MODULE) as any
  const rows = await notifications.listNotifications(
    { customer_id: customerId },
    { order: { created_at: "DESC" }, take: 100 }
  )

  const list = (rows ?? []).map((n: any) => ({
    id: n.id,
    type: n.type,
    title: n.title,
    body: n.body,
    link: n.link,
    read: !!n.read_at,
    created_at: n.created_at,
  }))

  res.json({
    notifications: list,
    unread_count: list.filter((n: any) => !n.read).length,
  })
}
