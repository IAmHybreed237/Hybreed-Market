import { ExecArgs } from "@medusajs/framework/types"
import type { CreateOfferDTO } from "@mercurjs/types"
import {
  approveSellerWorkflow,
  createOffersWorkflow,
  createSellerAccountWorkflow,
  createSellerShippingOptionsWorkflow,
  createSellerStockLocationsWorkflow,
  createProductsWorkflow,
} from "@mercurjs/core/workflows"
import {
  createLocationFulfillmentSetWorkflow,
  createServiceZonesWorkflow,
  createShippingProfilesWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
} from "@medusajs/medusa/core-flows"
import { Modules } from "@medusajs/framework/utils"
import { createProductCategoriesWorkflow } from "@medusajs/medusa/core-flows"

const SELLER_EMAIL = "ccfragrances@hybreed.dev"
const STATIC =
  process.env.FILE_BACKEND_URL ?? "http://localhost:9000/static"
const SELLER_PASSWORD = "supersecret"
const PRICE = 20000
const STOCK = 20

type Fragrance = {
  handle: string
  title: string
  brand: string
  subtitle: string
  description: string
  gender: string
  images: string[]
  concentration: string
  notes: { top: string; heart: string; base: string }
}

const FRAGRANCES: Fragrance[] = [
  {
    handle: "cc-exotica",
    title: "Convivium Paris – Exotica Extrait de Parfum (50ml)",
    brand: "Convivium Paris",
    subtitle: "Gourmand, Fruity & Amber · Unisex",
    description: `Exotica is a luminous, sun-drenched gourmand fragrance designed for lovers of sweet yet sophisticated scents. Opening with a warm, melting caramel accord, it quickly brightens with a vibrant splash of zesty citrus and fresh fruits before settling into a sensual, powdery base of white florals, amber, and smooth woods. Bold, modern, and long-lasting, it leaves an addictive trail suited for both daytime wear and warm evenings.`,
    gender: "Unisex",
    images: [`${STATIC}/images/cc-fragrances/exotica.png`],
    concentration: "Extrait de Parfum",
    notes: {
      top: "Caramel, Sweet Accord",
      heart: "Citrus, Fruity Notes",
      base: "White Flowers, Amber, Woody Notes, Powdery Accords",
    },
  },
  {
    handle: "cc-vanilla-dream",
    title: "Convivium Paris – Vanilla Dream Extrait de Parfum (50ml)",
    brand: "Convivium Paris",
    subtitle: "Creamy Gourmand & Vanilla · Unisex",
    description: `Vanilla Dream wraps the skin in a cozy, velvety cloud of warm vanilla and golden caramel. Crafted as a rich, lactonic gourmand fragrance (widely loved by fans of Bianco Latte), it balances sweet dessert-like warmth with soft balsamic resins, honeyed undertones, and clean white musk. Comforting yet undeniably elegant, this fragrance offers impressive longevity and a soft, inviting sillage.`,
    gender: "Unisex",
    images: [`${STATIC}/images/cc-fragrances/vanilla-dream.png`],
    concentration: "Extrait de Parfum",
    notes: {
      top: "Sweet Vanilla",
      heart: "Caramel, Balsamic Notes",
      base: "Honey, Powdery Notes, White Musk, Woody & Aromatic Accords",
    },
  },
  {
    handle: "cc-gourmandise-extreme",
    title: "Convivium Paris – Gourmandise Extrême Extrait de Parfum (50ml)",
    brand: "Convivium Paris",
    subtitle: "Sweet Spicy & Gourmand · Unisex",
    description: `Gourmandise Extrême is an indulgent, mouth-watering scent created for those who crave rich, decadent perfumes. A playful opening of airy whipped cream, juicy raspberry, and fresh melon leads into a warm, spiced heart of cinnamon and golden amber. Anchored by creamy sandalwood, patchouli, and sensual musk, it strikes an irresistible balance between sweet patisserie notes and warm oriental depth.`,
    gender: "Unisex",
    images: [`${STATIC}/images/cc-fragrances/gourmandise.png`],
    concentration: "Extrait de Parfum",
    notes: {
      top: "Whipped Cream, Raspberry, Melon",
      heart: "Cinnamon, Amber, Warm Spices",
      base: "Sandalwood, Patchouli, Musk",
    },
  },
  {
    handle: "cc-venitienne",
    title: "Convivium Paris – Vénitienne Extrait de Parfum (50ml)",
    brand: "Convivium Paris",
    subtitle: "Floral, Fruity & Musk · Women / Unisex",
    description: `Vénitienne captures timeless Parisian elegance with a radiant blend of delicate blossoms, ripe fruits, and warm amber. Sparkling citrus and sweet berries introduce a lush floral bouquet of jasmine, gardenia, and orange blossom, resting on a silky base of praline, amber, and soft woods. Refined, romantic, and effortlessly wearable, it transitions seamlessly from daily sophistication to special evening occasions.`,
    gender: "Women / Unisex",
    images: [`${STATIC}/images/cc-fragrances/venetienne.png`],
    concentration: "Extrait de Parfum",
    notes: {
      top: "Raspberry, Sweet Orange, Neroli",
      heart: "Jasmine, Gardenia, Orange Blossom",
      base: "Praline, Amber, Woody Notes, Soft Musk",
    },
  },
  {
    handle: "cpp-coco-vanille",
    title: "Collection Privée Paris – Coco Vanille Eau de Parfum (50ml)",
    brand: "Collection Privée Paris",
    subtitle: "Warm Floral, Citrus & Vanilla · Women / Unisex",
    description: `Coco Vanille blends bright Mediterranean citrus with intoxicating florals and rich, velvety vanilla. Sparkling notes of orange, mandarin, and bergamot open into a lush bouquet of Turkish rose, jasmine, and ylang-ylang. As it settles, deep patchouli, tonka bean, and creamy vanilla create a warm, confident signature with a memorable, long-lasting trail.`,
    gender: "Women / Unisex",
    images: [`${STATIC}/images/cc-fragrances/coco-vanille.png`],
    concentration: "Eau de Parfum",
    notes: {
      top: "Orange, Mandarin, Bergamot, Orange Blossom",
      heart: "Turkish Rose, Jasmine, Mimosa, Ylang-Ylang",
      base: "Vanilla, Patchouli, Tonka Bean, White Musk, Vetiver",
    },
  },
  {
    handle: "cpp-rose-vanille",
    title: "Collection Privée Paris – Rose Vanille Eau de Parfum (50ml)",
    brand: "Collection Privée Paris",
    subtitle: "Oriental Floral & Gourmand · Unisex",
    description: `Rose Vanille is a sensual, opulent fusion of sugared rose petals and rich, creamy vanilla. A crisp splash of fresh Italian lemon cuts through the sweetness at the opening, paving the way for a decadent heart of candied rose loukoum. Grounded by smooth cedarwood, intense vanilla, and white musk, this fragrance delivers luxurious projection and all-day staying power.`,
    gender: "Unisex",
    images: [`${STATIC}/images/cc-fragrances/rose-vanille.png`],
    concentration: "Eau de Parfum",
    notes: {
      top: "Italian Lemon, Fresh Water Accord",
      heart: "Rose Loukoum (Candied Rose & Sugar)",
      base: "Intense Vanilla, Cedarwood, White Musk",
    },
  },
  {
    handle: "cc-white-chocolate",
    title: "Convivium Paris – White Chocolate Extrait de Parfum (50ml)",
    brand: "Convivium Paris",
    subtitle: "Creamy Gourmand & Sweet · Unisex",
    description: `White Chocolate is a silky, enveloping gourmand scent crafted around rich cocoa butter, velvety milk accords, and warm Madagascar vanilla. Softly balanced with subtle nutty undertones, delicate white florals, and a touch of warm resin and patchouli, it feels smooth and refined rather than overly sugary. An ideal cold-weather or evening scent for anyone who loves creamy, skin-hugging perfumes.`,
    gender: "Unisex",
    images: [`${STATIC}/images/cc-fragrances/white-chocolate.png`],
    concentration: "Extrait de Parfum",
    notes: {
      top: "Creamy Milk Accord, Soft Vanilla",
      heart: "White Chocolate, Cocoa Butter, Subtle Nutty Notes",
      base: "Vanilla Bean, Patchouli, Warm Resins, Soft Musk",
    },
  },
  {
    handle: "cc-supreme-vanille",
    title: "Convivium Paris – Suprême Vanille Extrait de Parfum (50ml)",
    brand: "Convivium Paris",
    subtitle: "Amber Floral & Vanilla · Unisex",
    description: `Suprême Vanille pairs crisp fruity freshness with intoxicating white florals and a deep, amber-vanilla base. Juicy pear and bright bergamot introduce an opulent heart of ylang-ylang, jasmine, and tuberose, before melting into warm patchouli, golden amber, and clean white musk. Charismatic, smooth, and deeply alluring, it is built to turn heads from morning to night.`,
    gender: "Unisex",
    images: [
      `${STATIC}/images/cc-fragrances/supreme-vanille.png`,
      `${STATIC}/images/cc-fragrances/supreme-vanille-2.png`,
    ],
    concentration: "Extrait de Parfum",
    notes: {
      top: "Bergamot, Crisp Pear",
      heart: "Ylang-Ylang, Jasmine, Tuberose",
      base: "Vanilla, Amber, Patchouli, White Musk",
    },
  },
  {
    handle: "cc-black-lemon",
    title: "Convivium Paris – Black Lemon Extrait de Parfum (50ml)",
    brand: "Convivium Paris",
    subtitle: "Fresh Citrus, Fruity & Woody · Men / Unisex",
    description: `Black Lemon is a bold, energetic fragrance that contrasts crisp citrus and juicy fruit with smoky woods and warm amber. Inspired by iconic luxury fresh-woody scents (such as Creed Aventus), it opens with an invigorating burst of bergamot, crisp apple, pineapple, and blackcurrant. A refined heart of Moroccan jasmine, rose, and patchouli leads into a masculine, long-lasting base of oakmoss, amber, musk, and smooth vanilla.`,
    gender: "Men / Unisex",
    images: [`${STATIC}/images/cc-fragrances/black-lemon.png`],
    concentration: "Extrait de Parfum",
    notes: {
      top: "Bergamot, Pineapple, Crisp Apple, Blackcurrant",
      heart: "Patchouli, Moroccan Jasmine, Rose, Birch",
      base: "Amber, Musk, Oakmoss, Vanilla",
    },
  },
]

