import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework"
import { NOTIFICATIONS_MODULE } from "../../../../modules/notifications/service"

/**
 * Marks notifications as read. Body: { ids?: string[] } - omit ids to mark
 * all of the customer's notifications read.
 */
export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const customerId = (req as any).auth_context?.actor_id as
    | string
    | undefined
  if (!customerId) {
    res.status(401).json({ message: "Sign in required" })
    return
  }

  const ids = Array.isArray((req.body as any)?.ids)
    ? ((req.body as any).ids as unknown[]).filter(
        (v): v is string => typeof v === "string"
      )
    : null

  const notifications = req.scope.resolve(NOTIFICATIONS_MODULE) as any

  if (ids && ids.length) {
    const rows = await notifications.listNotifications({ id: ids })
    const own = (rows ?? []).filter((n: any) => n.customer_id === customerId)
    for (const n of own) {
      if (!n.read_at) {
        await notifications.updateNotifications({
          id: n.id,
          read_at: new Date(),
        })
      }
    }
  } else {
    const rows = await notifications.listNotifications(
      { customer_id: customerId, read_at: null },
      { take: 500 }
    )
    for (const n of rows ?? []) {
      await notifications.updateNotifications({
        id: n.id,
        read_at: new Date(),
      })
    }
  }

  res.json({ ok: true })
}
