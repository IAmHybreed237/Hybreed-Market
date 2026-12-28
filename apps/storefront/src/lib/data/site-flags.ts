const BACKEND_URL = process.env.MEDUSA_BACKEND_URL || 'http://localhost:9000'
const PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY as string

export interface SiteFlag {
  key: string
  enabled: boolean
  label?: string
  image?: string
  color1?: string
  color2?: string
}

export const getActiveFlag = async (): Promise<SiteFlag | null> => {
  const res = await fetch(`${BACKEND_URL}/store/site-flags`, {
    headers: { 'x-publishable-api-key': PUBLISHABLE_KEY },
    next: { revalidate: 60 },
  }).catch(() => null)
  if (!res?.ok) return null
  const { flags } = (await res.json().catch(() => ({}))) as {
    flags?: SiteFlag[]
  }
  return (flags ?? []).find((f) => f.enabled && f.key !== 'default') ?? null
}
