// @ts-nocheck
import { MedusaContainer } from "@medusajs/framework/types"
import {
  ContainerRegistrationKeys,
  generateJwtToken,
  Modules,
} from "@medusajs/framework/utils"

export const WHATSAPP_PROVIDER_ID = "whatsapp"

// Normalizes to digits-only with the 237 country code so the same person
// always maps to the same identity regardless of how they typed it.
export const normalizeWhatsapp = (raw: string): string | null => {
  let digits = raw.replace(/[^\d]/g, "")
  if (!digits) return null
  if (digits.startsWith("00237")) digits = digits.slice(2)
  if (digits.length === 9 && digits.startsWith("6")) digits = `237${digits}`
  if (digits.length === 12 && digits.startsWith("237")) return digits
  return digits.length >= 9 ? digits : null
}

export const whatsappSynthEmail = (whatsapp: string) =>
  `wa${whatsapp}@whatsapp.hybreed`

/**
 * Finds the customer that owns this WhatsApp number, or null when the number
 * has never verified. Resolution order mirrors the auth route: auth identity
 * → deterministic synthetic email.
 */
export const findCustomerByWhatsapp = async (
  scope: MedusaContainer,
  whatsapp: string,
) => {
  const authModule = scope.resolve(Modules.AUTH)
  const customerModule = scope.resolve(Modules.CUSTOMER)

  const identities = await authModule.listAuthIdentities({
    provider_identities: {
      entity_id: whatsapp,
      provider: WHATSAPP_PROVIDER_ID,
    },
  })
  const identity = identities?.[0] ?? null

  const customerId = identity?.app_metadata?.customer_id as string | undefined
  if (customerId) {
    const customer = await customerModule
      .retrieveCustomer(customerId)
      .catch(() => null)
    if (customer) return { customer, identity }
  }

  const byEmail = await customerModule.listCustomers({
    email: whatsappSynthEmail(whatsapp),
  })
  return { customer: byEmail?.[0] ?? null, identity }
}

/** Creates the customer + whatsapp auth identity for a verified number. */
export const createCustomerForWhatsapp = async (
  scope: MedusaContainer,
  whatsapp: string,
  name: string,
) => {
  const customerModule = scope.resolve(Modules.CUSTOMER)
  const customer = await customerModule.createCustomers({
    first_name: name,
    phone: whatsapp,
    email: whatsappSynthEmail(whatsapp),
    metadata: { whatsapp },
  })
  return customer
}

/** Idempotent identity bookkeeping, then mints a customer-scoped JWT. */
export const mintCustomerToken = async (
  scope: MedusaContainer,
  whatsapp: string,
  customer: any,
  identity?: any,
) => {
  const authModule = scope.resolve(Modules.AUTH)

  if (!identity) {
    identity = await authModule.createAuthIdentities({
      provider_identities: [
        { entity_id: whatsapp, provider: WHATSAPP_PROVIDER_ID },
      ],
      app_metadata: { customer_id: customer.id },
    })
  } else if (identity.app_metadata?.customer_id !== customer.id) {
    await authModule
      .updateAuthIdentities({
        id: identity.id,
        app_metadata: {
          ...(identity.app_metadata ?? {}),
          customer_id: customer.id,
        },
      })
      .catch(() => {})
  }

  const config = scope.resolve(ContainerRegistrationKeys.CONFIG_MODULE)
  const { http } = config.projectConfig
  const token = generateJwtToken(
    {
      actor_id: customer.id,
      actor_type: "customer",
      auth_identity_id: identity?.id ?? "",
      auth_provider: WHATSAPP_PROVIDER_ID,
      app_metadata: { customer_id: customer.id },
    },
    {
      secret: http.jwtSecret,
      expiresIn: http.jwtExpiresIn ?? "90d",
      jwtOptions: http.jwtOptions,
    }
  )
  return token
}
