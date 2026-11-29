import { ExecArgs } from "@medusajs/framework/types"
import { TRENDING_MODULE } from "../modules/trending/service"

export default async function testAgg({ container }: ExecArgs) {
  const service = container.resolve(TRENDING_MODULE)
  const result = await service.aggregate()
  console.log("AGGREGATE RESULT:", JSON.stringify(result))
  const profile = await service.getProfile("dev_verify1")
  console.log(
    "PROFILE events:",
    profile?.events_count,
    "cats:",
    JSON.stringify(profile?.category_scores ?? null),
    "terms:",
    JSON.stringify(profile?.search_terms ?? null)
  )
}
