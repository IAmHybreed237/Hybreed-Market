import { ExecArgs } from "@medusajs/framework/types"
import job from "../jobs/personalization-aggregation"

/**
 * One-off: run the hourly personalization job on demand (dev/ops use).
 *   bunx medusa exec ./src/scripts/run-personalization-job.ts
 */
export default async function runJob({ container }: ExecArgs) {
  await job(container)
}
