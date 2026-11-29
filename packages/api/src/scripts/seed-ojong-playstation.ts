import { ExecArgs } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import type { CreateOfferDTO } from "@mercurjs/types"
import {
  approveSellerWorkflow,
  createOffersWorkflow,
  createProductsWorkflow,
  createSellerAccountWorkflow,
  createSellerShippingOptionsWorkflow,
  createSellerStockLocationsWorkflow,
} from "@mercurjs/core/workflows"
import {
  createLocationFulfillmentSetWorkflow,
  createProductCategoriesWorkflow,
  createServiceZonesWorkflow,
  createShippingProfilesWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"

const SELLER_EMAIL = "ojong@hybreed.dev"
const SELLER_PASSWORD = "supersecret"

const DESCRIPTION = `Unleash the Beast. Tear Into Action.

Step into the shoes of Logan and experience relentless, claw-slashing combat with the PlayStation®5 Digital Edition – Marvel's Wolverine Battle Yellow Limited Edition Bundle. Designed in collaboration with Insomniac Games, Marvel Games, and acclaimed comic book artist Jock, this collector's console celebrates the launch of Marvel's Wolverine on PS5.

Exclusive Limited Edition Design
- Iconic Battle Yellow Aesthetics: Inspired by Wolverine's classic yellow-and-black suit and Insomniac's Battle Reborn suit design, the console features a striking matte black and Battle Yellow finish.
- Claw-Slashed Artistry: The custom console covers showcase bold artwork of Wolverine alongside translucent claw-mark cutouts that let you peek directly beneath the hood of the hardware.
- Matching Limited Edition DualSense® Controller: Includes a custom-designed DualSense wireless controller featuring matching Battle Yellow accents and aggressive claw-slash motifs across the touchpad and grips.

Next-Gen PS5® Performance
- Slim Digital Chassis: Built on the sleek, compact PS5 Digital Edition form factor (CFI-2100 model group) with no disc drive for a streamlined, all-digital gaming library.
- Ultra-High-Speed 825GB SSD: Jump straight into Wolverine's globe-trotting adventure - from Canada and Japan to Madripoor - with near-instant load times.
- Feel Every Slash: Experience visceral combat through the DualSense controller's haptic feedback and adaptive triggers, paired with immersive spatial soundscapes powered by Tempest 3D AudioTech.
- Stunning Visuals: Supports up to 4K resolution at 120Hz, HDR technology, and hardware-accelerated ray tracing.

Included Game & Digital Bonus Content
This bundle includes a digital voucher for the full version of Marvel's Wolverine, plus exclusive digital pre-order bonus content:
- Early Unlock: Classic Brown Suit
- Early Unlock: Reflective Claws
- 1 Technique Point
- 4 PlayStation®Network Avatars

What's in the Box?
- Limited Edition PlayStation®5 Digital Edition Console (825GB SSD)
- Limited Edition DualSense® Wireless Controller - Marvel's Wolverine Battle Yellow
- Marvel's Wolverine Full Game Voucher (including digital bonus content)
- 2 Horizontal Stand Feet
- HDMI® Cable
- AC Power Cord
- USB Cable
- Printed Materials / User Manual
- ASTRO's PLAYROOM (Pre-installed game)

Technical Specifications
- Model Group: PS5 Digital Edition (CFI-2100 Slim Chassis)
- Storage: 825GB Custom NVMe SSD (expandable via M.2 SSD slot)
- CPU / GPU: 8-Core AMD Ryzen™ "Zen 2" / AMD Radeon™ RDNA 2-based graphics engine
- Memory: 16GB GDDR6
- Ports: 1x USB Type-A (SuperSpeed 10Gbps), 2x USB Type-C (Hi-Speed & SuperSpeed 10Gbps), 1x HDMI™ 2.1 Out, Ethernet (Gigabit LAN), Disc Drive Expansion Port
- Connectivity: Wi-Fi 6 (802.11ax), Bluetooth® 5.1
- Dimensions & Weight: Approx. 35.8 × 21.6 × 8.0 cm | 2.6 kg
- Age Rating: PEGI 18 / USK 18`

export default async function seedOjongPlaystation({ container }: ExecArgs) {
  const query = container.resolve("query") as any
  const link = container.resolve("link") as any
  const logger = container.resolve("logger") as any

  // ============================ SELLER ============================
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
      body: { email: SELLER_EMAIL, password: SELLER_PASSWORD },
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

    const { result: seller } = await createSellerAccountWorkflow(container).run({
      input: {
        auth_identity_id: authIdentityId,
        member_email: SELLER_EMAIL,
        first_name: "Ojong",
        last_name: "Playstation",
        seller: {
          name: "Ojong Playstation",
          email: SELLER_EMAIL,
          currency_code: "xaf",
          description:
            "Ojong Playstation - gaming hardware, software and accessories. Consoles, games, controllers and gaming gear. Based in Buea, Cameroon.",
          logo: `https://api.dicebear.com/9.x/initials/svg?seed=Ojong%20Playstation`,
          metadata: {
            verified: false,
            location: "Buea, Cameroon",
            business_type:
              "gaming hardware, software and accessories - consoles, games, controllers",
          },
        },
      },
    })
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
              name: "Ojong Playstation Shop",
              address: {
                city: "Buea",
                country_code: "cm",
                address_1: "Buea",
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
          name: "Ojong Playstation delivery",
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
              name: "Ojong Playstation zones",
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

  // ============================ PRODUCT ============================
  const { data: members } = await query.graph({
    entity: "member",
    fields: ["id"],
    filters: { email: SELLER_EMAIL },
  })
  const memberId = members[0]?.id
  if (!memberId) throw new Error("Ojong Playstation member not found")

  const { data: locs } = await query.graph({
    entity: "stock_location",
    fields: ["id"],
    filters: { name: "Ojong Playstation Shop" },
  })
  const stockLocation = locs[0]
  if (!stockLocation) throw new Error("Ojong Playstation stock location not found")

  const { data: profiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
    filters: {},
  })
  const shippingProfileId = profiles[0]?.id
  if (!shippingProfileId) throw new Error("No shipping profile found")

  // --- categories: Electronics & Gaming > Gaming Consoles ---
  const ensureCategory = async (
    name: string,
    handle: string,
    parentId?: string
  ) => {
    const { data } = await query.graph({
      entity: "product_category",
      fields: ["id"],
      filters: { handle },
    })
    if (data[0]) return data[0].id
    const { result } = await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: [
          {
            name,
            handle,
            is_active: true,
            parent_category_id: parentId,
          },
        ],
      },
    })
    return result[0].id
  }

  const electronicsId = await ensureCategory(
    "Electronics & Gaming",
    "electronics-gaming"
  )
  const gamingId = await ensureCategory(
    "Gaming Consoles",
    "gaming-consoles",
    electronicsId
  )

  const handle = "ps5-marvels-wolverine-battle-yellow-bundle"
  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["id"],
    filters: { handle },
  })
  if (existingProducts[0]) {
    logger.info(`Product already exists: ${existingProducts[0].id}`)
    return
  }

  const images = [
    "/images/ojong-ps5/a.jpg",
    "/images/ojong-ps5/designer-8.png",
    "/images/ojong-ps5/designer-9.png",
    "/images/ojong-ps5/designer-10.png",
    "/images/ojong-ps5/designer-11.png",
  ]

  const { result: products } = await createProductsWorkflow(container).run({
    input: {
      created_by: memberId,
      products: [
        {
          title:
            "PlayStation®5 Digital Edition – Marvel's Wolverine Battle Yellow Limited Edition Bundle (825GB)",
          handle,
          subtitle:
            "Limited Edition console + matching DualSense · Marvel's Wolverine game voucher · 825GB SSD",
          description: DESCRIPTION,
          status: "published",
          category_ids: [gamingId],
          thumbnail: images[0],
          images: images.map((url) => ({ url })),
          variants: [
            {
              title: "PlayStation 5 Digital Edition Bundle",
              sku: "OJONG-PS5-WOLVERINE-825",
              options: {},
            },
          ],
          seller_ids: [sellerId],
          metadata: {
            brand: "Sony / Marvel",
            condition: "New",
            platform: "PlayStation 5",
            edition: "Marvel's Wolverine Battle Yellow Limited Edition",
            storage: "825GB",
            includes_game: "Marvel's Wolverine (digital voucher)",
            model_group: "CFI-2100",
            age_rating: "PEGI 18 / USK 18",
          },
        },
      ],
    } as any,
  })
  const product = products[0]

  const { data: prod } = await query.graph({
    entity: "product",
    fields: ["id", "variants.id", "variants.sku"],
    filters: { id: product.id },
  })
  const variants = (prod[0] as any).variants as { id: string; sku: string }[]

  const offers: CreateOfferDTO[] = variants.map((v) => ({
    seller_id: sellerId,
    created_by: memberId,
    sku: `OFFER-OJONG-${v.sku}`,
    variant_id: v.id,
    shipping_profile_id: shippingProfileId,
    inventory_items: [
      {
        sku: `OFFER-OJONG-${v.sku}`,
        stock_levels: [
          { location_id: stockLocation.id, stocked_quantity: 2 },
        ],
      },
    ],
    prices: [{ amount: 580000, currency_code: "xaf" }],
  }))

  await createOffersWorkflow(container).run({ input: { offers } })
  logger.info(
    `Product seeded: ${product.id} (${handle}), ${offers.length} offers @ 580,000 XAF`
  )
  logger.info("Ojong Playstation seed complete")
}
