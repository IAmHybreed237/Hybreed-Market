import { MedusaService } from "@medusajs/framework/utils"

import SearchSynonym from "./models/synonym"

export const SEARCH_MODULE = "hbSearch"

class SearchService extends MedusaService({
  SearchSynonym,
}) {}

export default SearchService
