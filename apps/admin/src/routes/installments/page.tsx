import { Fragment, useEffect, useState } from "react"
import { Calendar } from "@medusajs/icons"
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
  label: "Installments",
  icon: Calendar,
}

type Plan = {
  id: string
  status: "active" | "completed" | "cancelled" | "expired"
  total_amount: number
  amount_paid: number
  parts_count: number
  interval_days: number
  next_due_at: string | null
  started_at: string
  overdue: boolean
  customer: {
    id: string
    name: string | null
    phone: string | null
    email: string | null
  } | null
  items: { title?: string; quantity?: number }[] | null
}

type Payment = {
  id: string
  part_number: number
  amount: number
  due_at: string
  status: "pending" | "paid" | "failed" | "void"
  method: string | null
  paid_at: string | null
  attempts: number
}

const fmt = (n: number) => `${Math.round(n).toLocaleString("en-US")} XAF`
const fmtDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short" })
    : "—"

const STATUS_COLOR: Record<Plan["status"], "blue" | "green" | "grey" | "red"> = {
  active: "blue",
  completed: "green",
  cancelled: "red",
  expired: "grey",
}

const FILTERS = ["all", "active", "completed", "cancelled", "expired"] as const

const InstallmentsPage = () => {
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("active")
  const [overdueOnly, setOverdueOnly] = useState(false)
  const [plans, setPlans] = useState<Plan[] | null>(null)
  const [msg, setMsg] = useState("")
  const [busy, setBusy] = useState("")
  const [open, setOpen] = useState<string | null>(null)
  const [payments, setPayments] = useState<Record<string, Payment[]>>({})
  const [reasons, setReasons] = useState<Record<string, string>>({})

  const load = async () => {
    try {
      const q = new URLSearchParams()
      if (filter !== "all") q.set("status", filter)
      if (overdueOnly) q.set("overdue", "1")
      const res = await fetch(
        `${__BACKEND_URL__}/admin/installments?${q.toString()}`,
        { headers: getAuthHeaders() }
      )
      const j = await res.json().catch(() => ({}))
      if (res.ok) setPlans(j.plans ?? [])
      else setMsg(j.message ?? "Could not load plans")
    } catch {
      setMsg("Could not load plans")
    }
  }

  useEffect(() => {
    setPlans(null)
    load()
  }, [filter, overdueOnly])

  const expand = async (id: string) => {
    if (open === id) {
      setOpen(null)
      return
    }
    setOpen(id)
    if (payments[id]) return
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/installments/${id}`, {
        headers: getAuthHeaders(),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setPayments((p) => ({ ...p, [id]: j.payments ?? [] }))
      }
    } catch {
      // schedule stays hidden
    }
  }

  const act = async (
    id: string,
    action: "pause" | "cancel" | "mark_paid",
    extra?: Record<string, unknown>
  ) => {
    setBusy(`${id}:${action}`)
    setMsg("")
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/installments/${id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ action, ...extra }),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setMsg(
          action === "pause"
            ? "Plan paused"
            : action === "cancel"
              ? `Cancelled — ${fmt(j.split?.refund_amount ?? 0)} refunded to the buyer's wallet`
              : "Installment marked paid"
        )
        setPayments((p) => {
          const { [id]: _drop, ...rest } = p
          return rest
        })
        load()
      } else {
        setMsg(j.message ?? "Action failed")
      }
    } catch {
      setMsg("Action failed")
    }
    setBusy("")
  }

  return (
    <Container className="p-6">
      <div className="mb-4">
        <Heading level="h1">Pay Small Small</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Layaway plans. Buyers pay in parts; the order only ships once the
          plan is fully paid. Overdue plans are flagged red.
        </Text>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <Button
            key={f}
            size="small"
            variant={filter === f ? "primary" : "secondary"}
            onClick={() => setFilter(f)}
          >
            {f[0].toUpperCase() + f.slice(1)}
          </Button>
        ))}
        <Button
          size="small"
          variant={overdueOnly ? "primary" : "secondary"}
          onClick={() => setOverdueOnly((v) => !v)}
        >
          Overdue only
        </Button>
      </div>

      {msg && (
        <Text size="small" className="mb-3 text-ui-fg-interactive">
          {msg}
        </Text>
      )}

      {plans === null ? (
        <Text>Loading…</Text>
      ) : plans.length === 0 ? (
        <Text className="text-ui-fg-subtle">No plans here.</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Customer</Table.HeaderCell>
              <Table.HeaderCell>Items</Table.HeaderCell>
              <Table.HeaderCell>Paid / Total</Table.HeaderCell>
              <Table.HeaderCell>Next due</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {plans.map((p) => (
              <Fragment key={p.id}>
                <Table.Row
                  className="cursor-pointer"
                  onClick={() => expand(p.id)}
                >
                  <Table.Cell>
                    <div className="flex flex-col">
                      <span>{p.customer?.name ?? "—"}</span>
                      <span className="text-ui-fg-muted text-xs">
                        {p.customer?.phone ?? p.customer?.email ?? ""}
                      </span>
                    </div>
                  </Table.Cell>
                  <Table.Cell className="max-w-[200px] text-xs">
                    {(p.items ?? [])
                      .map((i) => `${i.title ?? "?"} ×${i.quantity ?? 1}`)
                      .join(", ") || "—"}
                  </Table.Cell>
                  <Table.Cell>
                    {fmt(p.amount_paid)}{" "}
                    <span className="text-ui-fg-muted">
                      / {fmt(p.total_amount)}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="text-xs">
                    {fmtDate(p.next_due_at)}
                  </Table.Cell>
                  <Table.Cell>
                    <div className="flex items-center gap-1">
                      <Badge color={STATUS_COLOR[p.status]}>{p.status}</Badge>
                      {p.overdue && <Badge color="red">overdue</Badge>}
                    </div>
                  </Table.Cell>
                  <Table.Cell className="text-xs">
                    {open === p.id ? "▲" : "▼"}
                  </Table.Cell>
                </Table.Row>
                {open === p.id && (
                  <Table.Row>
                    <td className="p-4" colSpan={6}>
                      <div className="mb-3">
                        <Text size="small" className="mb-2 font-medium">
                          Schedule
                        </Text>
                        {!payments[p.id] ? (
                          <Text size="small">Loading…</Text>
                        ) : (
                          <div className="flex flex-wrap gap-2">
                            {payments[p.id].map((pay) => (
                              <div
                                key={pay.id}
                                className="rounded-lg border border-ui-border-base px-3 py-2"
                              >
                                <div className="text-sm font-medium">
                                  #{pay.part_number} · {fmt(pay.amount)}
                                </div>
                                <div className="text-ui-fg-muted text-xs">
                                  due {fmtDate(pay.due_at)} · {pay.status}
                                  {pay.method ? ` (${pay.method})` : ""}
                                </div>
                                {p.status === "active" &&
                                  pay.status !== "paid" &&
                                  pay.status !== "void" && (
                                    <Button
                                      size="small"
                                      variant="secondary"
                                      className="mt-2"
                                      isLoading={
                                        busy === `${p.id}:mark_paid`
                                      }
                                      onClick={() =>
                                        act(p.id, "mark_paid", {
                                          part_number: pay.part_number,
                                        })
                                      }
                                    >
                                      Mark paid (manual)
                                    </Button>
                                  )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      {p.status === "active" && (
                        <div className="flex flex-wrap items-center gap-2">
                          <Button
                            size="small"
                            variant="secondary"
                            isLoading={busy === `${p.id}:pause`}
                            onClick={() => act(p.id, "pause", { days: 14 })}
                          >
                            Pause 14 days
                          </Button>
                          <Input
                            size="small"
                            className="w-[200px]"
                            placeholder="Cancel reason"
                            value={reasons[p.id] ?? ""}
                            onChange={(e) =>
                              setReasons((r) => ({
                                ...r,
                                [p.id]: e.target.value,
                              }))
                            }
                          />
                          <Button
                            size="small"
                            variant="danger"
                            isLoading={busy === `${p.id}:cancel`}
                            onClick={() =>
                              act(p.id, "cancel", {
                                reason:
                                  reasons[p.id]?.trim() || "admin_cancelled",
                              })
                            }
                          >
                            Cancel plan
                          </Button>
                        </div>
                      )}
                    </td>
                  </Table.Row>
                )}
              </Fragment>
            ))}
          </Table.Body>
        </Table>
      )}
    </Container>
  )
}

export default InstallmentsPage
