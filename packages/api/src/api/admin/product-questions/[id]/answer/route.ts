// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_QA_MODULE } from "../../../../../modules/product-qa/service"
import { notify } from "../../../../../lib/notify"
import { sendPush } from "../../../../../lib/push"

/**
 * POST /admin/product-questions/:id/answer - staff post an answer after
 * chasing the seller (e.g. for escalated questions).
 * Body: { answer }
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id as string
  const answer = String(req.body?.answer ?? "").trim()
  if (!answer) {
    res.status(400).json({ message: "answer is required" })
    return
  }

  const qa = req.scope.resolve(PRODUCT_QA_MODULE) as any
  const question = await qa.answer({ id, answer, answeredBy: "admin" })

  if (question?.customer_id) {
    await notify(req.scope, {
      customer_id: question.customer_id,
      type: "seller",
      title: "Your question was answered",
      body:
        question.body?.length > 80
          ? `${question.body.slice(0, 80)}…`
          : question.body ?? "",
      link: "/notifications",
    })
    await sendPush(
      req.scope,
      {
        title: "Your question was answered",
        body: answer.length > 100 ? `${answer.slice(0, 100)}…` : answer,
        url: "/notifications",
      },
      { customerId: question.customer_id }
    ).catch(() => {})
  }

  res.json({ question })
}
