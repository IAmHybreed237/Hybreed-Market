import { MedusaService } from "@medusajs/framework/utils"

import Notification from "./models/notification"

export const NOTIFICATIONS_MODULE = "notifications"

class NotificationsService extends MedusaService({
  Notification,
}) {}

export default NotificationsService
