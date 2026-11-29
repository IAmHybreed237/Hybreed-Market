import { Module } from "@medusajs/framework/utils"

import NotificationsService from "./service"

export default Module("notifications", {
  service: NotificationsService,
})
