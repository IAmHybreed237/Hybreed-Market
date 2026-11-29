import { redirect } from "next/navigation"

import { retrieveCustomer } from "@/lib/data/customer"
import { getReviewQueue } from "@/lib/data/reviews"

import { AccountMobile } from "./AccountMobile"

export const metadata = {
  title: "Account",
  robots: { index: false, follow: false },
}

export default async function AccountPage() {
  const customer = await retrieveCustomer()

  if (!customer) {
    redirect("/login")
  }

  const queue = await getReviewQueue()

  const reviewItems = queue.map((i) => ({
    id: i.id,
    orderId: i.order_id,
    orderGroupId: i.order_group_id,
    productId: i.product_id,
    title: i.title,
    seller: i.seller,
    thumbnail: i.thumbnail,
    deliveredAt: i.delivered_at,
  }))

  return (
    <AccountMobile
      name={[customer.first_name, customer.last_name].filter(Boolean).join(" ") || "Account"}
      phone={customer.phone || ""}
      email={customer.email || ""}
      reviewItems={reviewItems}
    />
  )
}
