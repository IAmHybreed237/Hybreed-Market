import { useEffect, useState } from "react"
import { UserGroup } from "@medusajs/icons"
import { getAuthHeaders } from "@mercurjs/admin"
import {
  Badge,
  Button,
  Heading,
  Input,
  Text,
  Textarea,
} from "@medusajs/ui"

declare const __BACKEND_URL__: string

export const config = {
  label: "Seller applications",
  icon: UserGroup,
}

type Application = {
  id: string
  customer_id: string
  business_name: string
  what_they_sell: string
  city: string
  channel: "visit" | "call"
  visit_location: string | null
  preferred_day: string | null
  preferred_slot: string | null
  has_physical_shop: boolean
  contact_phone: string | null
  status: "new" | "confirmed" | "completed" | "cancelled"
  scheduled_at: string | null
  agent_notes: string | null
  seller_id: string | null
  created_at: string
  customer: { id: string; name: string; phone: string | null } | null
}

const STATUS_COLOR: Record<Application["status"], "blue" | "green" | "grey" | "red"> = {
  new: "blue",
  confirmed: "grey",
  completed: "green",
  cancelled: "red",
}

const fmt = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString("en-GB", {
        weekday: "short",
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      })
    : "—"

const SellerApplicationsPage = () => {
  const [apps, setApps] = useState<Application[] | null>(null)
  const [filter, setFilter] = useState<string>("new")
  const [status, setStatus] = useState("")
  const [draft, setDraft] = useState<Record<string, { scheduled_at: string; agent_notes: string }>>({})
  const [busy, setBusy] = useState<string | null>(null)

  const load = async () => {
    try {
      const res = await fetch(
        `${__BACKEND_URL__}/admin/seller-applications${filter ? `?status=${filter}` : ""}`,
        { headers: getAuthHeaders() }
      )
      if (res.ok) {
        const j = await res.json()
        setApps(j.applications ?? [])
      }
    } catch {
      setStatus("Could not load applications")
    }
  }

  useEffect(() => {
    setApps(null)
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter])

  const update = async (id: string, body: Record<string, unknown>) => {
    setBusy(id)
    setStatus("")
    try {
      const res = await fetch(
        `${__BACKEND_URL__}/admin/seller-applications/${id}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getAuthHeaders() },
          body: JSON.stringify(body),
        }
      )
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setStatus(j.seller_id ? `Seller created: ${j.seller_id}` : "Saved")
        await load()
      } else {
        setStatus(j.message || "Save failed")
      }
    } catch {
      setStatus("Save failed")
    }
    setBusy(null)
  }

  const FILTERS = ["new", "confirmed", "completed", "cancelled"]

  return (
    <div className="flex flex-col gap-y-4 max-w-[860px] p-4">
      <Heading level="h1">Seller applications</Heading>
      <Text size="small" className="text-ui-fg-subtle">
        Concierge onboarding pipeline. Confirm the visit/call, then mark
        completed once the agent finishes onboarding - that creates and
        approves their shop.
      </Text>

      <div className="flex gap-x-2">
        {FILTERS.map(f => (
          <Button
            key={f}
            variant={filter === f ? "primary" : "secondary"}
            size="small"
            onClick={() => setFilter(f)}
          >
            {f}
          </Button>
        ))}
      </div>

      {status ? <Text size="small">{status}</Text> : null}

      {apps === null ? (
        <Text size="small">Loading…</Text>
      ) : apps.length === 0 ? (
        <Text size="small">No {filter} applications.</Text>
      ) : (
        apps.map(a => {
          const d = draft[a.id] ?? {
            scheduled_at: a.scheduled_at?.slice(0, 16) ?? "",
            agent_notes: a.agent_notes ?? "",
          }
          return (
            <div
              key={a.id}
              className="flex flex-col gap-y-3 rounded-lg border border-ui-border-base p-4"
            >
              <div className="flex items-center justify-between gap-x-3">
                <div>
                  <Text size="large" weight="plus">
                    {a.business_name}
                  </Text>
                  <Text size="small" className="text-ui-fg-subtle">
                    {a.what_they_sell} · {a.city}
                  </Text>
                </div>
                <div className="flex items-center gap-x-2">
                  <Badge color={a.channel === "visit" ? "blue" : "grey"}>
                    {a.channel === "visit" ? "Agent visit" : "Phone call"}
                  </Badge>
                  <Badge color={STATUS_COLOR[a.status]}>{a.status}</Badge>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-x-6 gap-y-1">
                <Text size="small">
                  <span className="text-ui-fg-subtle">Applicant: </span>
                  {a.customer?.name ?? "—"} {a.contact_phone ? `· ${a.contact_phone}` : ""}
                </Text>
                <Text size="small">
                  <span className="text-ui-fg-subtle">Physical shop: </span>
                  {a.has_physical_shop ? "Yes" : "No"}
                </Text>
                <Text size="small">
                  <span className="text-ui-fg-subtle">Preferred: </span>
                  {fmt(a.preferred_day)} · {a.preferred_slot ?? "any time"}
                </Text>
                <Text size="small">
                  <span className="text-ui-fg-subtle">Scheduled: </span>
                  {fmt(a.scheduled_at)}
                </Text>
                {a.visit_location ? (
                  <Text size="small" className="col-span-2">
                    <span className="text-ui-fg-subtle">Meet at: </span>
                    {a.visit_location}
                  </Text>
                ) : null}
                {a.seller_id ? (
                  <Text size="small" className="col-span-2">
                    <span className="text-ui-fg-subtle">Seller: </span>
                    {a.seller_id}
                  </Text>
                ) : null}
              </div>

              {a.status === "new" || a.status === "confirmed" ? (
                <div className="flex flex-col gap-y-2 border-t border-ui-border-base pt-3">
                  <div className="grid grid-cols-2 gap-x-3">
                    <div className="flex flex-col gap-y-1">
                      <Text size="small" weight="plus">
                        Scheduled date/time
                      </Text>
                      <Input
                        type="datetime-local"
                        value={d.scheduled_at}
                        onChange={e =>
                          setDraft(prev => ({
                            ...prev,
                            [a.id]: { ...d, scheduled_at: e.target.value },
                          }))
                        }
                      />
                    </div>
                    <div className="flex flex-col gap-y-1">
                      <Text size="small" weight="plus">
                        Agent notes
                      </Text>
                      <Textarea
                        rows={1}
                        value={d.agent_notes}
                        onChange={e =>
                          setDraft(prev => ({
                            ...prev,
                            [a.id]: { ...d, agent_notes: e.target.value },
                          }))
                        }
                      />
                    </div>
                  </div>
                  <div className="flex gap-x-2">
                    <Button
                      size="small"
                      variant="secondary"
                      disabled={busy === a.id}
                      onClick={() =>
                        update(a.id, {
                          status: "confirmed",
                          scheduled_at: d.scheduled_at,
                          agent_notes: d.agent_notes,
                        })
                      }
                    >
                      Confirm slot
                    </Button>
                    <Button
                      size="small"
                      disabled={busy === a.id}
                      onClick={() =>
                        update(a.id, {
                          status: "completed",
                          agent_notes: d.agent_notes,
                        })
                      }
                    >
                      Onboarding done - open shop
                    </Button>
                    <Button
                      size="small"
                      variant="danger"
                      disabled={busy === a.id}
                      onClick={() =>
                        update(a.id, {
                          status: "cancelled",
                          agent_notes: d.agent_notes,
                        })
                      }
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : null}
            </div>
          )
        })
      )}
    </div>
  )
}

export default SellerApplicationsPage
