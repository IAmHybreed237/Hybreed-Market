import { useEffect, useRef, useState } from "react"
import { CircleSliders } from "@medusajs/icons"
import { getAuthHeaders } from "@mercurjs/admin"
import { Badge, Button, Heading, Input, Switch, Text } from "@medusajs/ui"

declare const __BACKEND_URL__: string

export const config = {
  label: "Site flags",
  icon: CircleSliders,
}

type Flag = {
  id: string
  key: string
  enabled: boolean
  builtin: boolean
  is_default: boolean
  payload?: {
    label?: string
    image?: string
    color1?: string
    color2?: string
  } | null
}

const LABELS: Record<string, string> = {
  default: "Default banner",
  black_friday: "Black Friday",
  valentines_day: "Valentine's Day",
  womens_day: "Women's Day",
  mothers_day: "Mother's Day",
  fathers_day: "Father's Day",
  eid_fitr: "Eid al-Fitr (end of Ramadan)",
  tabaski: "Tabaski (Eid al-Adha)",
  back_to_school: "Back to school",
  christmas_ny: "Christmas & New Year",
  flash_sale: "Flash sale",
}

const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "")

const imageUrl = (path?: string) =>
  path ? `${__BACKEND_URL__}/static${path}` : null

const fileToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error("read failed"))
    reader.readAsDataURL(file)
  })

type RowProps = {
  flag: Flag
  anyOtherLive: boolean
  onSave: (key: string, patch: { enabled: boolean; payload: Flag["payload"] }) => Promise<boolean>
  onDelete?: (key: string) => void
  status: (msg: string) => void
}

const FlagRow = ({ flag, anyOtherLive, onSave, onDelete, status }: RowProps) => {
  const [label, setLabel] = useState(flag.payload?.label ?? "")
  const [image, setImage] = useState(flag.payload?.image ?? "")
  const [color1, setColor1] = useState(flag.payload?.color1 ?? "")
  const [color2, setColor2] = useState(flag.payload?.color2 ?? "")
  const [busy, setBusy] = useState(false)
  const fileInput = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    setLabel(flag.payload?.label ?? "")
    setImage(flag.payload?.image ?? "")
    setColor1(flag.payload?.color1 ?? "")
    setColor2(flag.payload?.color2 ?? "")
  }, [flag.id, flag.payload])

  const save = (enabled: boolean) =>
    onSave(flag.key, {
      enabled,
      payload: {
        label,
        image,
        ...(color1 ? { color1 } : {}),
        ...(color2 ? { color2 } : {}),
      },
    })

  const upload = async (file: File) => {
    setBusy(true)
    status("")
    try {
      const dataUrl = await fileToDataUrl(file)
      const res = await fetch(`${__BACKEND_URL__}/admin/site-flags/upload`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          filename: file.name,
          content_type: file.type || "image/png",
          data: dataUrl,
        }),
      })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) {
        status(j.message || "Upload failed")
        return
      }
      setImage(j.url)
      status("Image uploaded — press Save to apply it")
    } catch {
      status("Upload failed")
    } finally {
      setBusy(false)
    }
  }

  const preview = imageUrl(image)

  return (
    <div className="flex flex-col gap-y-3 rounded-lg border border-ui-border-base p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-x-2">
          <Text size="small" weight="plus">
            {LABELS[flag.key] ?? flag.payload?.label ?? flag.key}
          </Text>
          {flag.enabled && <Badge color="green">Live</Badge>}
          {flag.builtin && !flag.is_default && (
            <Badge color="grey">Built-in</Badge>
          )}
        </div>
        <div className="flex items-center gap-x-3">
          {!flag.builtin && onDelete && (
            <Button size="small" variant="danger" onClick={() => onDelete(flag.key)}>
              Delete
            </Button>
          )}
          {!flag.is_default && (
            <Switch
              checked={flag.enabled}
              onCheckedChange={checked => {
                if (checked && anyOtherLive) {
                  status("Another banner is live — turn it off first")
                  return
                }
                save(checked)
              }}
            />
          )}
        </div>
      </div>

      {preview && (
        <div
          className="flex items-center rounded-md px-2 py-2"
          style={{
            background: color1
              ? color2
                ? `linear-gradient(97deg, ${color1}, ${color2})`
                : color1
              : "linear-gradient(97deg, #2563eb, #1d4ed8 35%, #6d28d9 75%, #8b33ef)",
          }}
        >
          <img src={preview} alt="" style={{ height: 44, maxWidth: "100%" }} />
        </div>
      )}

      <div className="grid grid-cols-2 gap-x-3">
        <div className="flex flex-col gap-y-1">
          <Text size="small" weight="plus">Label</Text>
          <Input value={label} onChange={e => setLabel(e.target.value)} placeholder={LABELS[flag.key] ?? "Banner label"} />
        </div>
        <div className="flex flex-col gap-y-1">
          <Text size="small" weight="plus">Banner image</Text>
          <div className="flex items-center gap-x-2">
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={e => {
                const f = e.target.files?.[0]
                if (f) upload(f)
                e.target.value = ""
              }}
            />
            <Button size="small" variant="secondary" disabled={busy} onClick={() => fileInput.current?.click()}>
              {busy ? "Uploading…" : image ? "Replace image" : "Upload image"}
            </Button>
            {image && (
              <Text size="xsmall" className="text-ui-fg-muted truncate max-w-[140px]">{image.split("/").pop()}</Text>
            )}
          </div>
          <Text size="xsmall" className="text-ui-fg-muted">
            Wide strip, about 4.3:1 (e.g. 1200×279px)
          </Text>
        </div>
      </div>

      <div className="flex items-end gap-x-4">
        <div className="flex flex-col gap-y-1">
          <Text size="small" weight="plus">Header color</Text>
          <div className="flex items-center gap-x-2">
            <input
              type="color"
              value={color1 || "#2563eb"}
              onChange={e => setColor1(e.target.value)}
              style={{ width: 36, height: 36, padding: 0, border: "1px solid var(--ui-border-base)", borderRadius: 6, background: "none" }}
              title="Start color"
            />
            <input
              type="color"
              value={color2 || "#8b33ef"}
              onChange={e => setColor2(e.target.value)}
              style={{ width: 36, height: 36, padding: 0, border: "1px solid var(--ui-border-base)", borderRadius: 6, background: "none" }}
              title="End color (optional — same as start for solid)"
            />
            {(color1 || color2) && (
              <Button size="small" variant="transparent" onClick={() => { setColor1(""); setColor2("") }}>
                Reset to default
              </Button>
            )}
          </div>
          <Text size="xsmall" className="text-ui-fg-muted">
            One color = solid, two = gradient, none = default blue
          </Text>
        </div>
        <Button size="small" onClick={() => save(flag.enabled)}>
          Save
        </Button>
      </div>
    </div>
  )
}

