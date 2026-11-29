import { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import {
  createCustomerForWhatsapp,
  findCustomerByWhatsapp,
  normalizeWhatsapp,
} from "../lib/whatsapp-auth"

/**
 * When a seller is created — through the concierge pipeline, the admin
 * dashboard, or vendor self-registration — make sure a customer account
 * exists for their WhatsApp number and is linked to the shop. The seller
 * then signs into the app with WhatsApp and lands straight on "My Shop";
 * no second registration. Accounts we provision take the shop name as the
 * display name.
 */
export default async function sellerCustomerLink({
  event,
  container,
}: SubscriberArgs<{ id: string }>) {
  const sellerId = event.data?.id
  if (!sellerId) return

  const logger = container.resolve("logger") as any
  try {
    const sellerModule = container.resolve("seller") as any
    const [seller] = await sellerModule.listSellers({ id: sellerId })
    if (!seller) return

    const raw =
      seller.phone ??
      (seller.metadata?.whatsapp as string | undefined) ??
      (seller.metadata?.phone as string | undefined)
    const whatsapp = raw ? normalizeWhatsapp(String(raw)) : null
    if (!whatsapp) return // no number on the seller record - nothing to provision

    const { customer } = await findCustomerByWhatsapp(container as any, whatsapp)
    const account =
      customer ??
      (await createCustomerForWhatsapp(container as any, whatsapp, seller.name))
    if (!account || account.metadata?.seller_id === seller.id) return

    const customerModule = container.resolve("customer") as any
    await customerModule.updateCustomers(account.id, {
      metadata: { ...(account.metadata ?? {}), seller_id: seller.id },
    })
    logger.info(
      `seller-customer-link: linked seller ${seller.id} to customer ${account.id}`
    )
  } catch (e) {
    logger.error(`seller-customer-link failed for ${sellerId}: ${e}`)
  }
}

export const config: SubscriberConfig = {
  event: ["seller.created", "seller.updated"],
}
