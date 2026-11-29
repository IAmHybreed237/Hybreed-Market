import { Module } from "@medusajs/framework/utils"
import ProductFeedbackService from "./service"

export default Module("productFeedback", {
  service: ProductFeedbackService,
})
