import { useState } from "react"
import { CurrencyDollar } from "@medusajs/icons"
import { getAuthHeaders } from "@mercurjs/admin"
import {
  Badge,
  Button,
  Container,
  Heading,
  Input,
  Select,
  Table,
  Text,
} from "@medusajs/ui"

declare const __BACKEND_URL__: string

export const config = {
  label: "Wallet accounts",
  icon: CurrencyDollar,
}

type WalletView = {
  found: boolean
  customer?: { id: string; name: string | null; phone: string | null; email: string | null }
  balance?: number
  points?: number
  entries?: {
    id: string
    amount: { numeric?: number } | number
    type: string
    status: string
    description: string | null
    created_at: string
  }[]
  topups?: {
    id: string
    amount: { numeric?: number } | number
    status: string
    created_at: string
  }[]
}

const num = (v: { numeric?: number } | number) =>
  typeof v === "number" ? v : (v?.numeric ?? 0)

const fmt = (n: number) => `${Math.round(n).toLocaleString("en-US")} XAF`
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  })

const WalletAccountsPage = () => {
  const [query, setQuery] = useState("")
  const [view, setView] = useState<WalletView | null>(null)
  const [msg, setMsg] = useState("")
  const [busy, setBusy] = useState(false)
  const [direction, setDirection] = useState<"credit" | "debit">("credit")
  const [amount, setAmount] = useState("")
  const [points, setPoints] = useState("")
  const [note, setNote] = useState("")

  const lookup = async () => {
    const q = query.trim()
    if (!q) return
    setBusy(true)
    setMsg("")
    setView(null)
    try {
      const param = q.startsWith("cus_")
        ? `customer_id=${encodeURIComponent(q)}`
        : `phone=${encodeURIComponent(q)}`
      const res = await fetch(
        `${__BACKEND_URL__}/admin/wallet/accounts?${param}`,
        { headers: getAuthHeaders() }
      )
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setView(j)
        if (!j.found) setMsg("No customer found for that lookup")
      } else {
        setMsg(j.message ?? "Lookup failed")
      }
    } catch {
      setMsg("Lookup failed")
    }
    setBusy(false)
  }

  const adjust = async () => {
    if (!view?.customer) return
    const amt = Math.round(Number(amount))
    const pts = Math.floor(Number(points))
    if (!(amt > 0) && !(pts > 0)) {
      setMsg("Enter an amount or points")
      return
    }
    if (!note.trim()) {
      setMsg("A note is required — it goes on the ledger")
      return
    }
    setBusy(true)
    setMsg("")
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/wallet/adjust`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          customer_id: view.customer.id,
          direction,
          amount: amt > 0 ? amt : undefined,
          points: pts > 0 ? pts : undefined,
          note: note.trim(),
        }),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setMsg(
          `Done — new balance ${fmt(j.balance ?? 0)}, ${j.points ?? 0} pts`
        )
        setAmount("")
        setPoints("")
        setNote("")
        lookup()
      } else {
        setMsg(j.message ?? "Adjustment failed")
      }
    } catch {
      setMsg("Adjustment failed")
    }
    setBusy(false)
  }

  return (
    <Container className="p-6">
      <div className="mb-4">
        <Heading level="h1">Wallet accounts</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Look up a customer by MoMo number or customer ID to see their
          balance, points and ledger — then credit or debit them here.
        </Text>
      </div>

      <div className="mb-4 flex gap-2">
        <Input
          className="w-[320px]"
          placeholder="6XX XXX XXX or cus_…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && lookup()}
        />
        <Button isLoading={busy} onClick={lookup}>
          Look up
        </Button>
      </div>

      {msg && (
        <Text size="small" className="mb-3 text-ui-fg-interactive">
          {msg}
        </Text>
      )}

      {view?.found && view.customer && (
        <>
          <div className="mb-6 grid max-w-2xl grid-cols-3 gap-3">
            <div className="rounded-lg border border-ui-border-base p-3">
              <div className="text-ui-fg-muted text-xs">Customer</div>
              <div className="font-medium">
                {view.customer.name ?? "—"}
              </div>
              <div className="text-ui-fg-muted text-xs">
                {view.customer.phone ?? view.customer.email ?? ""}
              </div>
            </div>
            <div className="rounded-lg border border-ui-border-base p-3">
              <div className="text-ui-fg-muted text-xs">Balance</div>
              <div className="text-lg font-semibold">
                {fmt(view.balance ?? 0)}
              </div>
            </div>
            <div className="rounded-lg border border-ui-border-base p-3">
              <div className="text-ui-fg-muted text-xs">HB points</div>
              <div className="text-lg font-semibold">
                {view.points ?? 0} pts
              </div>
            </div>
          </div>

          <div className="mb-6 max-w-2xl rounded-lg border border-ui-border-base p-4">
            <Heading level="h3" className="mb-3">
              Adjust this wallet
            </Heading>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                value={direction}
                onValueChange={(v) => setDirection(v as "credit" | "debit")}
              >
                <Select.Trigger className="w-[120px]">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  <Select.Item value="credit">Credit</Select.Item>
                  <Select.Item value="debit">Debit</Select.Item>
                </Select.Content>
              </Select>
              <Input
                className="w-[140px]"
                placeholder="Amount XAF"
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
              <Input
                className="w-[140px]"
                placeholder="Points (opt.)"
                type="number"
                value={points}
                onChange={(e) => setPoints(e.target.value)}
              />
              <Input
                className="w-[240px]"
                placeholder="Reason (required)"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <Button isLoading={busy} onClick={adjust}>
                {direction === "credit" ? "Credit" : "Debit"}
              </Button>
            </div>
            <Text size="xsmall" className="text-ui-fg-muted mt-2">
              Debits refuse to take the balance below zero. Every entry is
              written to the ledger with your name on it.
            </Text>
          </div>

          <Heading level="h3" className="mb-2">
            Recent ledger
          </Heading>
          {(view.entries ?? []).length === 0 ? (
            <Text className="text-ui-fg-subtle">No transactions yet.</Text>
          ) : (
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>When</Table.HeaderCell>
                  <Table.HeaderCell>Type</Table.HeaderCell>
                  <Table.HeaderCell>Amount</Table.HeaderCell>
                  <Table.HeaderCell>Description</Table.HeaderCell>
                  <Table.HeaderCell>Status</Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {(view.entries ?? []).map((e) => (
                  <Table.Row key={e.id}>
                    <Table.Cell className="text-xs">
                      {fmtDate(e.created_at)}
                    </Table.Cell>
                    <Table.Cell>{e.type}</Table.Cell>
                    <Table.Cell
                      className={
                        num(e.amount) >= 0
                          ? "font-medium text-ui-fg-interactive"
                          : "font-medium text-ui-fg-error"
                      }
                    >
                      {num(e.amount) >= 0 ? "+" : "−"}
                      {fmt(Math.abs(num(e.amount)))}
                    </Table.Cell>
                    <Table.Cell className="max-w-[260px] text-xs">
                      {e.description ?? "—"}
                    </Table.Cell>
                    <Table.Cell>
                      <Badge color={e.status === "completed" ? "green" : "orange"}>
                        {e.status}
                      </Badge>
                    </Table.Cell>
                  </Table.Row>
                ))}
              </Table.Body>
            </Table>
          )}
        </>
      )}
    </Container>
  )
}

export default WalletAccountsPage
