// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { PRODUCT_QA_MODULE } from "../../../../../modules/product-qa/service"

/**
 * POST /store/product-questions/:id/vote — "was this answer helpful?"
 * Body: { vote: "up" | "down" }. One vote per customer — re-voting the same
 * way removes it, voting the other way flips it. Tallies live in the
 * question's metadata alongside a per-voter map.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }
  const vote = String(req.body?.vote ?? "")
  if (vote !== "up" && vote !== "down") {
    res.status(400).json({ message: "vote must be \"up\" or \"down\"" })
    return
  }

  const qa = req.scope.resolve(PRODUCT_QA_MODULE) as any
  const question = await qa
    .retrieveProductQuestion(req.params.id as string)
    .catch(() => null)
  if (!question) {
    res.status(404).json({ message: "Question not found" })
    return
  }

  const meta = (question.metadata ?? {}) as {
    votes?: Record<string, "up" | "down">
    helpful_up?: number
    helpful_down?: number
  }
  const votes = { ...(meta.votes ?? {}) }
  const prev = votes[customerId]

  if (prev === vote) {
    delete votes[customerId] // tapping the same thumb again un-votes
  } else {
    votes[customerId] = vote
  }

  const tally = { up: 0, down: 0 }
  for (const v of Object.values(votes)) tally[v]++

  await qa.updateProductQuestions({
    id: question.id,
    metadata: {
      ...meta,
      votes,
      helpful_up: tally.up,
      helpful_down: tally.down,
    },
  })

  res.json({
    helpful_up: tally.up,
    helpful_down: tally.down,
    my_vote: votes[customerId] ?? null,
  })
}
