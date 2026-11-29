// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { SELLER_APPLICATION_MODULE } from "../../../modules/seller-application/service"

const BUEA = "buea"
const ACTIVE = ["new", "confirmed"]

/**
 * POST /store/seller-applications — concierge onboarding lead.
 * The customer asks to sell; for Buea an agent physically visits, elsewhere
 * we onboard by phone call. One active application per customer.
 *
 * Body: { business_name, what_they_sell, city, visit_location?,
 *         preferred_day?, preferred_slot?, has_physical_shop?, contact_phone? }
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }

  const appService = req.scope.resolve(SELLER_APPLICATION_MODULE)
  const customerModule = req.scope.resolve("customer") as any
  const [customer] = await customerModule.listCustomers({ id: customerId })
  if (customer?.metadata?.seller_id) {
    res
      .status(400)
      .json({ code: "already_seller", message: "You already have a shop" })
    return
  }

  const active = await appService.listSellerApplications({
    customer_id: customerId,
    status: ACTIVE,
  })
  if (active?.length) {
    res.status(400).json({
      code: "already_applied",
      message: "Your application is already in progress",
      application: active[0],
    })
    return
  }

  const businessName = String(req.body?.business_name ?? "").trim()
  const whatTheySell = String(req.body?.what_they_sell ?? "").trim()
  const city = String(req.body?.city ?? "").trim()
  const visitLocation = String(req.body?.visit_location ?? "").trim() || null
  const preferredSlot = ["morning", "afternoon", "evening"].includes(
    req.body?.preferred_slot
  )
    ? req.body.preferred_slot
    : null
  const preferredDayRaw = req.body?.preferred_day
  const preferredDay =
    preferredDayRaw && !Number.isNaN(new Date(preferredDayRaw).getTime())
      ? new Date(preferredDayRaw)
      : null
  const hasPhysicalShop = !!req.body?.has_physical_shop
  const contactPhone = String(req.body?.contact_phone ?? "").trim() || null

  if (!businessName || businessName.length > 80) {
    res.status(400).json({ message: "Tell us your shop name" })
    return
  }
  if (!whatTheySell || whatTheySell.length > 200) {
    res.status(400).json({ message: "Tell us what you want to sell" })
    return
  }
  if (!city || city.length > 60) {
    res.status(400).json({ message: "Pick your city" })
    return
  }
  const channel = city.toLowerCase() === BUEA ? "visit" : "call"
  if (channel === "visit" && !visitLocation) {
    res
      .status(400)
      .json({ message: "Where should our agent meet you? Add a landmark" })
    return
  }

  const application = await appService.createSellerApplications({
    customer_id: customerId,
    business_name: businessName,
    what_they_sell: whatTheySell,
    city,
    channel,
    visit_location: channel === "visit" ? visitLocation : null,
    preferred_day: preferredDay,
    preferred_slot: preferredSlot,
    has_physical_shop: hasPhysicalShop,
    contact_phone: contactPhone ?? customer?.phone ?? null,
    status: "new",
  })

  res.status(201).json({ application })
}
