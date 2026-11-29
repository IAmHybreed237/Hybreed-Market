import { MedusaService } from "@medusajs/framework/utils"
import HiddenProduct from "./models/hidden-product"
import ProductReport from "./models/product-report"

export const PRODUCT_FEEDBACK_MODULE = "productFeedback"

class ProductFeedbackService extends MedusaService({
  HiddenProduct,
  ProductReport,
}) {}

export default ProductFeedbackService