export default async function seedCcFragrances({ container }: ExecArgs) {
  const query = container.resolve("query") as any
  const logger = container.resolve("logger") as any

  // ---------- seller ----------
  const { data: existingSellers } = await query.graph({
    entity: "seller",
    fields: ["id"],
    filters: { email: SELLER_EMAIL },
  })
  let seller = existingSellers[0]

  if (!seller) {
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

    const { result: created } = await createSellerAccountWorkflow(container).run({
      input: {
        auth_identity_id: authIdentityId,
        member_email: SELLER_EMAIL,
        first_name: "CC",
        last_name: "Fragrances",
        seller: {
          name: "CC Fragrances",
          email: SELLER_EMAIL,
          currency_code: "xaf",
          description:
            "CC Fragrances - designer perfumes and extrait de parfum. Parisian niche scents, based in Cameroon.",
          logo: `https://api.dicebear.com/9.x/initials/svg?seed=CC%20Fragrances`,
          metadata: {
            location: "Cameroon",
            business_type: "perfumes and fragrances retail",
          },
        },
      },
    })
    seller = created
    await approveSellerWorkflow(container).run({
      input: { seller_id: seller.id },
    })
    logger.info(`Seller created: ${seller.id}`)

    // stock location + fulfillment + shipping (same shape as other vendors)
    const { result: stockLocations } =
      await createSellerStockLocationsWorkflow(container).run({
        input: {
          seller_id: seller.id,
          locations: [
            {
              name: "CC Fragrances Shop",
              address: { city: "Douala", country_code: "cm", address_1: "Douala" },
            },
          ],
        },
      })
    const stockLocation = stockLocations[0]

    const link = container.resolve("link") as any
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
        fulfillment_set_data: { name: "CC Fragrances delivery", type: "shipping" },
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
              name: "CC Fragrances zones",
              geo_zones: [{ country_code: "cm", type: "country" as const }],
            },
          ],
        },
      })
      await createSellerShippingOptionsWorkflow(container).run({
        input: {
          seller_id: seller.id,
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
  }

  const { data: members } = await query.graph({
    entity: "member",
    fields: ["id"],
    filters: { email: SELLER_EMAIL },
  })
  const memberId = members[0]?.id
  if (!memberId) throw new Error("CC Fragrances member not found")

  const { data: locs } = await query.graph({
    entity: "stock_location",
    fields: ["id"],
    filters: { name: "CC Fragrances Shop" },
  })
  const stockLocation = locs[0]
  if (!stockLocation) throw new Error("CC Fragrances stock location not found")

  const { data: profiles } = await query.graph({
    entity: "shipping_profile",
    fields: ["id"],
    filters: {},
  })
  const shippingProfileId = profiles[0]?.id

  // ---------- category ----------
  const { data: beautyCats } = await query.graph({
    entity: "product_category",
    fields: ["id"],
    filters: { handle: "beauty-hair" },
  })
  const beautyId = beautyCats[0]?.id
  if (!beautyId) throw new Error("Beauty & Hair category not found")

  let { data: fragCats } = await query.graph({
    entity: "product_category",
    fields: ["id"],
    filters: { handle: "fragrances" },
  })
  if (!fragCats[0]) {
    const { result } = await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: [
          {
            name: "Fragrances",
            handle: "fragrances",
            is_active: true,
            parent_category_id: beautyId,
          },
        ],
      },
    })
    fragCats = result
  }
  const categoryId = fragCats[0].id

  // ---------- products ----------
  for (const f of FRAGRANCES) {
    const { data: existing } = await query.graph({
      entity: "product",
      fields: ["id"],
      filters: { handle: f.handle },
    })
    if (existing[0]) {
      logger.info(`Product already exists: ${f.handle}`)
      continue
    }

    const { result: products } = await createProductsWorkflow(container).run({
      input: {
        created_by: memberId,
        products: [
          {
            title: f.title,
            handle: f.handle,
            subtitle: f.subtitle,
            description: f.description,
            status: "published",
            category_ids: [categoryId],
            thumbnail: f.images[0],
            images: f.images.map(url => ({ url })),
            variants: [
              {
                title: "50ml",
                sku: `CC-FRAG-${f.handle.toUpperCase()}`,
              },
            ],
            seller_ids: [seller.id],
            metadata: {
              brand: f.brand,
              gender: f.gender,
              product_type: "Fragrances",
              breadcrumb: ["Beauty & Hair", "Fragrances"],
              size: "50ml",
              volume: "50ml / 1.7 fl. oz.",
              concentration: f.concentration,
              made_in: "France",
              scent_family: f.subtitle,
              top_notes: f.notes.top,
              heart_notes: f.notes.heart,
              base_notes: f.notes.base,
              condition: "New",
              country_of_origin: "France",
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

    const offers: CreateOfferDTO[] = variants.map(v => ({
      seller_id: seller.id,
      created_by: memberId,
      sku: `OFFER-CC-${v.sku}`,
      variant_id: v.id,
      shipping_profile_id: shippingProfileId,
      inventory_items: [
        {
          sku: `OFFER-CC-${v.sku}`,
          stock_levels: [
            { location_id: stockLocation.id, stocked_quantity: STOCK },
          ],
        },
      ],
      prices: [{ amount: PRICE, currency_code: "xaf" }],
    }))

    await createOffersWorkflow(container).run({ input: { offers } })
    logger.info(`Product seeded: ${f.handle} (${offers.length} offers)`)
  }

  logger.info("CC Fragrances seed complete")
}
