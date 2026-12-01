import { ExecArgs } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import {
  approveSellerWorkflow,
  createSellerAccountWorkflow,
  createSellerShippingOptionsWorkflow,
  createSellerStockLocationsWorkflow,
} from "@mercurjs/core/workflows"
import {
  createLocationFulfillmentSetWorkflow,
  createShippingProfilesWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"
import { createServiceZonesWorkflow } from "@medusajs/medusa/core-flows"

const SELLER_EMAIL = "kizo@hybreed.dev"
const SELLER_NAME = "Kizo Gadgets"
const WHATSAPP = "+237 653792221"
const CITY = "Buea"

export default async function seedKizoGadgets({ container }: ExecArgs) {
  const query = container.resolve("query") as any
  const link = container.resolve("link") as any
  const logger = container.resolve("logger") as any

  const { data: existingSellers } = await query.graph({
    entity: "seller",
    fields: ["id"],
    filters: { email: SELLER_EMAIL },
  })

  let sellerId = existingSellers[0]?.id as string | undefined

  if (!sellerId) {
    const { data: profiles } = await query.graph({
      entity: "shipping_profile",
      fields: ["id"],
      filters: {},
    })
    let shippingProfileId = profiles[0]?.id
    if (!shippingProfileId) {
      const {
        result: [p],
      } = await createShippingProfilesWorkflow(container).run({
        input: { data: [{ name: "Marketplace Shipping", type: "default" }] },
      })
      shippingProfileId = p.id
    }

    const authModuleService = container.resolve(Modules.AUTH) as any
    let authIdentityId: string
    const reg = await authModuleService.register("emailpass", {
      body: { email: SELLER_EMAIL, password: "supersecret" },
    })
    if (reg.success && reg.authIdentity) {
      authIdentityId = reg.authIdentity.id
    } else {
      const [pi] = await authModuleService.listProviderIdentities({
        entity_id: SELLER_EMAIL,
        provider: "emailpass",
      })
      authIdentityId = pi.auth_identity_id!
    }

    const { result: seller } = await createSellerAccountWorkflow(container).run(
      {
        input: {
          auth_identity_id: authIdentityId,
          member_email: SELLER_EMAIL,
          first_name: "Kizo",
          last_name: "Gadgets",
          seller: {
            name: SELLER_NAME,
            email: SELLER_EMAIL,
            phone: WHATSAPP,
            currency_code: "xaf",
            description:
              "Kizo Gadgets - phones, accessories and gadget deals. Based in Buea, Cameroon.",
            logo: `https://api.dicebear.com/9.x/initials/svg?seed=Kizo%20Gadgets`,
            metadata: {
              verified: true,
              location: `${CITY}, Cameroon`,
              city: CITY,
              whatsapp: WHATSAPP,
              business_type:
                "gadgets and electronics retail - phones, accessories, gadget deals",
            },
          },
        },
      }
    )
    sellerId = seller.id
    await approveSellerWorkflow(container).run({
      input: { seller_id: sellerId },
    })
    logger.info(`Seller created: ${sellerId}`)

    // --- stock location ---
    const { result: stockLocations } =
      await createSellerStockLocationsWorkflow(container).run({
        input: {
          seller_id: sellerId,
          locations: [
            {
              name: `${SELLER_NAME} Shop`,
              address: {
                city: CITY,
                country_code: "cm",
                address_1: CITY,
              },
            },
          ],
        },
      })
    const stockLocation = stockLocations[0]

    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: stockLocation.id },
      [Modules.FULFILLMENT]: { fulfillment_provider_id: "manual_manual" },
    })

    const { data: channels } = await query.graph({
      entity: "sales_channel",
      fields: ["id"],
      filters: {},
    })
    if (channels[0]?.id) {
      await linkSalesChannelsToStockLocationWorkflow(container).run({
        input: { id: stockLocation.id, add: [channels[0].id] },
      })
    }

    await createLocationFulfillmentSetWorkflow(container).run({
      input: {
        location_id: stockLocation.id,
        fulfillment_set_data: {
          name: `${SELLER_NAME} delivery`,
          type: "shipping",
        },
      },
    })

    const {
      data: [locWithSet],
    } = await query.graph({
      entity: "stock_location",
      fields: ["id", "fulfillment_sets.id"],
      filters: { id: stockLocation.id },
    })
    const fulfillmentSetId = locWithSet?.fulfillment_sets?.[0]?.id

    if (fulfillmentSetId) {
      const { result: zones } = await createServiceZonesWorkflow(container).run({
        input: {
          data: [
            {
              fulfillment_set_id: fulfillmentSetId,
              name: `${SELLER_NAME} zones`,
              geo_zones: [{ country_code: "cm", type: "country" as const }],
            },
          ],
        },
      })

      await createSellerShippingOptionsWorkflow(container).run({
        input: {
          seller_id: sellerId,
          shipping_options: [
            {
              name: "Standard Delivery",
              price_type: "flat",
              provider_id: "manual_manual",
              service_zone_id: zones[0].id,
              shipping_profile_id: shippingProfileId,
              type: {
                label: "Standard",
                description: "Delivery in 1-3 days.",
                code: "standard",
              },
              prices: [{ currency_code: "xaf", amount: 1000 }],
              rules: [
                { attribute: "enabled_in_store", value: "true", operator: "eq" },
                { attribute: "is_return", value: "false", operator: "eq" },
              ],
            },
          ],
        },
      })
    }
  } else {
    logger.info(`Seller already exists: ${sellerId}`)
  }

  logger.info(`Kizo Gadgets seed complete — seller ${sellerId}`)
}
