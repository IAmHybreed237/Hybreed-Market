import { useEffect, useState } from "react"
import { Adjustments } from "@medusajs/icons"
import { getAuthHeaders } from "@mercurjs/admin"
import {
  Button,
  Container,
  Heading,
  Input,
  Text,
} from "@medusajs/ui"

declare const __BACKEND_URL__: string

export const config = {
  label: "Platform settings",
  icon: Adjustments,
}

type Config = {
  points: {
    earn_per_100: number
    wallet_multiplier: number
    redeem_rate: number
    redeem_min: number
    first_topup_bonus: number
  }
  loyalty: {
    streak_days: number[]
    task_xp: Record<string, number>
  }
  price_guard: {
    min_discount: number
    free_ratio: number
    max_ratio: number
    max_sale_days: number
    max_sales_per_quarter: number
    manual_ttl_days: number
    auto_ttl_days: number
    drop_alert_ratio: number
    real_price_min_days: number
  }
}

const Field = ({
  label,
  hint,
  value,
  onChange,
  type = "number",
}: {
  label: string
  hint?: string
  value: string
  onChange: (v: string) => void
  type?: string
}) => (
  <div className="flex flex-col gap-1">
    <Text size="xsmall" className="font-medium">
      {label}
    </Text>
    <Input type={type} value={value} onChange={(e) => onChange(e.target.value)} />
    {hint && (
      <Text size="xsmall" className="text-ui-fg-muted">
        {hint}
      </Text>
    )}
  </div>
)

const Section = ({
  title,
  desc,
  children,
  onSave,
  busy,
}: {
  title: string
  desc: string
  children: React.ReactNode
  onSave: () => void
  busy: boolean
}) => (
  <div className="mb-6 rounded-lg border border-ui-border-base p-4">
    <Heading level="h3" className="mb-1">
      {title}
    </Heading>
    <Text size="small" className="text-ui-fg-subtle mb-3">
      {desc}
    </Text>
    <div className="mb-3 grid max-w-2xl grid-cols-2 gap-3">{children}</div>
    <Button size="small" isLoading={busy} onClick={onSave}>
      Save {title.toLowerCase()}
    </Button>
  </div>
)

const TASK_LABELS: Record<string, string> = {
  "1": "Task 1 — complete profile",
  "2": "Task 2 — first order",
  "3": "Task 3 — leave a review",
  "4": "Task 4 — follow a shop",
  "5": "Task 5 — share a product",
  "6": "Task 6 — add to wishlist",
  "7": "Task 7 — daily check-in",
  "8": "Task 8 — refer a friend",
  "9": "Task 9 — answer a question",
  "10": "Task 10 — buy via Pay Small Small",
}

