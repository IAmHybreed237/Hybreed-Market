import { useEffect, useState } from "react"
import { FlagMini } from "@medusajs/icons"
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
  label: "Product reports",
  icon: FlagMini,
}

type Report = {
  id: string
  product_id: string
  reason: string | null
  details: string | null
  status: string
  created_at: string
  reporter_id: string | null
  product: { id: string; title: string; handle: string; thumbnail: string | null } | null
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  })

const ProductReportsPage = () => {
  const [status, setStatus] = useState<"open" | "resolved">("open")
  const [reports, setReports] = useState<Report[] | null>(null)
  const [count, setCount] = useState(0)
  const [msg, setMsg] = useState("")
  const [busy, setBusy] = useState("")

  const load = async () => {
    try {
      const res = await fetch(
        `${__BACKEND_URL__}/admin/product-reports?status=${status}`,
        { headers: getAuthHeaders() }
      )
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setReports(j.reports ?? [])
        setCount(j.count ?? 0)
      } else {
        setMsg(j.message ?? "Could not load reports")
      }
    } catch {
      setMsg("Could not load reports")
    }
  }

  useEffect(() => {
    setReports(null)
    load()
  }, [status])

  const resolve = async (id: string) => {
    setBusy(id)
    setMsg("")
    try {
      const res = await fetch(
        `${__BACKEND_URL__}/admin/product-reports/${id}/resolve`,
        { method: "POST", headers: getAuthHeaders() }
      )
      if (res.ok) {
        setMsg("Report resolved")
        load()
      } else {
        const j = await res.json().catch(() => ({}))
        setMsg(j.message ?? "Resolve failed")
      }
    } catch {
      setMsg("Resolve failed")
    }
    setBusy("")
  }

  return (
    <Container className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <Heading level="h1">Product reports</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Listings buyers flagged. Open the product, review it, then
            resolve — or take the product down if it breaks the rules.
          </Text>
        </div>
        <Badge color="orange">{count} {status}</Badge>
      </div>

      <div className="mb-4 flex gap-2">
        <Button
          size="small"
          variant={status === "open" ? "primary" : "secondary"}
          onClick={() => setStatus("open")}
        >
          Open
        </Button>
        <Button
          size="small"
          variant={status === "resolved" ? "primary" : "secondary"}
          onClick={() => setStatus("resolved")}
        >
          Resolved
        </Button>
      </div>

      {msg && (
        <Text size="small" className="mb-3 text-ui-fg-interactive">
          {msg}
        </Text>
      )}

      {reports === null ? (
        <Text>Loading…</Text>
      ) : reports.length === 0 ? (
        <Text className="text-ui-fg-subtle">No {status} reports.</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Product</Table.HeaderCell>
              <Table.HeaderCell>Reason</Table.HeaderCell>
              <Table.HeaderCell>Details</Table.HeaderCell>
              <Table.HeaderCell>Reported</Table.HeaderCell>
              <Table.HeaderCell>Action</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {reports.map((r) => (
              <Table.Row key={r.id}>
                <Table.Cell>
                  <div className="flex items-center gap-2">
                    {r.product?.thumbnail && (
                      <img
                        src={r.product.thumbnail}
                        className="h-8 w-8 rounded object-cover"
                        alt=""
                      />
                    )}
                    <div className="flex flex-col">
                      <span className="font-medium">
                        {r.product?.title ?? r.product_id}
                      </span>
                      {r.product?.handle && (
                        <a
                          className="text-ui-fg-interactive text-xs"
                          href={`/products/${r.product.id}`}
                        >
                          open product
                        </a>
                      )}
                    </div>
                  </div>
                </Table.Cell>
                <Table.Cell>{r.reason ?? "—"}</Table.Cell>
                <Table.Cell className="max-w-[260px] text-xs">
                  {r.details ?? "—"}
                </Table.Cell>
                <Table.Cell className="text-xs">
                  {fmtDate(r.created_at)}
                </Table.Cell>
                <Table.Cell>
                  {status === "open" ? (
                    <Button
                      size="small"
                      isLoading={busy === r.id}
                      onClick={() => resolve(r.id)}
                    >
                      Resolve
                    </Button>
                  ) : (
                    <Badge color="green">resolved</Badge>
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

export default ProductReportsPage
