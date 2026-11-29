import { MedusaService } from "@medusajs/framework/utils"
import SellerApplication from "./models/application"

export const SELLER_APPLICATION_MODULE = "sellerApplication"

export default class SellerApplicationService extends MedusaService({
  SellerApplication,
}) {}
