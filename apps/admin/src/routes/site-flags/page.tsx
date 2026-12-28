import { useEffect, useState } from "react"
import { CircleSliders } from "@medusajs/icons"
import { getAuthHeaders } from "@mercurjs/admin"
import { Button, Heading, Input, Switch, Text } from "@medusajs/ui"

declare const __BACKEND_URL__: string

export const config = {
  label: "Site flags",
  icon: CircleSliders,
}

type Flag = {
  id: string
  key: string
  enabled: boolean
  payload?: { label?: string; image?: string } | null
}

const LABELS: Record<string, string> = {
  black_friday: "Black Friday sale banner",
}

const SiteFlagsPage = () => {
  const [flags, setFlags] = useState<Flag[] | null>(null)
  const [status, setStatus] = useState("")

  const load = async () => {
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/site-flags`, {
        headers: getAuthHeaders(),
      })
      if (res.ok) {
        const j = await res.json()
        setFlags(j.flags ?? [])
      }
    } catch {
      setStatus("Could not load flags")
    }
  }

  useEffect(() => {
    load()
  }, [])

  const save = async (flag: Flag, patch: Partial<Flag>) => {
    const next = { ...flag, ...patch }
    setStatus("")
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/site-flags`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          key: next.key,
          enabled: next.enabled,
          payload: {
            label: next.payload?.label ?? "",
            image: next.payload?.image ?? "",
          },
        }),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setFlags(prev =>
          (prev ?? []).map(f => (f.key === next.key ? { ...next, id: j.flag?.id ?? f.id } : f))
        )
        setStatus(`${LABELS[next.key] ?? next.key} saved`)
      } else {
        setStatus(j.message || "Save failed")
      }
    } catch {
      setStatus("Save failed")
    }
  }

  return (
    <div className="flex flex-col gap-y-4 max-w-[560px] p-4">
      <Heading level="h1">Site flags</Heading>
      <Text size="small" className="text-ui-fg-subtle">
        Turn promotional surfaces on or off across the storefront and app.
      </Text>

      {flags === null ? (
        <Text size="small">Loading…</Text>
      ) : (
        flags.map(flag => (
          <div
            key={flag.id}
            className="flex flex-col gap-y-3 rounded-lg border border-ui-border-base p-4"
          >
            <div className="flex items-center justify-between">
              <Text size="small" weight="plus">
                {LABELS[flag.key] ?? flag.key}
              </Text>
              <Switch
                checked={flag.enabled}
                onCheckedChange={checked =>
                  save(flag, { enabled: checked })
                }
              />
            </div>
            <div className="flex flex-col gap-y-1">
              <Text size="small" weight="plus">Banner label</Text>
              <Input
                value={flag.payload?.label ?? ""}
                onChange={e =>
                  setFlags(prev =>
                    (prev ?? []).map(f =>
                      f.key === flag.key
                        ? { ...f, payload: { ...f.payload, label: e.target.value } }
                        : f
                    )
                  )
                }
                placeholder="Black Friday"
              />
            </div>
            <div className="flex flex-col gap-y-1">
              <Text size="small" weight="plus">Banner image path</Text>
              <Input
                value={flag.payload?.image ?? ""}
                onChange={e =>
                  setFlags(prev =>
                    (prev ?? []).map(f =>
                      f.key === flag.key
                        ? { ...f, payload: { ...f.payload, image: e.target.value } }
                        : f
                    )
                  )
                }
                placeholder="/images/banners/black-friday.png"
              />
            </div>
            <div>
              <Button
                size="small"
                variant="secondary"
                onClick={() =>
                  save(flag, {
                    payload: {
                      label: flag.payload?.label ?? "",
                      image: flag.payload?.image ?? "",
                    },
                  })
                }
              >
                Save label &amp; image
              </Button>
            </div>
          </div>
        ))
      )}

      {status && (
        <Text size="small" className="text-ui-fg-subtle">{status}</Text>
      )}
    </div>
  )
}

export default SiteFlagsPage
