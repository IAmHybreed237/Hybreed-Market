import { Module } from "@medusajs/framework/utils"

import SearchService from "./service"

export default Module("hbSearch", {
  service: SearchService,
})
