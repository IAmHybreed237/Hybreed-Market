import { useCallback, useEffect, useRef, useState } from "react"
import { Photo, Plus, Trash } from "@medusajs/icons"
import { getAuthHeaders } from "@mercurjs/admin"
import { Badge, Button, Heading, Input, Select, Text } from "@medusajs/ui"

declare const __BACKEND_URL__: string

export const config = {
  label: "Banners",
  icon: Photo,
}

type Banner = {
  id: string
  key: string
  enabled: boolean
  slot: "home_hero" | "home_mid" | "profile_promo"
  image?: string | null
  link_type?: string
  link_value?: string | null
  order?: number
  starts_at?: string | null
  ends_at?: string | null
  text_chip?: string
  text_heading?: string
  text_sub?: string
  text_cta?: string
}

const SLOTS: { id: Banner["slot"]; label: string; hint: string; ratio: string }[] = [
  { id: "home_hero", label: "Home hero carousel", hint: "The auto-scrolling slides just below the home header. Multiple banners rotate in order.", ratio: "750x400 (1.9:1)" },
  { id: "home_mid", label: "Home mid-feed banner", hint: "The promo card between the shelves and the infinite feed. One banner at a time — the first active one shows. Its text is editable.", ratio: "800x600 (4:3)" },
  { id: "profile_promo", label: "Profile promo banner", hint: "The ad strip on the profile tab. One banner at a time — the first active one shows.", ratio: "1080x450 (2.4:1)" },
]

const LINK_TYPES = [
  { value: "none", label: "Nothing — just display" },
  { value: "catalog", label: "Catalog" },
  { value: "category", label: "A category…" },
  { value: "product", label: "A product…" },
  { value: "seller", label: "A seller's store…" },
  { value: "campaign", label: "A campaign page…" },
  { value: "url", label: "External website…" },
]

const LINK_VALUE_HINTS: Record<string, string> = {
  category: "Category handle, e.g. womens-fashion",
  product: "Product handle, e.g. iphone-12-128gb",
  seller: "Seller ID, e.g. sel_01J…",
  campaign: "Flag key, e.g. black_friday",
  url: "https://…",
}

const imageUrl = (path?: string | null) =>
  path ? `${__BACKEND_URL__}/static${path}` : null

const fileToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error("read failed"))
    reader.readAsDataURL(file)
  })

const headers = () => ({
  "Content-Type": "application/json",
  ...getAuthHeaders(),
})

