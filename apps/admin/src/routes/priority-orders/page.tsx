import { useEffect, useState } from "react"
import { Bolt } from "@medusajs/icons"
import { getAuthHeaders } from "@mercurjs/admin"
import {
  Badge,
  Button,
  Container,
  Heading,
  Table,
  Text,
} from "@medusajs/ui"

declare const __BACKEND_URL__: string

export const config = {
  label: "Priority orders",
  icon: Bolt,
}

type POrder = {
  id: string
  display_id: number | null
  order_group_id: string | null
  status: string
  created_at: string
  follow_up_due_at: string | null
  overdue: boolean
  customer: { name: string | null; phone: string | null; email: string | null }
}

const fmtDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—"

const PriorityOrdersPage = () => {
  const [orders, setOrders] = useState<POrder[] | null>(null)
  const [msg, setMsg] = useState("")
  const [busy, setBusy] = useState("")

  const load = async () => {
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/priority-orders`, {
        headers: getAuthHeaders(),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) setOrders(j.orders ?? [])
      else setMsg(j.message ?? "Could not load orders")
    } catch {
      setMsg("Could not load orders")
    }
  }

  useEffect(() => {
    load()
  }, [])

  const done = async (id: string) => {
    setBusy(id)
    setMsg("")
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/priority-orders`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ order_id: id }),
      })
      if (res.ok) {
        setMsg("Marked handled")
        load()
      } else {
        const j = await res.json().catch(() => ({}))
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
        <Heading level="h1">Priority orders</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Orders flagged for a follow-up call. Overdue ones are highlighted —
          contact the buyer, then mark handled.
        </Text>
      </div>

      {msg && (
        <Text size="small" className="mb-3 text-ui-fg-interactive">
          {msg}
        </Text>
      )}

      {orders === null ? (
        <Text>Loading…</Text>
      ) : orders.length === 0 ? (
        <Text className="text-ui-fg-subtle">
          Nothing waiting — all priority orders handled.
        </Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Order</Table.HeaderCell>
              <Table.HeaderCell>Customer</Table.HeaderCell>
              <Table.HeaderCell>Placed</Table.HeaderCell>
              <Table.HeaderCell>Follow-up due</Table.HeaderCell>
              <Table.HeaderCell>Action</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {orders.map((o) => (
              <Table.Row key={o.id} className={o.overdue ? "bg-ui-bg-error" : ""}>
                <Table.Cell>
                  <a
                    className="text-ui-fg-interactive"
                    href={`/orders/${o.id}`}
                  >
                    #{o.display_id ?? o.id}
                  </a>
                </Table.Cell>
                <Table.Cell>
                  <div className="flex flex-col">
                    <span>{o.customer.name ?? "—"}</span>
                    <span className="text-ui-fg-muted text-xs">
                      {o.customer.phone ?? o.customer.email ?? ""}
                    </span>
                  </div>
                </Table.Cell>
                <Table.Cell className="text-xs">
                  {fmtDate(o.created_at)}
                </Table.Cell>
                <Table.Cell>
                  <div className="flex items-center gap-2">
                    <span className="text-xs">
                      {fmtDate(o.follow_up_due_at)}
                    </span>
                    {o.overdue && <Badge color="red">overdue</Badge>}
                  </div>
                </Table.Cell>
                <Table.Cell>
                  <Button
                    size="small"
                    isLoading={busy === o.id}
                    onClick={() => done(o.id)}
                  >
                    Mark handled
                  </Button>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      )}
    </Container>
  )
}

export default PriorityOrdersPage
