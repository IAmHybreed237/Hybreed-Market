import { useEffect, useState } from "react"
import { Trophy } from "@medusajs/icons"
import { getAuthHeaders } from "@mercurjs/admin"
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Table,
  Text,
} from "@medusajs/ui"

declare const __BACKEND_URL__: string

export const config = {
  label: "Auctions",
  icon: Trophy,
}

type Auction = {
  id: string
  title: string
  status: "draft" | "scheduled" | "live" | "ended" | "canceled"
  currency_code: string
  starting_price: { numeric?: number } | number
  current_price: { numeric?: number } | number | null
  bid_increment: { numeric?: number } | number
  start_at: string
  end_at: string
  seller_id: string
  offer_id: string
}

const num = (v: { numeric?: number } | number | null | undefined) =>
  v == null ? 0 : typeof v === "number" ? v : (v.numeric ?? 0)

const fmt = (n: number) => `${Math.round(n).toLocaleString("en-US")} XAF`
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  })

const STATUS_COLOR: Record<
  Auction["status"],
  "grey" | "blue" | "green" | "orange" | "red"
> = {
  draft: "grey",
  scheduled: "blue",
  live: "green",
  ended: "orange",
  canceled: "red",
}

const FILTERS = ["", "live", "scheduled", "ended", "canceled"] as const

const AuctionsPage = () => {
  const [filter, setFilter] = useState("")
  const [auctions, setAuctions] = useState<Auction[] | null>(null)
  const [msg, setMsg] = useState("")
  const [showForm, setShowForm] = useState(false)
  const [busy, setBusy] = useState(false)
  const [form, setForm] = useState({
    title: "",
    offer_id: "",
    seller_id: "",
    starting_price: "",
    bid_increment: "",
    start_at: "",
    end_at: "",
  })

  const load = async () => {
    try {
      const q = filter ? `?status=${filter}` : ""
      const res = await fetch(`${__BACKEND_URL__}/admin/auctions${q}`, {
        headers: getAuthHeaders(),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setAuctions(j.auctions ?? [])
      } else {
        setMsg(j.message ?? "Could not load auctions")
      }
    } catch {
      setMsg("Could not load auctions")
    }
  }

  useEffect(() => {
    load()
  }, [filter])

  const create = async () => {
    const f = form
    if (
      !f.title.trim() ||
      !f.offer_id.trim() ||
      !f.seller_id.trim() ||
      !(Number(f.starting_price) > 0) ||
      !(Number(f.bid_increment) > 0) ||
      !f.start_at ||
      !f.end_at
    ) {
      setMsg("Fill every field: title, offer ID, seller ID, prices, dates")
      return
    }
    setBusy(true)
    setMsg("")
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/auctions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          title: f.title.trim(),
          offer_id: f.offer_id.trim(),
          seller_id: f.seller_id.trim(),
          currency_code: "xaf",
          starting_price: Number(f.starting_price),
          bid_increment: Number(f.bid_increment),
          start_at: new Date(f.start_at).toISOString(),
          end_at: new Date(f.end_at).toISOString(),
        }),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setMsg("Auction created")
        setShowForm(false)
        setForm({
          title: "",
          offer_id: "",
          seller_id: "",
          starting_price: "",
          bid_increment: "",
          start_at: "",
          end_at: "",
        })
        load()
      } else {
        setMsg(j.message ?? "Could not create auction")
      }
    } catch {
      setMsg("Could not create auction")
    }
    setBusy(false)
  }

  return (
    <Container className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <Heading level="h1">Auctions</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Live and scheduled auctions. Creating one needs the seller's
            offer ID — find it on the offer's page in Products.
          </Text>
        </div>
        <Button variant="secondary" onClick={() => setShowForm((v) => !v)}>
          {showForm ? "Close form" : "New auction"}
        </Button>
      </div>

      {showForm && (
        <div className="mb-6 grid max-w-3xl grid-cols-2 gap-3 rounded-lg border border-ui-border-base p-4">
          <Input
            placeholder="Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <Input
            placeholder="Offer ID (ofr_…)"
            value={form.offer_id}
            onChange={(e) => setForm({ ...form, offer_id: e.target.value })}
          />
          <Input
            placeholder="Seller ID (sel_…)"
            value={form.seller_id}
            onChange={(e) => setForm({ ...form, seller_id: e.target.value })}
          />
          <Input
            placeholder="Starting price XAF"
            type="number"
            value={form.starting_price}
            onChange={(e) =>
              setForm({ ...form, starting_price: e.target.value })
            }
          />
          <Input
            placeholder="Bid increment XAF"
            type="number"
            value={form.bid_increment}
            onChange={(e) =>
              setForm({ ...form, bid_increment: e.target.value })
            }
          />
          <div className="flex flex-col gap-1">
            <Text size="xsmall" className="text-ui-fg-muted">
              Starts
            </Text>
            <Input
              type="datetime-local"
              value={form.start_at}
              onChange={(e) => setForm({ ...form, start_at: e.target.value })}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Text size="xsmall" className="text-ui-fg-muted">
              Ends
            </Text>
            <Input
              type="datetime-local"
              value={form.end_at}
              onChange={(e) => setForm({ ...form, end_at: e.target.value })}
            />
          </div>
          <div>
            <Button isLoading={busy} onClick={create}>
              Create auction
            </Button>
          </div>
        </div>
      )}

      <div className="mb-4 flex gap-2">
        {FILTERS.map((f) => (
          <Button
            key={f || "all"}
            size="small"
            variant={filter === f ? "primary" : "secondary"}
            onClick={() => setFilter(f)}
          >
            {f ? f[0].toUpperCase() + f.slice(1) : "All"}
          </Button>
        ))}
      </div>

      {msg && (
        <Text size="small" className="mb-3 text-ui-fg-interactive">
          {msg}
        </Text>
      )}

      {auctions === null ? (
        <Text>Loading…</Text>
      ) : auctions.length === 0 ? (
        <Text className="text-ui-fg-subtle">No auctions here.</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Title</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell>Current</Table.HeaderCell>
              <Table.HeaderCell>Start</Table.HeaderCell>
              <Table.HeaderCell>End</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {auctions.map((a) => (
              <Table.Row key={a.id}>
                <Table.Cell className="font-medium">{a.title}</Table.Cell>
                <Table.Cell>
                  <Badge color={STATUS_COLOR[a.status]}>{a.status}</Badge>
                </Table.Cell>
                <Table.Cell>
                  {fmt(num(a.current_price ?? a.starting_price))}
                </Table.Cell>
                <Table.Cell className="text-xs">
                  {fmtDate(a.start_at)}
                </Table.Cell>
                <Table.Cell className="text-xs">
                  {fmtDate(a.end_at)}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      )}
    </Container>
  )
}

export default AuctionsPage
