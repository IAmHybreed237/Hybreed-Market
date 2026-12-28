import { useEffect, useState } from "react"
import { ShieldCheck } from "@medusajs/icons"
import { getAuthHeaders } from "@mercurjs/admin"
import {
  Badge,
  Container,
  Heading,
  Table,
  Text,
} from "@medusajs/ui"

declare const __BACKEND_URL__: string

export const config = {
  label: "Escrow",
  icon: ShieldCheck,
}

type HeldRow = {
  order_id: string
  display_id: number | null
  created_at: string | null
  email: string | null
  amount: number
  currency_code: string
  state: "waiting_on_seller" | "waiting_for_buyer" | "on_the_way"
  seller: { id: string; name: string | null } | null
}

type SellerAgg = {
  seller_id: string | null
  seller_name: string | null
  total: number
  orders: number
}

const fmt = (n: number) => `${Math.round(n).toLocaleString("en-US")} XAF`
const fmtDate = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short" })
    : "—"

const STATE_LABEL: Record<HeldRow["state"], string> = {
  waiting_on_seller: "Seller hasn't shipped",
  waiting_for_buyer: "Ready at pickup",
  on_the_way: "Out for delivery",
}

const STATE_COLOR: Record<HeldRow["state"], "orange" | "blue" | "purple"> = {
  waiting_on_seller: "orange",
  waiting_for_buyer: "blue",
  on_the_way: "purple",
}

const EscrowPage = () => {
  const [data, setData] = useState<{
    escrow_total: number
    count: number
    held: HeldRow[]
    by_seller: SellerAgg[]
  } | null>(null)
  const [msg, setMsg] = useState("")

  const load = async () => {
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/escrow`, {
        headers: getAuthHeaders(),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) setData(j)
      else setMsg(j.message ?? "Could not load escrow")
    } catch {
      setMsg("Could not load escrow")
    }
  }

  useEffect(() => {
    load()
  }, [])

  return (
    <Container className="p-6">
      <div className="mb-4 flex items-start justify-between">
        <div>
          <Heading level="h1">Escrow</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Buyer money held until orders are delivered. Releases
            automatically when the delivery is confirmed.
          </Text>
        </div>
        {data && (
          <div className="text-right">
            <div className="text-2xl font-semibold">
              {fmt(data.escrow_total)}
            </div>
            <div className="text-ui-fg-muted text-xs">
              {data.count} order(s) holding money
            </div>
          </div>
        )}
      </div>

      {msg && (
        <Text size="small" className="mb-3 text-ui-fg-error">
          {msg}
        </Text>
      )}

      {!data ? (
        <Text>Loading…</Text>
      ) : (
        <>
          {data.by_seller.length > 0 && (
            <div className="mb-6">
              <Heading level="h2" className="mb-2">
                By seller
              </Heading>
              <div className="flex flex-wrap gap-2">
                {data.by_seller.map((s) => (
                  <div
                    key={s.seller_id ?? "none"}
                    className="rounded-lg border border-ui-border-base px-3 py-2"
                  >
                    <div className="text-sm font-medium">
                      {s.seller_name ?? s.seller_id ?? "Unknown seller"}
                    </div>
                    <div className="text-ui-fg-muted text-xs">
                      {fmt(s.total)} · {s.orders} order(s)
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {data.held.length === 0 ? (
            <Text className="text-ui-fg-subtle">
              Nothing in escrow right now.
            </Text>
          ) : (
            <Table>
              <Table.Header>
                <Table.Row>
                  <Table.HeaderCell>Order</Table.HeaderCell>
                  <Table.HeaderCell>Seller</Table.HeaderCell>
                  <Table.HeaderCell>Buyer</Table.HeaderCell>
                  <Table.HeaderCell>Net held</Table.HeaderCell>
                  <Table.HeaderCell>State</Table.HeaderCell>
                  <Table.HeaderCell>Placed</Table.HeaderCell>
                </Table.Row>
              </Table.Header>
              <Table.Body>
                {data.held.map((h) => (
                  <Table.Row key={h.order_id}>
                    <Table.Cell>#{h.display_id ?? h.order_id}</Table.Cell>
                    <Table.Cell>
                      {h.seller?.name ?? h.seller?.id ?? "—"}
                    </Table.Cell>
                    <Table.Cell className="text-xs">
                      {h.email ?? "—"}
                    </Table.Cell>
                    <Table.Cell className="font-medium">
                      {fmt(h.amount)}
                    </Table.Cell>
                    <Table.Cell>
                      <Badge color={STATE_COLOR[h.state]}>
                        {STATE_LABEL[h.state]}
                      </Badge>
                    </Table.Cell>
                    <Table.Cell className="text-xs">
                      {fmtDate(h.created_at)}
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

export default EscrowPage
