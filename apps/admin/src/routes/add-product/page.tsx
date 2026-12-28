import { useCallback, useEffect, useRef, useState } from "react"
import { Plus, ShoppingBag, Trash, X } from "@medusajs/icons"
import { getAuthHeaders } from "@mercurjs/admin"
import { Button, Heading, Input, Select, Text, Textarea } from "@medusajs/ui"

declare const __BACKEND_URL__: string

export const config = {
  label: "Add product",
  icon: ShoppingBag,
}

type Seller = { id: string; name?: string; email?: string }
type Category = { id: string; name: string; handle: string; parent_category_id?: string | null }

type VariantRow = {
  title: string
  sku: string
  price: string
  stock: string
  options: Record<string, string>
}

type OptionAxis = { title: string; values: string }

const CONDITIONS = [
  "New",
  "New (sealed)",
  "Used - like new",
  "Used - good",
  "Used - fair",
]

const headers = () => ({
  "Content-Type": "application/json",
  ...getAuthHeaders(),
})

const fileToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error("read failed"))
    reader.readAsDataURL(file)
  })

const imageUrl = (path: string) => `${__BACKEND_URL__}/static${path}`

const cartesian = (axes: { title: string; values: string[] }[]): Record<string, string>[] => {
  if (axes.length === 0) return []
  let rows: Record<string, string>[] = [{}]
  for (const axis of axes) {
    const next: Record<string, string>[] = []
    for (const row of rows) {
      for (const v of axis.values) {
        next.push({ ...row, [axis.title]: v })
      }
    }
    rows = next
  }
  return rows
}

