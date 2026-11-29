import { ExecArgs } from "@medusajs/framework/types"
import { SEARCH_MODULE } from "../modules/search/service"
import { SYNONYM_GROUPS } from "../lib/search-synonyms"

/**
 * Seeds the search_synonym table with the built-in FR/EN synonym groups.
 * Rows are editable afterwards — the search route merges DB rows over the
 * built-in defaults, so new terms can be added without a deploy.
 */
export default async function seedSearchSynonyms({ container }: ExecArgs) {
  const logger = container.resolve("logger") as any
  const search = container.resolve(SEARCH_MODULE) as any

  const existing = await search.listSearchSynonyms({}, { take: 1000 })
  const have = new Set(
    (existing ?? []).map((r: any) => String(r.term).toLowerCase()),
  )

  let created = 0
  for (const group of SYNONYM_GROUPS) {
    const terms = [...new Set(group.map(t => t.trim().toLowerCase()))].filter(
      Boolean,
    )
    if (terms.length < 2) continue
    // every member gets a row whose aliases are the rest of the group, so
    // lookups work whether the user types the canonical term or an alias
    for (const term of terms) {
      if (have.has(term)) continue
      const rowAliases = terms.filter(t => t !== term)
      await search.createSearchSynonyms({
        term,
        aliases: rowAliases,
      })
      have.add(term)
      created++
    }
  }

  logger.info(`search synonyms seeded: ${created} new rows`)
}
