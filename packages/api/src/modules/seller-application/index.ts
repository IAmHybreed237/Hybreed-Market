import { Module } from "@medusajs/framework/utils"
import SellerApplicationService from "./service"

export default Module("sellerApplication", {
  service: SellerApplicationService,
})
