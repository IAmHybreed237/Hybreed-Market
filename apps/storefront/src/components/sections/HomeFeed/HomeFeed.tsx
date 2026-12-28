"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { ProductCard } from "@/components/organisms/ProductCard/ProductCard"
import { MobileProductCard } from "@/components/sections/ProductShelf/MobileProductCard"

const API = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000"
const KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || ""
const PAGE = 20
const LIST_FIELDS =
  "*variants.calculated_price,+variants.inventory_quantity,*variants.prices,*variants.options,*attribute_values,*attribute_values.attribute,*categories"

const storageGet = (key: string, fallback: () => string, session = false) => {
  try {
    const s = session ? sessionStorage : localStorage
    let v = s.getItem(key)
    if (!v) {
      v = fallback()
      s.setItem(key, v)
    }
    return v
  } catch {
    return fallback()
  }
}

export const HomeFeed = ({
  excludeIds = [],
  regionId,
  heading = "Everything on Hybreed",
}: {
  excludeIds?: string[]
  regionId?: string
  heading?: string
}) => {
  const [products, setProducts] = useState<any[]>([])
  const [done, setDone] = useState(false)
  const [loading, setLoading] = useState(false)
  const seen = useRef(new Set<string>(excludeIds))
  const rankedOffset = useRef(0)
  const fallbackOffset = useRef(0)
  const mode = useRef<"ranked" | "fallback">("ranked")
  const lock = useRef(false)
  const sentinel = useRef<HTMLDivElement | null>(null)
  const sellers = useRef<Map<string, any> | null>(null)

  const loadSellers = async () => {
    if (sellers.current) return sellers.current
    sellers.current = new Map()
    try {
      const r = await fetch(`${API}/store/offers?limit=200`, {
        headers: { "x-publishable-api-key": KEY },
      })
      const d = await r.json()
      for (const o of d?.offers || []) {
        const pid = o?.product_id
        if (pid && o?.seller?.name && !sellers.current.has(pid)) {
          sellers.current.set(pid, o.seller)
        }
      }
    } catch {}
    return sellers.current
  }

  const hydrate = useCallback(
    async (ids: string[]) => {
      if (!ids.length) return []
      const params = new URLSearchParams({
        limit: String(ids.length),
        fields: LIST_FIELDS,
      })
      if (regionId) params.set("region_id", regionId)
      for (const id of ids) params.append("id[]", id)
      const sellerMap = await loadSellers()
      const r = await fetch(`${API}/store/products?${params}`, {
        headers: { "x-publishable-api-key": KEY },
      })
      const d = await r.json().catch(() => ({}))
      const byId = new Map<string, any>(
        (d.products || []).map((p: any) => [p.id, p])
      )
      return ids
        .map((id) => byId.get(id))
        .filter(Boolean)
        .map((p: any) =>
          sellerMap?.has(p.id) ? { ...p, seller: sellerMap.get(p.id) } : p
        )
    },
    [regionId]
  )

  const loadMore = useCallback(async () => {
    if (lock.current || done || loading) return
    lock.current = true
    setLoading(true)
    try {
      const headers = { "x-publishable-api-key": KEY }
      if (mode.current === "ranked") {
        const seed = storageGet("hb_seed", () =>
          String(Math.floor(Math.random() * 100000)),
          true
        )
        const deviceId = storageGet("hb_device_id", () => crypto.randomUUID())
        const params = new URLSearchParams({
          limit: String(PAGE),
          offset: String(rankedOffset.current),
          seed,
          device_id: deviceId,
        })
        if (regionId) params.set("region_id", regionId)
        const r = await fetch(`${API}/store/personalized/feed?${params}`, {
          headers,
        })
        const d = await r.json().catch(() => ({}))
        const ids: string[] = d.ids || []
        rankedOffset.current += ids.length
        const fresh = ids.filter((id) => !seen.current.has(id))
        const hydrated = await hydrate(fresh)
        if (hydrated.length) {
          hydrated.forEach((p) => seen.current.add(p.id))
          setProducts((prev) => [...prev, ...hydrated])
        }
        if (ids.length < PAGE) mode.current = "fallback"
      } else {
        const params = new URLSearchParams({
          limit: String(PAGE),
          offset: String(fallbackOffset.current),
          fields: LIST_FIELDS,
        })
        if (regionId) params.set("region_id", regionId)
        const r = await fetch(`${API}/store/products?${params}`, { headers })
        const d = await r.json().catch(() => ({}))
        const list = d.products || []
        fallbackOffset.current += list.length
        const sellerMap = await loadSellers()
        const fresh = list
          .filter((p: any) => !seen.current.has(p.id))
          .map((p: any) =>
            sellerMap?.has(p.id) ? { ...p, seller: sellerMap.get(p.id) } : p
          )
        if (fresh.length) {
          fresh.forEach((p: any) => seen.current.add(p.id))
          setProducts((prev) => [...prev, ...fresh])
        }
        if (fallbackOffset.current >= (d.count ?? 0) || !list.length) {
          setDone(true)
        }
      }
    } catch {
      if (mode.current === "ranked") mode.current = "fallback"
      else setDone(true)
    } finally {
      lock.current = false
      setLoading(false)
    }
  }, [done, loading, hydrate, regionId])

  useEffect(() => {
    loadMore()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (done || !sentinel.current) return
    const el = sentinel.current
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadMore()
      },
      { rootMargin: "600px" }
    )
    obs.observe(el)
    return () => obs.disconnect()
  }, [done, loadMore])

  if (!products.length && done) return null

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
    <section className="w-full px-3 lg:px-10" data-testid="home-feed">
      <div className="max-w-[1400px] mx-auto">
        <h2 className="text-xl font-bold text-[#1F1F23] mb-3">{heading}</h2>
        <div
          className="lg:hidden grid grid-cols-2"
          style={{ columnGap: "4px", rowGap: "24px" }}
        >
          {mobileProducts.map((p) => (
            <MobileProductCard key={p.id} p={p} />
          ))}
        </div>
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
        {done ? (
          products.length > 0 && (
            <p className="text-center text-sm text-[#6b7280] py-8">
              You&apos;ve seen everything on Hybreed
            </p>
          )
        ) : (
          <div ref={sentinel} className="h-1 w-full" />
        )}
        {loading && (
          <p className="text-center text-sm text-[#6b7280] py-6">
            Loading products…
          </p>
        )}
      </div>
    </section>
  )
}
