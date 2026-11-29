// @ts-nocheck
import { randomBytes } from "crypto"
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { Modules } from "@medusajs/framework/utils"
import {
  approveSellerWorkflow,
  createSellerAccountWorkflow,
} from "@mercurjs/core/workflows"
import { SELLER_APPLICATION_MODULE } from "../../../../modules/seller-application/service"
import { notify } from "../../../../lib/notify"
import { sendPush } from "../../../../lib/push"

const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 40) || "shop"

/**
 * POST /admin/seller-applications/:id — move an application through the
 * concierge pipeline.
 * Body: { status: "confirmed"|"cancelled"|"completed", scheduled_at?, agent_notes? }
 *
 * "confirmed" sets the visit/call slot and tells the applicant.
 * "completed" is the moment onboarding happened: we create + approve the
 * seller account, link it to their customer profile, and notify them.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const id = req.params.id as string
  const status = req.body?.status as string
  if (!["confirmed", "cancelled", "completed"].includes(status)) {
    res.status(400).json({ message: "status must be confirmed|cancelled|completed" })
    return
  }

  const appService = req.scope.resolve(SELLER_APPLICATION_MODULE)
  const application = await appService
    .retrieveSellerApplication(id)
    .catch(() => null)
  if (!application) {
    res.status(404).json({ message: "Application not found" })
    return
  }
  if (["completed", "cancelled"].includes(application.status)) {
    res
      .status(400)
      .json({ message: `Application already ${application.status}` })
    return
  }

  const updates: Record<string, unknown> = {
    id,
    status,
    agent_notes:
      req.body?.agent_notes !== undefined
        ? String(req.body.agent_notes ?? "")
        : application.agent_notes,
  }

  // ---- confirmed: lock the visit/call slot ----
  if (status === "confirmed") {
    const scheduledRaw = req.body?.scheduled_at
    const scheduledAt =
      scheduledRaw && !Number.isNaN(new Date(scheduledRaw).getTime())
        ? new Date(scheduledRaw)
        : null
    if (!scheduledAt) {
      res
        .status(400)
        .json({ message: "scheduled_at is required to confirm" })
      return
    }
    updates.scheduled_at = scheduledAt
    await appService.updateSellerApplications(updates)

    const when = scheduledAt.toLocaleString("en-GB", {
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    })
    const title =
      application.channel === "visit"
        ? "Your seller visit is confirmed"
        : "Your onboarding call is confirmed"
    const body =
      application.channel === "visit"
        ? `Our agent will meet you ${when}. Keep your phone close - they will call first.`
        : `We will call you ${when} to set up your shop. Keep your phone close.`
    await notify(req.scope, {
      customer_id: application.customer_id,
      type: "seller",
      title,
      body,
      link: "/become-seller",
    })
    await sendPush(
      req.scope,
      { title, body, url: "/become-seller" },
      { customerId: application.customer_id }
    ).catch(() => {})

    res.json({ ok: true })
    return
  }

  // ---- cancelled ----
  if (status === "cancelled") {
    await appService.updateSellerApplications(updates)
    res.json({ ok: true })
    return
  }

  // ---- completed: onboarding done → create + approve the shop ----
  const customerModule = req.scope.resolve("customer") as any
  const [customer] = await customerModule.listCustomers({
    id: application.customer_id,
  })
  if (customer?.metadata?.seller_id) {
    // already linked - just close the application
    await appService.updateSellerApplications({
      ...updates,
      seller_id: customer.metadata.seller_id,
    })
    res.json({ ok: true, seller_id: customer.metadata.seller_id })
    return
  }

  const firstName = customer?.first_name ?? "Seller"
  const lastName = customer?.last_name ?? ""
  const memberEmail = `seller-${id.slice(-8).toLowerCase()}@whatsapp.hybreed`
  const password = randomBytes(16).toString("hex")

  const authModule = req.scope.resolve(Modules.AUTH)
  const reg = await authModule.register("emailpass", {
    body: { email: memberEmail, password },
  })
  const authIdentityId =
    reg?.authIdentity?.id ??
    (await authModule
      .listProviderIdentities({ entity_id: memberEmail, provider: "emailpass" })
      .then((pi: any) => pi?.[0]?.auth_identity_id))
  if (!authIdentityId) {
    res.status(500).json({ message: "Could not create seller credentials" })
    return
  }

  let seller: any
  try {
    const { result } = await createSellerAccountWorkflow(
      req.scope as any
    ).run({
      input: {
        auth_identity_id: authIdentityId,
        member_email: memberEmail,
        first_name: firstName,
        last_name: lastName || undefined,
        seller: {
          name: application.business_name,
          handle: `${slugify(application.business_name)}-${id.slice(-6).toLowerCase()}`,
          email: memberEmail,
          phone: application.contact_phone ?? customer?.phone ?? undefined,
          currency_code: "xaf",
          description: `${application.business_name} — ${application.what_they_sell}. Onboarded ${application.channel === "visit" ? "in person" : "by phone"} in ${application.city}.`,
          metadata: {
            onboarded_via: "concierge",
            city: application.city,
            application_id: id,
            customer_id: application.customer_id,
          },
        },
      },
    })
    seller = result
  } catch (e) {
    const logger = req.scope.resolve("logger")
    logger.error(`seller-applications: createSellerAccount failed: ${e}`)
    res
      .status(500)
      .json({ message: "Could not create the seller account", error: String(e) })
    return
  }

  // onboarding IS the approval - the shop goes live immediately
  await approveSellerWorkflow(req.scope as any)
    .run({ input: { seller_id: seller.id } })
    .catch((e: any) =>
      req.scope.resolve("logger").warn(`approveSellerWorkflow: ${e}`)
    )

  await appService.updateSellerApplications({
    ...updates,
    seller_id: seller.id,
  })

  await customerModule
    .updateCustomers(application.customer_id, {
      metadata: { ...(customer?.metadata ?? {}), seller_id: seller.id },
    })
    .catch(() => {})

  const title = "Your shop is live"
  const body = `${application.business_name} is approved - you can start selling on Hybreed.`
  await notify(req.scope, {
    customer_id: application.customer_id,
    type: "seller",
    title,
    body,
    link: "/become-seller",
  })
  await sendPush(
    req.scope,
    { title, body, url: "/become-seller" },
    { customerId: application.customer_id }
  ).catch(() => {})

  res.json({ ok: true, seller_id: seller.id })
}
