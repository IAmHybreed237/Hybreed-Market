import { useEffect, useState } from "react"
import { Cash } from "@medusajs/icons"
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
  label: "Wallet top-ups",
  icon: Cash,
}

type Topup = {
  id: string
  amount: { numeric?: number } | number
  currency_code: string
  sender_phone: string
  momo_reference: string | null
  receipt_note: string | null
  status: "pending" | "approved" | "rejected" | "cancelled"
  created_at: string
  review_note: string | null
  customer: { id: string; name: string | null; phone: string | null; email: string | null } | null
}

const num = (v: Topup["amount"]) =>
  typeof v === "number" ? v : (v?.numeric ?? 0)

const fmt = (n: number) => `${Math.round(n).toLocaleString("en-US")} XAF`
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  })

const TABS = ["pending", "approved", "rejected", "cancelled"] as const

const STATUS_COLOR: Record<Topup["status"], "orange" | "green" | "red" | "grey"> = {
  pending: "orange",
  approved: "green",
  rejected: "red",
  cancelled: "grey",
}

const WalletTopupsPage = () => {
  const [status, setStatus] = useState<(typeof TABS)[number]>("pending")
  const [rows, setRows] = useState<Topup[] | null>(null)
  const [count, setCount] = useState(0)
  const [msg, setMsg] = useState("")
  const [busy, setBusy] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})

  const load = async () => {
    try {
      const res = await fetch(
        `${__BACKEND_URL__}/admin/wallet/topups?status=${status}`,
        { headers: getAuthHeaders() }
      )
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setRows(j.topups ?? [])
        setCount(j.count ?? 0)
      } else {
        setMsg(j.message ?? "Could not load top-ups")
      }
    } catch {
      setMsg("Could not load top-ups")
    }
  }

  useEffect(() => {
    setRows(null)
    load()
  }, [status])

  const act = async (id: string, action: "approve" | "reject") => {
    setBusy(id)
    setMsg("")
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/wallet/topups/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          action,
          review_note: notes[id]?.trim() || undefined,
        }),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setMsg(
          action === "approve"
            ? `Approved — ${fmt(num(j.topup?.amount ?? 0))} credited`
            : "Rejected"
        )
        load()
      } else {
        setMsg(j.message ?? "Action failed")
      }
    } catch {
      setMsg("Action failed")
    }
    setBusy(null)
  }

  return (
    <Container className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <Heading level="h1">Wallet top-ups</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Verify each request against your MoMo transaction history, then
            approve to credit the customer or reject with a note.
          </Text>
        </div>
        <Badge color="orange">{count} {status}</Badge>
      </div>

      <div className="mb-4 flex gap-2">
        {TABS.map((t) => (
          <Button
            key={t}
            size="small"
            variant={status === t ? "primary" : "secondary"}
            onClick={() => setStatus(t)}
          >
            {t[0].toUpperCase() + t.slice(1)}
          </Button>
        ))}
      </div>

      {msg && (
        <Text size="small" className="mb-3 text-ui-fg-interactive">
          {msg}
        </Text>
      )}

      {rows === null ? (
        <Text>Loading…</Text>
      ) : rows.length === 0 ? (
        <Text className="text-ui-fg-subtle">No {status} top-up requests.</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Customer</Table.HeaderCell>
              <Table.HeaderCell>Amount</Table.HeaderCell>
              <Table.HeaderCell>Sender MoMo</Table.HeaderCell>
              <Table.HeaderCell>MoMo ref</Table.HeaderCell>
              <Table.HeaderCell>Proof</Table.HeaderCell>
              <Table.HeaderCell>Submitted</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell>Action</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {rows.map((t) => (
              <Table.Row key={t.id}>
                <Table.Cell>
                  <div className="flex flex-col">
                    <span>{t.customer?.name ?? "—"}</span>
                    <span className="text-ui-fg-muted text-xs">
                      {t.customer?.phone ?? t.customer?.email ?? ""}
                    </span>
                  </div>
                </Table.Cell>
                <Table.Cell className="font-medium">
                  {fmt(num(t.amount))}
                </Table.Cell>
                <Table.Cell>{t.sender_phone}</Table.Cell>
                <Table.Cell>{t.momo_reference ?? "—"}</Table.Cell>
                <Table.Cell className="max-w-[220px]">
                  <span className="text-xs">{t.receipt_note ?? "—"}</span>
                </Table.Cell>
                <Table.Cell className="text-xs">
                  {fmtDate(t.created_at)}
                </Table.Cell>
                <Table.Cell>
                  <Badge color={STATUS_COLOR[t.status]}>{t.status}</Badge>
                </Table.Cell>
                <Table.Cell>
                  {t.status === "pending" ? (
                    <div className="flex w-[220px] flex-col gap-2">
                      <Input
                        size="small"
                        placeholder="Review note (optional)"
                        value={notes[t.id] ?? ""}
                        onChange={(e) =>
                          setNotes((n) => ({ ...n, [t.id]: e.target.value }))
                        }
                      />
                      <div className="flex gap-2">
                        <Button
                          size="small"
                          isLoading={busy === t.id}
                          onClick={() => act(t.id, "approve")}
                        >
                          Approve
                        </Button>
                        <Button
                          size="small"
                          variant="danger"
                          isLoading={busy === t.id}
                          onClick={() => act(t.id, "reject")}
                        >
                          Reject
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <span className="text-ui-fg-muted text-xs">
                      {t.review_note ?? "—"}
                    </span>
                  )}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      )}
    </Container>
  )
}

export default WalletTopupsPage
