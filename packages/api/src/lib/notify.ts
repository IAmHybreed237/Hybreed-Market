import { MedusaContainer } from "@medusajs/framework/types"
import { NOTIFICATIONS_MODULE } from "../modules/notifications/service"

export type NotificationType =
  | "order"
  | "shipping"
  | "delivery"
  | "wallet"
  | "installment"
  | "review"
  | "seller"
  | "auction"
  | "system"

/**
 * Writes an in-app notification for a customer. Never throws - a failed
 * notification must not break the event that produced it.
 */
export const notify = async (
  container: MedusaContainer,
  input: {
    customer_id: string
    type: NotificationType
    title: string
    body: string
    link?: string | null
  }
): Promise<void> => {
  try {
    const notifications = container.resolve(NOTIFICATIONS_MODULE) as any
    await notifications.createNotifications({
      customer_id: input.customer_id,
      type: input.type,
      title: input.title,
      body: input.body,
      link: input.link ?? null,
    })
  } catch (e) {
    const logger = container.resolve("logger")
    logger.error(`Failed to create notification: ${e}`)
  }
}
