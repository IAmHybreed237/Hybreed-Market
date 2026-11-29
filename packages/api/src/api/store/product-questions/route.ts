// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { PRODUCT_QA_MODULE } from "../../../modules/product-qa/service"
import { sendPush } from "../../../lib/push"
import {
  checkContactInfo,
  CONTACT_BLOCK_MESSAGE,
  recordContactViolation,
} from "../../../lib/contact-guard"

const MAX_PENDING_PER_CUSTOMER = 10

/**
 * GET /store/product-questions?product_id=...&status=answered
 * Public answers are product content shown on the PDP. Pending questions are
 * only visible to their author (auth required) - they are not public.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const productId = req.query.product_id as string | undefined
  if (!productId) {
    res.status(400).json({ message: "product_id is required" })
    return
  }
  const qa = req.scope.resolve(PRODUCT_QA_MODULE) as any
  const status = req.query.status ? String(req.query.status) : "answered"

  const filters: Record<string, unknown> = { product_id: productId, status }
  if (status === "pending") {
    // pending questions are private to the asker
    const customerId = req.auth_context?.actor_id as string | undefined
    if (!customerId) {
      res.json({ questions: [] })
      return
    }
    filters.customer_id = customerId
  }

  const questions = await qa.listProductQuestions(filters, {
    order: { created_at: "DESC" },
    take: 50,
  })
  const voterId = req.auth_context?.actor_id as string | undefined
  res.json({
    questions: (questions ?? []).map((q: any) => {
      const meta = (q.metadata ?? {}) as {
        votes?: Record<string, "up" | "down">
        helpful_up?: number
        helpful_down?: number
      }
      const { votes, ...rest } = meta
      return {
        ...q,
        metadata: Object.keys(rest).length ? rest : null,
        helpful_up: meta.helpful_up ?? 0,
        helpful_down: meta.helpful_down ?? 0,
        my_vote: voterId ? votes?.[voterId] ?? null : null,
      }
    }),
  })
}

/**
 * POST /store/product-questions - ask a question about a product.
 * Requires customer auth (guests go through the signup sheet first).
 * Body: { product_id, body, author_name? }
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Sign in to ask a question" })
    return
  }

  const productId = String(req.body?.product_id ?? "")
  const body = String(req.body?.body ?? "").trim()
  if (!productId || body.length < 5) {
    res.status(400).json({ message: "product_id and a question (5+ chars) are required" })
    return
  }
  if (body.length > 1000) {
    res.status(400).json({ message: "Question is too long" })
    return
  }

  // no off-platform contact details in public-facing text
  const check = checkContactInfo(body)
  if (check.verdict !== "clean") {
    await recordContactViolation(req.scope, { customerId }, check.reason ?? "")
    res.status(400).json({ message: CONTACT_BLOCK_MESSAGE })
    return
  }

  const qa = req.scope.resolve(PRODUCT_QA_MODULE) as any

  const [, pendingCount] = await qa.listAndCountProductQuestions({
    customer_id: customerId,
    status: "pending",
  })
  if (pendingCount >= MAX_PENDING_PER_CUSTOMER) {
    res
      .status(429)
      .json({ message: "You have too many unanswered questions - please wait for replies" })
    return
  }

  // resolve the product's seller so the question lands in their queue —
  // the product↔seller link is isList, so it resolves as "sellers"
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "sellers.id"],
    filters: { id: productId },
  })
  const product = products?.[0] as
    | { id: string; sellers?: { id: string }[] | null }
    | undefined
  if (!product) {
    res.status(404).json({ message: "Product not found" })
    return
  }
  const sellerId = product.sellers?.[0]?.id ?? null

  const question = await qa.ask({
    productId,
    sellerId,
    customerId,
    authorName: String(req.body?.author_name ?? "").trim() || "Hybreed customer",
    body,
  })

  // ping the seller's devices - a pending question waits on them
  if (sellerId) {
    await sendPush(
      req.scope,
      {
        title: "New question from a buyer",
        body: body.length > 100 ? `${body.slice(0, 100)}…` : body,
        url: "/seller/product-questions",
      },
      { sellerId }
    ).catch(() => {})
  }

  res.status(201).json({ question })
}
