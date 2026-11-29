import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

type QueueItem = {
  id: string
  order_id: string
  order_group_id: string | null
  product_id: string
  title: string
  seller: string
  thumbnail: string | null
  delivered_at: string
}

/**
 * GET /store/review-queue - delivered order items the customer has not
 * reviewed yet, newest delivery first (max 10). Powers the account page's
 * "Reviews and Questions" card.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const customerId = (req as any).auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Authentication required" })
    return
  }

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const { data: orders } = await query.graph({
    entity: "order",
    fields: [
      "id",
      "display_id",
      "fulfillment_status",
      "created_at",
      "updated_at",
      "items.id",
      "items.title",
      "items.thumbnail",
      "items.product.id",
      "items.product.title",
      "items.product.thumbnail",
      "seller.id",
      "seller.name",
      "order_group.id",
    ],
    filters: { customer_id: customerId },
  })

  // (order_id, product_id) pairs the customer already reviewed
  const reviewed = new Set<string>()
  try {
    const { data: customers } = await query.graph({
      entity: "customer",
      fields: [
        "id",
        "reviews.id",
        "reviews.order.id",
        "reviews.product.id",
        "reviews.reference",
      ],
      filters: { id: customerId },
    })
    for (const c of customers as any[]) {
      for (const r of c?.reviews ?? []) {
        const orderId = r?.order?.id ?? r?.order_id
        const productId = r?.product?.id ?? r?.reference_id
        if (orderId && productId) reviewed.add(`${orderId}:${productId}`)
      }
    }
  } catch {
    // fall back to scanning reviews directly if the customer link alias differs
    const { data: reviews } = await query.graph({
      entity: "review",
      fields: ["id", "order.id", "product.id", "customer.id", "reference"],
    })
    for (const r of reviews as any[]) {
      if (r?.customer?.id !== customerId) continue
      const orderId = r?.order?.id
      const productId = r?.product?.id
      if (orderId && productId) reviewed.add(`${orderId}:${productId}`)
    }
  }

  const items: QueueItem[] = []
  for (const o of orders as any[]) {
    if (o?.fulfillment_status !== "delivered") continue
    const orderGroupId = o?.order_group?.id ?? null
    const sellerName = o?.seller?.name ?? ""
    const deliveredAt = o?.updated_at ?? o?.created_at
    for (const item of o?.items ?? []) {
      const productId = item?.product?.id ?? item?.product_id ?? null
      if (!productId) continue
      if (reviewed.has(`${o.id}:${productId}`)) continue
      items.push({
        id: `${o.id}:${item.id}`,
        order_id: o.id,
        order_group_id: orderGroupId,
        product_id: productId,
        title: item?.product?.title ?? item?.title ?? "Item",
        seller: sellerName,
        thumbnail: item?.product?.thumbnail ?? item?.thumbnail ?? null,
        delivered_at: deliveredAt,
      })
    }
  }

  items.sort(
    (a, b) =>
      new Date(b.delivered_at).getTime() - new Date(a.delivered_at).getTime()
  )

  res.json({ items: items.slice(0, 10) })
}