const PlatformSettingsPage = () => {
  const [cfg, setCfg] = useState<Config | null>(null)
  const [points, setPoints] = useState<Record<string, string>>({})
  const [loyalty, setLoyalty] = useState<Record<string, string>>({})
  const [guard, setGuard] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState("")
  const [busy, setBusy] = useState("")

  const load = async () => {
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/platform-settings`, {
        headers: getAuthHeaders(),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok && j.config) {
        const c = j.config as Config
        setCfg(c)
        setPoints(
          Object.fromEntries(
            Object.entries(c.points).map(([k, v]) => [k, String(v)])
          )
        )
        setGuard(
          Object.fromEntries(
            Object.entries(c.price_guard).map(([k, v]) => [k, String(v)])
          )
        )
        setLoyalty({
          streak_days: c.loyalty.streak_days.join(", "),
          ...Object.fromEntries(
            Object.entries(c.loyalty.task_xp).map(([k, v]) => [
              `task_${k}`,
              String(v),
            ])
          ),
        })
      } else {
        setMsg(j.message ?? "Could not load settings")
      }
    } catch {
      setMsg("Could not load settings")
    }
  }

  useEffect(() => {
    load()
  }, [])

  const save = async (
    section: string,
    values: Record<string, unknown>
  ) => {
    setBusy(section)
    setMsg("")
    try {
      const res = await fetch(`${__BACKEND_URL__}/admin/platform-settings`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({ section, values }),
      })
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setMsg("Saved — new values apply immediately")
      } else {
        setMsg(j.message ?? "Save failed")
      }
    } catch {
      setMsg("Save failed")
    }
    setBusy("")
  }

  const numeric = (o: Record<string, string>, keys: string[]) =>
    Object.fromEntries(keys.map((k) => [k, Number(o[k]) || 0]))

  if (!cfg) {
    return (
      <Container className="p-6">
        <Heading level="h1">Platform settings</Heading>
        <Text>{msg || "Loading…"}</Text>
      </Container>
    )
  }

  return (
    <Container className="p-6">
      <div className="mb-4">
        <Heading level="h1">Platform settings</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          The knobs behind points, loyalty and honest-pricing rules. Changes
          take effect on the next purchase / price edit — no app update
          needed.
        </Text>
      </div>

      {msg && (
        <Text size="small" className="mb-3 text-ui-fg-interactive">
          {msg}
        </Text>
      )}

      <Section
        title="HB points"
        desc="How points are earned and spent."
        busy={busy === "points"}
        onSave={() =>
          save("points", numeric(points, Object.keys(cfg.points)))
        }
      >
        <Field
          label="Points per 100 XAF spent"
          hint="1 = one point per 100 XAF"
          value={points.earn_per_100 ?? ""}
          onChange={(v) => setPoints((p) => ({ ...p, earn_per_100: v }))}
        />
        <Field
          label="Wallet-pay multiplier"
          hint="2 = double points when paying with wallet"
          value={points.wallet_multiplier ?? ""}
          onChange={(v) => setPoints((p) => ({ ...p, wallet_multiplier: v }))}
        />
        <Field
          label="XAF per point on redemption"
          hint="1 = each point is worth 1 XAF"
          value={points.redeem_rate ?? ""}
          onChange={(v) => setPoints((p) => ({ ...p, redeem_rate: v }))}
        />
        <Field
          label="Minimum redemption (pts)"
          value={points.redeem_min ?? ""}
          onChange={(v) => setPoints((p) => ({ ...p, redeem_min: v }))}
        />
        <Field
          label="First top-up bonus (pts)"
          hint="one-time welcome bonus"
          value={points.first_topup_bonus ?? ""}
          onChange={(v) =>
            setPoints((p) => ({ ...p, first_topup_bonus: v }))
          }
        />
      </Section>

      <Section
        title="Loyalty"
        desc="Daily check-in streak rewards and task XP."
        busy={busy === "loyalty"}
        onSave={() =>
          save("loyalty", {
            streak_days: (loyalty.streak_days ?? "")
              .split(",")
              .map((s) => Number(s.trim()))
              .filter((n) => n > 0),
            task_xp: Object.fromEntries(
              Object.entries(loyalty)
                .filter(([k]) => k.startsWith("task_"))
                .map(([k, v]) => [k.slice(5), Number(v) || 0])
            ),
          })
        }
      >
        <div className="col-span-2">
          <Field
            label="Streak rewards (comma-separated XP per day)"
            hint="7 values = one week; loops back to day 1"
            type="text"
            value={loyalty.streak_days ?? ""}
            onChange={(v) => setLoyalty((l) => ({ ...l, streak_days: v }))}
          />
        </div>
        {Object.keys(TASK_LABELS).map((id) => (
          <Field
            key={id}
            label={TASK_LABELS[id]}
            value={loyalty[`task_${id}`] ?? ""}
            onChange={(v) =>
              setLoyalty((l) => ({ ...l, [`task_${id}`]: v }))
            }
          />
        ))}
      </Section>

      <Section
        title="Price guard"
        desc="The honest-discount rules sellers hit when editing prices."
        busy={busy === "price_guard"}
        onSave={() =>
          save("price_guard", numeric(guard, Object.keys(cfg.price_guard)))
        }
      >
        <Field
          label="Min discount ratio"
          hint="1.05 = old price must be ≥5% above price"
          value={guard.min_discount ?? ""}
          onChange={(v) => setGuard((g) => ({ ...g, min_discount: v }))}
        />
        <Field
          label="Free ratio (no questions asked)"
          hint="2 = up to 2× the price saves freely"
          value={guard.free_ratio ?? ""}
          onChange={(v) => setGuard((g) => ({ ...g, free_ratio: v }))}
        />
        <Field
          label="Hard cap ratio"
          hint="5 = above 5× the old price is rejected"
          value={guard.max_ratio ?? ""}
          onChange={(v) => setGuard((g) => ({ ...g, max_ratio: v }))}
        />
        <Field
          label="Max sale days"
          hint="longest limited-time sale window"
          value={guard.max_sale_days ?? ""}
          onChange={(v) => setGuard((g) => ({ ...g, max_sale_days: v }))}
        />
        <Field
          label="Big sales per quarter"
          hint="per product, within 90 days"
          value={guard.max_sales_per_quarter ?? ""}
          onChange={(v) =>
            setGuard((g) => ({ ...g, max_sales_per_quarter: v }))
          }
        />
        <Field
          label="Typed old-price expiry (days)"
          value={guard.manual_ttl_days ?? ""}
          onChange={(v) => setGuard((g) => ({ ...g, manual_ttl_days: v }))}
        />
        <Field
          label="Auto anchor expiry (days)"
          hint="strikethrough after a real drop"
          value={guard.auto_ttl_days ?? ""}
          onChange={(v) => setGuard((g) => ({ ...g, auto_ttl_days: v }))}
        />
        <Field
          label="Drop alert ratio"
          hint="1.05 = a 5% drop alerts wishlisters"
          value={guard.drop_alert_ratio ?? ""}
          onChange={(v) => setGuard((g) => ({ ...g, drop_alert_ratio: v }))}
        />
        <Field
          label="Days a price must hold to count as real"
          value={guard.real_price_min_days ?? ""}
          onChange={(v) =>
            setGuard((g) => ({ ...g, real_price_min_days: v }))
          }
        />
      </Section>
    </Container>
  )
}

export default PlatformSettingsPage
