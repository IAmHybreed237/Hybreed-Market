// @ts-nocheck
import { ExecArgs } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { AUCTION_MODULE } from "../modules/auction/service"
import { createAuctionWorkflow } from "../workflows/auction/create-auction"

const LOCATIONS = [
  "Buea",
  "Douala",
  "Yaoundé",
  "Bamenda",
  "Bafoussam",
  "Limbe",
  "Buea",
  "Douala",
]

const VIDEOS = [
  "/images/demo-reviews/review-video-1.mp4",
  "/images/demo-reviews/review-video-2.mp4",
  "/images/demo-reviews/review-video-3.mp4",
]

const STOREFRONT =
  process.env.FILE_BACKEND_URL ?? "http://192.168.31.130:9000/static"

export default async function seedDemoAuctions({ container }: ExecArgs) {
  const wf = container.resolve(Modules.WORKFLOW_ENGINE)
  const svc = container.resolve<any>(AUCTION_MODULE)
  const query = container.resolve("query") as any
  const logger = container.resolve("logger") as any

  // gather published products that have at least one offer
  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "title"],
    filters: { status: "published" },
    pagination: { take: 40 },
  })

  const items: {
    product_id: string
    title: string
    offer_id: string
    seller_id: string
  }[] = []
  for (const p of products as any[]) {
    const { data: offers } = await query.graph({
      entity: "offer",
      fields: ["id", "seller_id"],
      filters: { product_id: p.id },
      pagination: { take: 2 },
    })
    for (const o of offers as any[]) {
      if (o.seller_id) {
        items.push({
          product_id: p.id,
          title: p.title,
          offer_id: o.id,
          seller_id: o.seller_id,
        })
      }
    }
  }

  if (!items.length) {
    logger.warn("No products with offers found — nothing to seed")
    return
  }

  const now = Date.now()
  const MIN = 60_000
  const HOUR = 60 * MIN

  // ~20 auctions: all products get 1, products with 2 offers get a 2nd
  const targets = items.slice(0, 20)
  let created = 0

  for (let i = 0; i < targets.length; i++) {
    const t = targets[i]
    // spread end times: some flash-like, some 1-3 days, some a week
    const endIn =
      i % 7 === 0
        ? 30 * MIN // ends in 30 min
        : i % 5 === 0
          ? 6 * HOUR
          : i % 3 === 0
            ? 26 * HOUR
            : (2 + (i % 5)) * 24 * HOUR

    // every ~4th starts in the future (scheduled)
    const scheduled = i % 4 === 3
    const startAt = scheduled ? new Date(now + (1 + (i % 3)) * HOUR) : new Date(now - MIN)
    const endAt = new Date(startAt.getTime() + endIn)

    const startingPrice = 5000 + ((i * 13750) % 195000)
    const metadata: Record<string, unknown> = {
      location: LOCATIONS[i % LOCATIONS.length],
      demo: true,
    }
    if (i % 4 === 0) {
      metadata.video_url = `${STOREFRONT}${VIDEOS[i % VIDEOS.length]}`
    }
    if (i % 6 === 0) {
      metadata.buy_now_price_hint = startingPrice * 2
    }

    const { result: auction } = await wf.run(createAuctionWorkflow, {
      input: {
        title: t.title,
        description: `Demo auction for testing — ${t.title}`,
        offer_id: t.offer_id,
        product_id: t.product_id,
        seller_id: t.seller_id,
        currency_code: "xaf",
        starting_price: startingPrice,
        bid_increment: Math.max(500, Math.round(startingPrice * 0.1)),
        buy_now_price: i % 6 === 0 ? startingPrice * 2 : undefined,
        start_at: startAt,
        end_at: endAt,
        metadata,
      },
    })

    if (!scheduled) {
      await svc.updateAuctions({ id: auction.id, status: "live" })
    }
    created++
  }

  logger.info(`Seeded ${created} demo auctions`)
}
