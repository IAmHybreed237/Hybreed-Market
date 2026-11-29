// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { TRENDING_MODULE } from "../../../../modules/trending/service"

/**
 * POST /store/tracking/events — batched behavioral event ingestion.
 *
 * Accepts either a single event object (legacy shape) or { events: [...] }.
 * Tracking is never user-facing, so this endpoint is maximally forgiving:
 * junk rows are dropped silently and it always answers 200 — a client on a
 * flaky connection should never retry-storm because of a 4xx.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  try {
    const body = (req.body ?? {}) as any
    const rawEvents = Array.isArray(body.events)
      ? body.events
      : body.type
        ? [body]
        : []

    const service = req.scope.resolve(TRENDING_MODULE)
    const clean = service.sanitizeBatch(rawEvents)
    if (clean.length) {
      const customerId =
        (req.auth_context?.actor_id as string | undefined) ?? null
      await service.recordEvents(clean, customerId)
    }
  } catch {
    // swallow — tracking must never surface errors to the client
  }
  res.json({ ok: true })
}
