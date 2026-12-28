"use client"

import { useEffect, useState } from "react"
import { getTopCategories } from "@/lib/behavior"
import { ProductCard } from "@/components/organisms/ProductCard/ProductCard"
import { MobileProductCard } from "@/components/sections/ProductShelf/MobileProductCard"

const API = "http://localhost:9000"
const KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""

export const ForYouShelf = ({ locale }: { locale: string }) => {
  const [products, setProducts] = useState<any[]>([])

  useEffect(() => {
    const cats = getTopCategories(3)
    if (!cats.length) return
    const headers = { "x-publishable-api-key": KEY }
    Promise.all([
      fetch(
        `${API}/store/products?limit=12&fields=title,handle,thumbnail,*variants.calculated_price,*variants.prices&${cats
          .map((c) => `category_id[]=${c}`)
          .join("&")}`,
        { headers }
      ).then((r) => r.json()),
      fetch(`${API}/store/offers?limit=200`, { headers }).then((r) => r.json()),
    ])
      .then(([d, od]) => {
        const sellerByProduct = new Map<string, any>()
        for (const o of od?.offers || []) {
          const pid = o?.product_id
          if (pid && o?.seller?.name && !sellerByProduct.has(pid)) {
            sellerByProduct.set(pid, o.seller)
          }
        }
        const list = d.products || []
        setProducts(
          list.map((p: any) =>
            sellerByProduct.has(p.id)
              ? { ...p, seller: sellerByProduct.get(p.id) }
              : p
          )
        )
      })
      .catch(() => setProducts([]))
  }, [])

  if (!products.length) return null

  // keep every row full: only render complete rows for each grid
  const desktopProducts = products.slice(
    0,
    Math.floor(products.length / 6) * 6
  )
  const mobileProducts = products.slice(
    0,
    Math.floor(products.length / 2) * 2
  )

  return (
    <section className="w-full px-3 lg:px-10 mt-6 lg:mt-4 mb-4">
      <div className="max-w-[1400px] mx-auto">
        {/* mobile cards - same layout as ProductShelf above */}
        <div
          className="lg:hidden grid grid-cols-2"
          style={{ columnGap: "4px", rowGap: "24px" }}
        >
          {mobileProducts.map((p) => (
            <MobileProductCard key={p.id} p={p} />
          ))}
        </div>
        {/* desktop cards */}
        <div
          className="hidden lg:grid"
          style={{ gridTemplateColumns: "repeat(6, 1fr)", gap: "16px" }}
        >
          {desktopProducts.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              className="lg:!w-full !min-w-0"
            />
          ))}
        </div>
      </div>
    </section>
  )
}
