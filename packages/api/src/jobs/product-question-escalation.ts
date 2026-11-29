import { MedusaContainer } from "@medusajs/framework/types"
import { PRODUCT_QA_MODULE } from "../modules/product-qa/service"

const ESCALATE_AFTER_MS = 48 * 3600 * 1000

/**
 * Runs every hour: pending product questions older than 48h get flagged
 * (escalated_at) so staff can chase the seller manually (WhatsApp). The
 * question stays pending - the seller can still answer it in the portal.
 */
export default async function productQuestionEscalationJob(
  container: MedusaContainer
) {
  const qa = container.resolve(PRODUCT_QA_MODULE) as any
  const cutoff = new Date(Date.now() - ESCALATE_AFTER_MS)

  const stale = await qa.listProductQuestions({
    status: "pending",
    escalated_at: null,
    created_at: { $lt: cutoff },
  })

  if (!stale.length) return

  await qa.updateProductQuestions(
    stale.map((q: any) => ({ id: q.id, escalated_at: new Date() }))
  )

  const logger = container.resolve("logger")
  logger.warn(
    `[product-questions] ${stale.length} question(s) unanswered for 48h+ - seller outreach needed`
  )
}

export const config = {
  name: "product-question-escalation",
  schedule: "0 * * * *",
}
