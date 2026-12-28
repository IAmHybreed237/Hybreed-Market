'use server'

import type { HttpTypes } from '@medusajs/types'

import { getAuthHeaders } from './cookies'
import { listProducts } from './products'

const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000'
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string
const HOME_FEED_SEED = 7

export const getRankedProductIds = async ({
  limit = 20,
  offset = 0,
  regionId,
  seed = HOME_FEED_SEED,
}: {
  limit?: number
  offset?: number
  regionId?: string
  seed?: number
}): Promise<string[]> => {
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
    seed: String(seed),
  })
  if (regionId) params.set('region_id', regionId)

  const res = await fetch(`${BACKEND_URL}/store/personalized/feed?${params}`, {
    headers: {
      'x-publishable-api-key': PUBLISHABLE_KEY,
      ...(await getAuthHeaders()),
    },
    cache: 'no-store',
  }).catch(() => null)
  if (!res?.ok) return []
  const data = (await res.json().catch(() => ({}))) as { ids?: string[] }
  return data.ids ?? []
}

export const listProductsByIds = async ({
  ids,
  countryCode,
  regionId,
}: {
  ids: string[]
  countryCode?: string
  regionId?: string
}): Promise<HttpTypes.StoreProduct[]> => {
  if (!ids.length) return []
  const { response } = await listProducts({
    queryParams: { id: ids, limit: ids.length },
    countryCode,
    regionId,
  })
  const byId = new Map(response.products.map((p) => [p.id, p]))
  return ids
    .map((id) => byId.get(id))
    .filter((p): p is HttpTypes.StoreProduct => !!p)
}