const AddProductPage = () => {
  // reference data
  const [sellers, setSellers] = useState<Seller[]>([])
  const [categories, setCategories] = useState<Category[]>([])

  // form state
  const [sellerId, setSellerId] = useState("")
  const [title, setTitle] = useState("")
  const [subtitle, setSubtitle] = useState("")
  const [description, setDescription] = useState("")
  const [handle, setHandle] = useState("")
  const [categoryId, setCategoryId] = useState("")
  const [images, setImages] = useState<string[]>([])
  const [axes, setAxes] = useState<OptionAxis[]>([])
  const [variants, setVariants] = useState<VariantRow[]>([
    { title: "Default", sku: "", price: "", stock: "1", options: {} },
  ])
  const [condition, setCondition] = useState("New")
  const [brand, setBrand] = useState("")
  const [model, setModel] = useState("")
  const [specs, setSpecs] = useState<{ key: string; value: string }[]>([])

  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; err: boolean } | null>(null)
  const [done, setDone] = useState<{ product_id: string; handle: string } | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  const status = (text: string, err = false) => {
    setMsg({ text, err })
    if (!err) setTimeout(() => setMsg(null), 6000)
  }

  // ---- reference data ----
  useEffect(() => {
    const load = async () => {
      try {
        const [sRes, cRes] = await Promise.all([
          fetch(`${__BACKEND_URL__}/admin/sellers?limit=200&fields=id,name,email`, { headers: headers() }),
          fetch(`${__BACKEND_URL__}/admin/product-categories?limit=300&fields=id,name,handle,parent_category_id`, { headers: headers() }),
        ])
        const sJson = await sRes.json()
        const cJson = await cRes.json()
        setSellers(sJson.sellers ?? [])
        setCategories(cJson.product_categories ?? [])
      } catch {
        status("Failed to load sellers/categories — is the API up?", true)
      }
    }
    void load()
  }, [])

  // ---- image upload ----
  const uploadImage = async (file: File) => {
    setBusy(true)
    try {
      const data = await fileToDataUrl(file)
      const res = await fetch(`${__BACKEND_URL__}/admin/catalog-products/upload`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({ filename: file.name, content_type: file.type, data }),
      })
      const json = await res.json()
      if (!res.ok) {
        status(json.message ?? "Upload failed", true)
        return
      }
      setImages((imgs) => [...imgs, json.url])
    } catch {
      status("Upload failed", true)
    } finally {
      setBusy(false)
    }
  }

  // ---- variant matrix from axes ----
  const regenerateMatrix = useCallback(() => {
    const parsed = axes
      .map((a) => ({
        title: a.title.trim(),
        values: a.values.split(",").map((v) => v.trim()).filter(Boolean),
      }))
      .filter((a) => a.title && a.values.length > 0)
    if (parsed.length === 0) {
      setVariants([{ title: "Default", sku: "", price: "", stock: "1", options: {} }])
      return
    }
    const combos = cartesian(parsed)
    setVariants((prev) =>
      combos.map((opts) => {
        const key = Object.values(opts).join(" / ")
        const existing = prev.find(
          (p) => JSON.stringify(p.options) === JSON.stringify(opts),
        )
        return (
          existing ?? {
            title: key,
            sku: "",
            price: prev[0]?.price ?? "",
            stock: prev[0]?.stock ?? "1",
            options: opts,
          }
        )
      }),
    )
  }, [axes])

  const setVariant = (i: number, patch: Partial<VariantRow>) =>
    setVariants((vs) => vs.map((v, j) => (j === i ? { ...v, ...patch } : v)))

  // ---- submit ----
  const submit = async () => {
    if (!sellerId) return status("Pick the seller this product belongs to", true)
    if (!title.trim()) return status("Title is required", true)
    if (variants.some((v) => !v.price || Number(v.price) <= 0))
      return status("Every variant needs a positive XAF price", true)

    setBusy(true)
    setDone(null)
    try {
      const metadata: Record<string, string> = { condition }
      if (brand.trim()) metadata.brand = brand.trim()
      if (model.trim()) metadata.model = model.trim()
      for (const s of specs) {
        if (s.key.trim() && s.value.trim()) metadata[s.key.trim()] = s.value.trim()
      }

      const parsedAxes = axes
        .map((a) => ({
          title: a.title.trim(),
          values: a.values.split(",").map((v) => v.trim()).filter(Boolean),
        }))
        .filter((a) => a.title && a.values.length > 0)

      const res = await fetch(`${__BACKEND_URL__}/admin/catalog-products`, {
        method: "POST",
        headers: headers(),
        body: JSON.stringify({
          seller_id: sellerId,
          title: title.trim(),
          subtitle: subtitle.trim() || undefined,
          description: description.trim() || undefined,
          handle: handle.trim() || undefined,
          category_ids: categoryId ? [categoryId] : [],
          images,
          metadata,
          options: parsedAxes,
          variants: variants.map((v) => ({
            title: v.title.trim() || "Default",
            sku: v.sku.trim() || undefined,
            options: v.options,
            price: Number(v.price),
            stock: Number(v.stock) || 0,
          })),
        }),
      })
      const json = await res.json()
      if (!res.ok) {
        status(json.message ?? "Creation failed", true)
        return
      }
      setDone(json)
      status("Product created — live in the app now")
    } catch {
      status("Creation failed", true)
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setDone(null)
    setTitle("")
    setSubtitle("")
    setDescription("")
    setHandle("")
    setCategoryId("")
    setImages([])
    setAxes([])
    setVariants([{ title: "Default", sku: "", price: "", stock: "1", options: {} }])
    setBrand("")
    setModel("")
    setSpecs([])
    setCondition("New")
    setMsg(null)
  }

  const catLabel = (c: Category) => {
    const depth = categories.filter((x) => x.parent_category_id && x.id === c.id).length
    return `${c.parent_category_id ? "— " : ""}${c.name}`
  }

  if (done) {
    return (
      <div className="flex flex-col gap-y-4">
        <Heading level="h1">Product created</Heading>
        <Text>
          The product is live in the app with price and stock. Handle: <code>{done.handle}</code>
        </Text>
        <div className="flex gap-x-2">
          <Button onClick={reset}>
            <Plus className="mr-1" /> Add another product
          </Button>
          <Button variant="secondary" onClick={() => (window.location.href = `/products/${done.product_id}`)}>
            Open in Products
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-y-6 max-w-3xl">
      <div>
        <Heading level="h1">Add product</Heading>
        <Text className="text-ui-fg-subtle">
          Upload a product for a seller — catalog entry, variants, XAF price and stock in one step. The product is live in the app the moment you save.
        </Text>
      </div>

      {msg && (
        <div className={`rounded-md border px-3 py-2 text-sm ${msg.err ? "border-ui-border-error bg-ui-bg-error text-ui-fg-error" : "border-ui-border-base bg-ui-bg-subtle"}`}>
          {msg.text}
        </div>
      )}

      {/* seller */}
      <div className="flex flex-col gap-y-2 rounded-lg border border-ui-border-base p-4">
        <Heading level="h2">Seller</Heading>
        <Select value={sellerId} onValueChange={setSellerId}>
          <Select.Trigger>
            <Select.Value placeholder="Whose shop is this?" />
          </Select.Trigger>
          <Select.Content>
            {sellers.map((s) => (
              <Select.Item key={s.id} value={s.id}>
                {s.name ?? s.email ?? s.id}
              </Select.Item>
            ))}
          </Select.Content>
        </Select>
      </div>

      {/* basics */}
      <div className="flex flex-col gap-y-3 rounded-lg border border-ui-border-base p-4">
        <Heading level="h2">Basics</Heading>
        <div className="flex flex-col gap-y-1">
          <Text size="xsmall" weight="plus">Title *</Text>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder='e.g. PS5 Standard Console + 2 Controllers — Like New' />
        </div>
        <div className="flex flex-col gap-y-1">
          <Text size="xsmall" weight="plus">Subtitle</Text>
          <Input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Short selling line shown under the title" />
        </div>
        <div className="flex flex-col gap-y-1">
          <Text size="xsmall" weight="plus">Description</Text>
          <Textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={6} placeholder="Full description — what's included, condition notes, key features" />
        </div>
        <div className="flex flex-col gap-y-1">
          <Text size="xsmall" weight="plus">Handle (optional — auto-generated from title)</Text>
          <Input value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="ps5-standard-console-bundle" />
        </div>
        <div className="flex flex-col gap-y-1">
          <Text size="xsmall" weight="plus">Category</Text>
          <Select value={categoryId} onValueChange={setCategoryId}>
            <Select.Trigger>
              <Select.Value placeholder="Pick a category" />
            </Select.Trigger>
            <Select.Content>
              {categories.map((c) => (
                <Select.Item key={c.id} value={c.id}>
                  {catLabel(c)}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>
      </div>

      {/* images */}
      <div className="flex flex-col gap-y-3 rounded-lg border border-ui-border-base p-4">
        <Heading level="h2">Images</Heading>
        <Text size="xsmall" className="text-ui-fg-muted">First image becomes the thumbnail. Upload real photos — at least 400px wide.</Text>
        <div className="flex flex-wrap gap-3">
          {images.map((img, i) => (
            <div key={img} className="relative h-24 w-24 overflow-hidden rounded-md border border-ui-border-base">
              <img src={imageUrl(img)} alt="" className="h-full w-full object-cover" />
              {i === 0 && (
                <span className="absolute bottom-0 left-0 right-0 bg-black/50 text-center text-[10px] text-white">thumbnail</span>
              )}
              <button
                className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white"
                onClick={() => setImages((imgs) => imgs.filter((x) => x !== img))}
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
          <button
            className="flex h-24 w-24 items-center justify-center rounded-md border border-dashed border-ui-border-base text-ui-fg-muted hover:bg-ui-bg-subtle"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
          >
            <Plus />
          </button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void uploadImage(f)
            e.target.value = ""
          }}
        />
      </div>

      {/* variant axes */}
      <div className="flex flex-col gap-y-3 rounded-lg border border-ui-border-base p-4">
        <Heading level="h2">Variations</Heading>
        <Text size="xsmall" className="text-ui-fg-muted">
          No variations? Leave this empty — one default variant is created below. Otherwise define up to 2 axes (e.g. Color: Black, Brown, Burgundy) and the variant matrix generates itself.
        </Text>
        {axes.map((axis, i) => (
          <div key={i} className="flex items-end gap-x-2">
            <div className="flex flex-col gap-y-1">
              <Text size="xsmall" weight="plus">Axis name</Text>
              <Input value={axis.title} placeholder="Color" onChange={(e) => setAxes((as) => as.map((a, j) => (j === i ? { ...a, title: e.target.value } : a)))} />
            </div>
            <div className="flex flex-1 flex-col gap-y-1">
              <Text size="xsmall" weight="plus">Values (comma-separated)</Text>
              <Input value={axis.values} placeholder="Black, Brown, Burgundy" onChange={(e) => setAxes((as) => as.map((a, j) => (j === i ? { ...a, values: e.target.value } : a)))} />
            </div>
            <Button variant="secondary" size="small" onClick={() => setAxes((as) => as.filter((_, j) => j !== i))}>
              <Trash />
            </Button>
          </div>
        ))}
        <div className="flex gap-x-2">
          {axes.length < 2 && (
            <Button variant="secondary" size="small" onClick={() => setAxes((as) => [...as, { title: "", values: "" }])}>
              <Plus className="mr-1" /> Add axis
            </Button>
          )}
          {axes.length > 0 && (
            <Button variant="secondary" size="small" onClick={regenerateMatrix}>
              Generate variant matrix
            </Button>
          )}
        </div>
      </div>

      {/* variants */}
      <div className="flex flex-col gap-y-3 rounded-lg border border-ui-border-base p-4">
        <Heading level="h2">Variants — price &amp; stock</Heading>
        <Text size="xsmall" className="text-ui-fg-muted">
          Each variant becomes a sellable offer at the seller's location. Price in XAF.
        </Text>
        {variants.map((v, i) => (
          <div key={i} className="grid grid-cols-[1fr_120px_110px_80px] items-end gap-x-2">
            <div className="flex flex-col gap-y-1">
              <Text size="xsmall" weight="plus">{i === 0 ? "Variant title" : ""}</Text>
              <Input value={v.title} onChange={(e) => setVariant(i, { title: e.target.value })} />
            </div>
            <div className="flex flex-col gap-y-1">
              <Text size="xsmall" weight="plus">{i === 0 ? "SKU (optional)" : ""}</Text>
              <Input value={v.sku} onChange={(e) => setVariant(i, { sku: e.target.value })} />
            </div>
            <div className="flex flex-col gap-y-1">
              <Text size="xsmall" weight="plus">{i === 0 ? "Price XAF *" : ""}</Text>
              <Input type="number" value={v.price} onChange={(e) => setVariant(i, { price: e.target.value })} placeholder="255000" />
            </div>
            <div className="flex flex-col gap-y-1">
              <Text size="xsmall" weight="plus">{i === 0 ? "Stock *" : ""}</Text>
              <Input type="number" value={v.stock} onChange={(e) => setVariant(i, { stock: e.target.value })} />
            </div>
          </div>
        ))}
        {axes.length === 0 && variants.length < 20 && (
          <Button
            variant="secondary"
            size="small"
            className="self-start"
            onClick={() => setVariants((vs) => [...vs, { title: "", sku: "", price: vs[0]?.price ?? "", stock: "1", options: {} }])}
          >
            <Plus className="mr-1" /> Add another variant
          </Button>
        )}
      </div>

      {/* specs */}
      <div className="flex flex-col gap-y-3 rounded-lg border border-ui-border-base p-4">
        <Heading level="h2">Specs &amp; condition</Heading>
        <div className="grid grid-cols-3 gap-x-3">
          <div className="flex flex-col gap-y-1">
            <Text size="xsmall" weight="plus">Condition</Text>
            <Select value={condition} onValueChange={setCondition}>
              <Select.Trigger>
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                {CONDITIONS.map((c) => (
                  <Select.Item key={c} value={c}>{c}</Select.Item>
                ))}
              </Select.Content>
            </Select>
          </div>
          <div className="flex flex-col gap-y-1">
            <Text size="xsmall" weight="plus">Brand</Text>
            <Input value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Sony" />
          </div>
          <div className="flex flex-col gap-y-1">
            <Text size="xsmall" weight="plus">Model</Text>
            <Input value={model} onChange={(e) => setModel(e.target.value)} placeholder="PlayStation 5 Standard" />
          </div>
        </div>
        <Text size="xsmall" className="text-ui-fg-muted">
          Anything other than "New" makes the product appear in the secondhand surface automatically.
        </Text>
        {specs.map((s, i) => (
          <div key={i} className="flex items-end gap-x-2">
            <div className="flex flex-col gap-y-1">
              <Input value={s.key} placeholder="storage" onChange={(e) => setSpecs((ss) => ss.map((x, j) => (j === i ? { ...x, key: e.target.value } : x)))} />
            </div>
            <div className="flex flex-1 flex-col gap-y-1">
              <Input value={s.value} placeholder="825GB SSD" onChange={(e) => setSpecs((ss) => ss.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
            </div>
            <Button variant="secondary" size="small" onClick={() => setSpecs((ss) => ss.filter((_, j) => j !== i))}>
              <Trash />
            </Button>
          </div>
        ))}
        <Button variant="secondary" size="small" className="self-start" onClick={() => setSpecs((ss) => [...ss, { key: "", value: "" }])}>
          <Plus className="mr-1" /> Add spec row
        </Button>
      </div>

      <div className="flex gap-x-2 pb-8">
        <Button onClick={() => void submit()} disabled={busy}>
          {busy ? "Creating…" : "Create product"}
        </Button>
        <Button variant="secondary" onClick={reset} disabled={busy}>
          Clear form
        </Button>
      </div>
    </div>
  )
}

export default AddProductPage
