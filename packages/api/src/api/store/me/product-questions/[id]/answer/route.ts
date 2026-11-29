// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_QA_MODULE } from "../../../../../../modules/product-qa/service"
import { resolveSellerId } from "../../../../../../lib/me-seller"
import { notify } from "../../../../../../lib/notify"
import { sendPush } from "../../../../../../lib/push"
import {
  checkContactInfo,
  CONTACT_BLOCK_MESSAGE,
  recordContactViolation,
} from "../../../../../../lib/contact-guard"

/**
 * POST /store/me/product-questions/:id/answer — the seller answers a buyer's
 * question from the mobile app. Mirrors the vendor portal route; only
 * questions belonging to this seller can be answered.
 * Body: { answer }
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const sellerId = await resolveSellerId(req)
  if (!sellerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }

  const answer = String((req.body as any)?.answer ?? "").trim()
  if (answer.length < 2 || answer.length > 2000) {
    res
      .status(400)
      .json({ message: "An answer between 2 and 2000 characters is required" })
    return
  }

  const check = checkContactInfo(answer)
  if (check.verdict !== "clean") {
    await recordContactViolation(req.scope, { sellerId }, check.reason ?? "")
    res.status(400).json({ message: CONTACT_BLOCK_MESSAGE })
    return
  }

  const qa = req.scope.resolve(PRODUCT_QA_MODULE) as any
  const question = await qa
    .retrieveProductQuestion(req.params.id)
    .catch(() => null)
  if (!question || question.seller_id !== sellerId) {
    res.status(404).json({ message: "Question not found" })
    return
  }
  if (question.status === "answered") {
    res.status(409).json({ message: "Already answered" })
    return
  }

  const updated = await qa.answer({
    id: question.id,
    answer,
    answeredBy: "seller",
  })

  // let the buyer know — in-app notification + push (never throws)
  if (question.customer_id) {
    await notify(req.scope, {
      customer_id: question.customer_id,
      type: "seller",
      title: "Your question was answered",
      body:
        question.body.length > 80
          ? `${question.body.slice(0, 80)}…`
          : question.body,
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

  res.json({ question: updated })
}
