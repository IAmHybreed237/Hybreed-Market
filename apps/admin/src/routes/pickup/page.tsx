import { useState } from "react"
import { ShoppingBag } from "@medusajs/icons"
import { getAuthHeaders } from "@mercurjs/admin"
import {
  Badge,
  Button,
  Checkbox,
  Container,
  Heading,
  Input,
  Text,
} from "@medusajs/ui"

declare const __BACKEND_URL__: string

export const config = {
  label: "Pickup desk",
  icon: ShoppingBag,
}

type Shipment = {
  order_id: string
  order_display_id: number | null
  order_no: number | null
  items: { title: string | null; thumbnail: string | null; quantity: number }[]
  ready: boolean
  handed_over: boolean
  deliverable: boolean
}

type ScanResult = {
  customer: { id: string; name: string | null; phone_tail: string }
  shipments: Shipment[]
}

const PickupPage = () => {
  const [token, setToken] = useState("")
  const [code, setCode] = useState("")
  const [phoneTail, setPhoneTail] = useState("")
  const [result, setResult] = useState<ScanResult | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [msg, setMsg] = useState("")
  const [busy, setBusy] = useState(false)

  const credential = () =>
    token.trim()
      ? { token: token.trim() }
      : { code: code.trim(), phone_tail: phoneTail.trim() }

  const scan = async () => {
    if (!token.trim() && !(code.trim() && phoneTail.trim())) {
      setMsg("Scan/paste the QR token, or enter the code + last 4 digits")
      return
    }
    setBusy(true)
    setMsg("")
    setResult(null)
    setSelected(new Set())
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/pickup/scan`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify(credential()),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setResult(j)
        setSelected(
          new Set(
            (j.shipments ?? [])
              .filter((s: Shipment) => s.deliverable)
              .map((s: Shipment) => s.order_id)
          )
        )
      } else {
        setMsg(j.message ?? "Could not resolve credential")
      }
    } catch {
      setMsg("Could not resolve credential")
    }
    setBusy(false)
  }

  const handover = async () => {
    if (!selected.size) return
    setBusy(true)
    setMsg("")
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/pickup/handover`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          ...credential(),
          order_ids: [...selected],
        }),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setMsg(
          `Handed over ${j.delivered?.length ?? 0} order(s)` +
            (j.skipped?.length ? `, ${j.skipped.length} skipped` : "")
        )
        scan()
      } else {
        setMsg(j.message ?? "Handover failed")
      }
    } catch {
      setMsg("Handover failed")
    }
    setBusy(false)
  }

  return (
    <Container className="p-6">
      <div className="mb-4">
        <Heading level="h1">Pickup desk</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          The buyer shows the QR in their app — paste the token, or type the
          spoken code plus the last 4 digits of their phone.
        </Text>
      </div>

      <div className="mb-3 flex max-w-xl flex-col gap-2">
        <Input
          placeholder="QR token (hbpickup:… or scanned value)"
          value={token}
          onChange={(e) => setToken(e.target.value)}
        />
        <div className="flex items-center gap-2">
          <Input
            className="flex-1"
            placeholder="Spoken code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            disabled={!!token.trim()}
          />
          <Input
            className="w-[140px]"
            placeholder="Phone last 4"
            value={phoneTail}
            onChange={(e) => setPhoneTail(e.target.value)}
            disabled={!!token.trim()}
          />
          <Button isLoading={busy} onClick={scan}>
            Look up
          </Button>
        </div>
      </div>

      {msg && (
        <Text size="small" className="mb-3 text-ui-fg-interactive">
          {msg}
        </Text>
      )}

      {result && (
        <>
          <div className="mb-4 rounded-lg border border-ui-border-base p-3">
            <Text size="small">
              <span className="font-medium">
                {result.customer.name ?? "Customer"}
              </span>{" "}
              · phone …{result.customer.phone_tail}
            </Text>
          </div>

          {result.shipments.length === 0 ? (
            <Text className="text-ui-fg-subtle">
              No orders found for this customer.
            </Text>
          ) : (
            <div className="flex max-w-3xl flex-col gap-2">
              {result.shipments.map((s) => (
                <div
                  key={s.order_id}
                  className="flex items-center justify-between rounded-lg border border-ui-border-base p-3"
                >
                  <div className="flex items-center gap-3">
                    <Checkbox
                      checked={selected.has(s.order_id)}
                      disabled={!s.deliverable}
                      onCheckedChange={(v) =>
                        setSelected((prev) => {
                          const next = new Set(prev)
                          if (v) next.add(s.order_id)
                          else next.delete(s.order_id)
                          return next
                        })
                      }
                    />
                    <div>
                      <div className="text-sm font-medium">
                        Order #{s.order_display_id ?? s.order_id}
                      </div>
                      <div className="text-ui-fg-muted text-xs">
                        {s.items
                          .map((i) => `${i.title ?? "?"} ×${i.quantity}`)
                          .join(", ")}
                      </div>
                    </div>
                  </div>
                  <Badge
                    color={
                      s.handed_over ? "green" : s.ready ? "blue" : "grey"
                    }
                  >
                    {s.handed_over
                      ? "already handed over"
                      : s.ready
                        ? "ready"
                        : "not shipped"}
                  </Badge>
                </div>
              ))}

              <Button
                className="mt-2 self-start"
                disabled={!selected.size}
                isLoading={busy}
                onClick={handover}
              >
                Hand over {selected.size} order(s)
              </Button>
            </div>
          )}
        </>
      )}
    </Container>
  )
}

export default PickupPage