const BannerEditor = ({
  banner,
  slot,
  onSaved,
  onDeleted,
  onCancel,
  status,
}: {
  banner: Partial<Banner> & { slot: Banner["slot"] }
  slot: (typeof SLOTS)[number]
  onSaved: () => void
  onDeleted: () => void
  onCancel: () => void
  status: (msg: string, isErr?: boolean) => void
}) => {
  const [form, setForm] = useState({
    enabled: banner.enabled ?? false,
    link_type: banner.link_type ?? "none",
    link_value: banner.link_value ?? "",
    order: banner.order ?? 100,
    starts_at: banner.starts_at ?? "",
    ends_at: banner.ends_at ?? "",
    text_chip: banner.text_chip ?? "",
    text_heading: banner.text_heading ?? "",
    text_sub: banner.text_sub ?? "",
    text_cta: banner.text_cta ?? "",
  })
  const [image, setImage] = useState<string | null>(banner.image ?? null)
  const [busy, setBusy] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }))

  const upload = async (file: File) => {
    setBusy(true)
    try {
      const data = await fileToDataUrl(file)
      const res = await fetch(`${__BACKEND_URL__}/admin/banners/upload`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          slot: banner.slot,
          filename: file.name,
          content_type: file.type,
          data,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        status(json.message ?? "Upload failed", true)
        return
      }
      setImage(json.url)
      status("Image uploaded — save to apply")
    } catch {
      status("Upload failed", true)
    } finally {
      setBusy(false)
    }
  }

  const save = async () => {
    if (!image) {
      status("Upload an image first", true)
      return
    }
    setBusy(true)
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/banners`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          key: banner.key,
          slot: banner.slot,
          enabled: form.enabled,
          image,
          link_type: form.link_type,
          link_value: form.link_value || null,
          order: Number(form.order) || 100,
          starts_at: form.starts_at || null,
          ends_at: form.ends_at || null,
          text_chip: form.text_chip || undefined,
          text_heading: form.text_heading || undefined,
          text_sub: form.text_sub || undefined,
          text_cta: form.text_cta || undefined,
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        status(json.message ?? "Save failed", true)
        return
      }
      status("Saved")
      onSaved()
    } catch {
      status("Save failed", true)
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!banner.key) return
    if (!window.confirm("Delete this banner? This cannot be undone.")) return
    setBusy(true)
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/banners`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ key: banner.key, _delete: true }),
      })
      if (!res.ok) {
        const json = await res.json()
        status(json.message ?? "Delete failed", true)
        return
      }
      status("Deleted")
      onDeleted()
    } finally {
      setBusy(false)
    }
  }

  const preview = imageUrl(image)

  return (
    <div className="flex flex-col gap-y-3 rounded-lg border border-ui-border-base bg-ui-bg-subtle p-4">
      {/* artwork */}
      <div className="flex items-start gap-x-4">
        <div
          className="flex h-20 w-40 shrink-0 items-center justify-center overflow-hidden rounded-md border border-ui-border-base bg-ui-bg-base cursor-pointer"
          onClick={() => fileRef.current?.click()}
          title={`Upload artwork — ${slot.ratio}`}
        >
          {preview ? (
            <img src={preview} alt="" className="h-full w-full object-cover" />
          ) : (
            <Text size="xsmall" className="text-ui-fg-muted px-2 text-center">
              Click to upload ({slot.ratio})
            </Text>
          )}
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void upload(f)
            e.target.value = ""
          }}
        />
        <div className="flex flex-col gap-y-1">
          <Text size="xsmall" className="text-ui-fg-muted">
            Artwork {slot.ratio}. Upload a Photoshop-ready image — any text belongs in the artwork itself.
          </Text>
          <div className="flex items-center gap-x-2">
            <input
              type="checkbox"
              id={`en-${banner.key ?? "new"}`}
              checked={form.enabled}
              onChange={(e) => set({ enabled: e.target.checked })}
            />
            <label htmlFor={`en-${banner.key ?? "new"}`} className="text-sm">
              Live in the app
            </label>
          </div>
        </div>
      </div>

      {/* destination */}
      <div className="grid grid-cols-2 gap-x-3">
        <div className="flex flex-col gap-y-1">
          <Text size="xsmall" weight="plus">Tap destination</Text>
          <Select value={form.link_type} onValueChange={(v) => set({ link_type: v })}>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              {LINK_TYPES.map((lt) => (
                <Select.Item key={lt.value} value={lt.value}>
                  {lt.label}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>
        {LINK_VALUE_HINTS[form.link_type] ? (
          <div className="flex flex-col gap-y-1">
            <Text size="xsmall" weight="plus">{LINK_VALUE_HINTS[form.link_type]}</Text>
            <Input
              value={form.link_value ?? ""}
              onChange={(e) => set({ link_value: e.target.value })}
              placeholder={LINK_VALUE_HINTS[form.link_type]}
            />
          </div>
        ) : (
          <div />
        )}
      </div>

      {/* order + schedule */}
      <div className="grid grid-cols-3 gap-x-3">
        <div className="flex flex-col gap-y-1">
          <Text size="xsmall" weight="plus">Order (lower shows first)</Text>
          <Input
            type="number"
            value={String(form.order)}
            onChange={(e) => set({ order: Number(e.target.value) })}
          />
        </div>
        <div className="flex flex-col gap-y-1">
          <Text size="xsmall" weight="plus">Start date (optional)</Text>
          <Input
            type="date"
            value={form.starts_at ?? ""}
            onChange={(e) => set({ starts_at: e.target.value })}
          />
        </div>
        <div className="flex flex-col gap-y-1">
          <Text size="xsmall" weight="plus">End date (optional)</Text>
          <Input
            type="date"
            value={form.ends_at ?? ""}
            onChange={(e) => set({ ends_at: e.target.value })}
          />
        </div>
      </div>
      <Text size="xsmall" className="text-ui-fg-muted">
        Dates are inclusive and optional — set an end date and the banner takes itself down. Empty means it runs until you switch it off.
      </Text>

      {/* home_mid copy */}
      {banner.slot === "home_mid" && (
        <div className="flex flex-col gap-y-2 rounded-md border border-ui-border-base p-3">
          <Text size="xsmall" weight="plus">Mid-feed text (this slot only — leave empty for the built-in defaults)</Text>
          <div className="grid grid-cols-2 gap-x-3 gap-y-2">
            <Input placeholder="Chip, e.g. NEW" value={form.text_chip} onChange={(e) => set({ text_chip: e.target.value })} />
            <Input placeholder="Button label, e.g. Explore" value={form.text_cta} onChange={(e) => set({ text_cta: e.target.value })} />
            <Input placeholder="Heading" value={form.text_heading} onChange={(e) => set({ text_heading: e.target.value })} />
            <Input placeholder="Subheading" value={form.text_sub} onChange={(e) => set({ text_sub: e.target.value })} />
          </div>
          <Text size="xsmall" className="text-ui-fg-muted">
            One language only — this text shows as typed in both English and French apps.
          </Text>
        </div>
      )}

      {/* actions */}
      <div className="flex items-center gap-x-2 pt-1">
        <Button size="small" onClick={() => void save()} disabled={busy}>
          Save banner
        </Button>
        {banner.key && (
          <Button size="small" variant="danger" onClick={() => void remove()} disabled={busy}>
            <Trash className="mr-1" /> Delete
          </Button>
        )}
        <Button size="small" variant="secondary" onClick={onCancel} disabled={busy}>
          Close
        </Button>
      </div>
    </div>
  )
}

const BannersPage = () => {
  const [banners, setBanners] = useState<Banner[]>([])
  const [loading, setLoading] = useState(true)
  const [msg, setMsg] = useState<{ text: string; err: boolean } | null>(null)
  const [editing, setEditing] = useState<string | null>(null)

  const status = (text: string, err = false) => {
    setMsg({ text, err })
    setTimeout(() => setMsg(null), 5000)
  }

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/banners`, { headers: headers() })
      const json = await res.json()
      setBanners(json.banners ?? [])
    } catch {
      status("Failed to load banners", true)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const refresh = () => {
    setEditing(null)
    void load()
  }

  return (
    <div className="flex flex-col gap-y-6">
      <div>
        <Heading level="h1">Banners</Heading>
        <Text className="text-ui-fg-subtle">
          Advertisement artwork across the app. Upload, schedule and target each placement — no app release needed. Empty slots show the built-in default artwork.
        </Text>
      </div>

      {msg && (
        <div className={`rounded-md border px-3 py-2 text-sm ${msg.err ? "border-ui-border-error bg-ui-bg-error text-ui-fg-error" : "border-ui-border-base bg-ui-bg-subtle"}`}>
          {msg.text}
        </div>
      )}

      {SLOTS.map((slot) => {
        const rows = banners.filter((b) => b.slot === slot.id)
        const addingKey = `new:${slot.id}`
        return (
          <div key={slot.id} className="flex flex-col gap-y-3">
            <div className="flex items-center justify-between">
              <div>
                <Heading level="h2">{slot.label}</Heading>
                <Text size="small" className="text-ui-fg-muted">{slot.hint}</Text>
              </div>
              <Button
                size="small"
                variant="secondary"
                onClick={() => setEditing(editing === addingKey ? null : addingKey)}
              >
                <Plus className="mr-1" /> Add banner
              </Button>
            </div>

            {editing === addingKey && (
              <BannerEditor
                banner={{ slot: slot.id }}
                slot={slot}
                onSaved={refresh}
                onDeleted={refresh}
                onCancel={() => setEditing(null)}
                status={status}
              />
            )}

            {loading ? (
              <Text size="small" className="text-ui-fg-muted">Loading…</Text>
            ) : rows.length === 0 && editing !== addingKey ? (
              <Text size="small" className="text-ui-fg-muted">
                No banners yet — the app shows its built-in default for this slot.
              </Text>
            ) : (
              rows.map((b) => {
                const open = editing === b.key
                const now = new Date().toISOString().slice(0, 10)
                const scheduled =
                  (b.starts_at && b.starts_at > now) || (b.ends_at && b.ends_at < now)
                return (
                  <div key={b.key} className="flex flex-col gap-y-2">
                    <div
                      className="flex items-center gap-x-4 rounded-lg border border-ui-border-base p-3 cursor-pointer hover:bg-ui-bg-subtle"
                      onClick={() => setEditing(open ? null : b.key)}
                    >
                      <div className="h-12 w-24 shrink-0 overflow-hidden rounded-md border border-ui-border-base bg-ui-bg-base">
                        {b.image ? (
                          <img src={imageUrl(b.image) ?? ""} alt="" className="h-full w-full object-cover" />
                        ) : null}
                      </div>
                      <div className="flex flex-1 flex-col">
                        <div className="flex items-center gap-x-2">
                          {b.enabled && !scheduled ? (
                            <Badge color="green">Live</Badge>
                          ) : b.enabled && scheduled ? (
                            <Badge color="orange">Scheduled out</Badge>
                          ) : (
                            <Badge color="grey">Off</Badge>
                          )}
                          {b.order != null && (
                            <Text size="xsmall" className="text-ui-fg-muted">order {b.order}</Text>
                          )}
                          {(b.starts_at || b.ends_at) && (
                            <Text size="xsmall" className="text-ui-fg-muted">
                              {b.starts_at ?? "…"} → {b.ends_at ?? "…"}
                            </Text>
                          )}
                        </div>
                        <Text size="xsmall" className="text-ui-fg-muted">
                          {b.link_type && b.link_type !== "none"
                            ? `taps → ${b.link_type}${b.link_value ? `: ${b.link_value}` : ""}`
                            : "display only"}
                        </Text>
                      </div>
                    </div>
                    {open && (
                      <BannerEditor
                        banner={b}
                        slot={slot}
                        onSaved={refresh}
                        onDeleted={refresh}
                        onCancel={() => setEditing(null)}
                        status={status}
                      />
                    )}
                  </div>
                )
              })
            )}
          </div>
        )
      })}
    </div>
  )
}

export default BannersPage
