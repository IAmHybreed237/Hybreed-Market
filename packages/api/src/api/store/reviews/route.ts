import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { createReviewWorkflow } from "@mercurjs/core/workflows"
import {
  checkContactInfo,
  CONTACT_BLOCK_MESSAGE,
  recordContactViolation,
} from "../../../lib/contact-guard"

/**
 * POST /store/reviews - create a product review for a delivered order item.
 * Body: { order_id, product_id, rating (1-5), customer_note? }
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customerId = (req as any).auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }

  const body = (req.body ?? {}) as Record<string, unknown>
  const orderId = String(body.order_id ?? "")
  const productId = String(body.product_id ?? "")
  const rating = Number(body.rating)
  const customerNote =
    typeof body.customer_note === "string" && body.customer_note.trim()
      ? body.customer_note.trim()
      : null

  if (!orderId || !productId) {
    res.status(400).json({ message: "order_id and product_id are required" })
    return
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400).json({ message: "rating must be an integer between 1 and 5" })
    return
  }

  if (customerNote) {
    // reviews are public — no off-platform contact details in them either
    const check = checkContactInfo(customerNote)
    if (check.verdict !== "clean") {
      await recordContactViolation(req.scope, { customerId }, check.reason ?? "")
      res.status(400).json({ message: CONTACT_BLOCK_MESSAGE })
      return
    }
  }

  try {
    const { result } = await createReviewWorkflow(req.scope).run({
      input: {
        order_id: orderId,
        reference: "product",
        reference_id: productId,
        rating,
        customer_note: customerNote,
        customer_id: customerId,
      },
    })
    res.status(201).json({ review: result })
  } catch (err: any) {
    res.status(400).json({
      message: err?.message ?? "Could not create review",
    })
  }
}
