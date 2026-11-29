import { Module } from "@medusajs/framework/utils"
import SiteFlagsService from "./service"

export default Module("siteFlags", { service: SiteFlagsService })
