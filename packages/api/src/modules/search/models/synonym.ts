import { model } from "@medusajs/framework/utils"

const SearchSynonym = model.define("search_synonym", {
  id: model.id().primaryKey(),
  term: model.text(),
  aliases: model.json(),
})

export default SearchSynonym