const SiteFlagsPage = () => {
  const [flags, setFlags] = useState<Flag[] | null>(null)
  const [status, setStatus] = useState("")
  const [newKey, setNewKey] = useState("")
  const [creating, setCreating] = useState(false)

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

  const save = async (key: string, patch: { enabled: boolean; payload: Flag["payload"] }): Promise<boolean> => {
    setStatus("")
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/site-flags`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ key, enabled: patch.enabled, payload: patch.payload }),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setFlags(prev => (prev ?? []).map(f => (f.key === key ? { ...f, ...j.flag } : f)))
        setStatus(`${LABELS[key] ?? key} saved`)
        return true
      }
      setStatus(j.message || "Save failed")
      return false
    } catch {
      setStatus("Save failed")
      return false
    }
  }

  const createFlag = async () => {
    const key = slugify(newKey)
    if (!key) {
      setStatus("Enter a name for the flag")
      return
    }
    setCreating(true)
    setStatus("")
    const ok = await save(key, { enabled: false, payload: { label: newKey.trim() } })
    if (ok) {
      setNewKey("")
      await load()
    }
    setCreating(false)
  }

  const deleteFlag = async (key: string) => {
    if (!window.confirm(`Delete the "${key}" flag? This cannot be undone.`)) return
    setStatus("")
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/site-flags`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ key }),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setFlags(prev => (prev ?? []).filter(f => f.key !== key))
        setStatus(`${key} deleted`)
      } else {
        setStatus(j.message || "Delete failed")
      }
    } catch {
      setStatus("Delete failed")
    }
  }

  const rows = flags ?? []
  const defaultRow = rows.find(f => f.is_default)
  const liveKey = rows.find(f => f.enabled && !f.is_default)?.key
  const builtins = rows.filter(f => f.builtin && !f.is_default)
  const customs = rows.filter(f => !f.builtin && !f.is_default)

  return (
    <div className="flex flex-col gap-y-4 max-w-[640px] p-4">
      <Heading level="h1">Site flags</Heading>
      <Text size="small" className="text-ui-fg-subtle">
        One banner can be live at a time. When everything is off, the default banner shows.
        Custom flags can be sold to sellers as ad slots.
      </Text>

      {flags === null ? (
        <Text size="small">Loading…</Text>
      ) : (
        <>
          {defaultRow && (
            <FlagRow flag={defaultRow} anyOtherLive={false} onSave={save} status={setStatus} />
          )}

          <Heading level="h2" className="mt-2">Event flags</Heading>
          {builtins.map(flag => (
            <FlagRow
              key={flag.id}
              flag={flag}
              anyOtherLive={!!liveKey && liveKey !== flag.key}
              onSave={save}
              status={setStatus}
            />
          ))}

          <Heading level="h2" className="mt-2">Custom ad flags</Heading>
          {customs.length === 0 && (
            <Text size="small" className="text-ui-fg-subtle">No custom flags yet.</Text>
          )}
          {customs.map(flag => (
            <FlagRow
              key={flag.id}
              flag={flag}
              anyOtherLive={!!liveKey && liveKey !== flag.key}
              onSave={save}
              onDelete={deleteFlag}
              status={setStatus}
            />
          ))}

          <div className="flex flex-col gap-y-2 rounded-lg border border-dashed border-ui-border-base p-4">
            <Text size="small" weight="plus">Create a custom flag</Text>
            <Text size="xsmall" className="text-ui-fg-muted">
              For seller-paid ad slots. Name it after the campaign or store — e.g. "Kizo Gadgets promo".
            </Text>
            <div className="flex items-center gap-x-2">
              <Input
                value={newKey}
                onChange={e => setNewKey(e.target.value)}
                placeholder="Campaign or store name"
              />
              <Button size="small" variant="secondary" disabled={creating} onClick={createFlag}>
                {creating ? "Creating…" : "Create"}
              </Button>
            </div>
            {newKey.trim() && (
              <Text size="xsmall" className="text-ui-fg-muted">Key: {slugify(newKey) || "…"}</Text>
            )}
          </div>
        </>
      )}

      {status && <Text size="small" className="text-ui-fg-subtle">{status}</Text>}
    </div>
  )
}

export default SiteFlagsPage
