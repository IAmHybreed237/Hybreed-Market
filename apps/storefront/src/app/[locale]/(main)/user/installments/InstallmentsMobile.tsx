"use client"

import { useEffect, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import {
  cancelInstallmentPlan,
  confirmInstallmentMomo,
  createInstallmentMomoCharge,
  InstallmentPlan,
  InstallmentPayment,
  listInstallmentPlans,
  pauseInstallmentPlan,
  payInstallmentWithWallet,
} from "@/lib/data/installments"
import { getWalletStatement } from "@/lib/data/wallet"
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock"

/* ---------- tokens ---------- */
const BRAND = "#2563EB"
const BRAND_TINT = "#DBEAFE"
const INSET = "#F0F0F3"
const TEXT = "#1F1F23"
const MUTED = "#6B6B76"
const MUTED2 = "#8A8A96"
const LINE = "#E4E4EA"
const GREEN = "#16A34A"
const AMBER = "#F59E0B"
const DANGER = "#DC2626"
const HERO_FROM = "#2563EB"
const HERO_TO = "#1D4ED8"

// Enforced backend caps (packages/api/src/lib/layaway-fees.ts)
const MAX_OUTSTANDING_XAF = 150_000

const thin = (n: number) =>
  `${Math.round(n).toLocaleString("en-US").replace(/,/g, " ")}`

const num = (v: unknown): number => {
  if (v == null) return 0
  if (typeof v === "number") return v
  const n = (v as { numeric?: unknown }).numeric
  return n == null ? Number(v) : Number(n)
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  })

const fmtShort = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
  })

const planItems = (p: InstallmentPlan) =>
  Array.isArray(p.items) ? (p.items as any[]) : []

const isOverdue = (p: InstallmentPayment) =>
  (p.status === "pending" || p.status === "failed") &&
  new Date(p.due_at).getTime() < Date.now()

/* ---------- icons ---------- */
const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
}

const Chevron = ({ size = 20, color = MUTED2 }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...stroke} stroke={color} aria-hidden>
    <polyline points="9 18 15 12 9 6" />
  </svg>
)

const BackIcon = ({ color = TEXT }: { color?: string }) => (
  <svg width={28} height={28} viewBox="0 0 24 24" {...stroke} stroke={color} aria-hidden>
    <polyline points="15 18 9 12 15 6" />
  </svg>
)

const CheckBadge = ({ color = GREEN, size = 22 }: { color?: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="11" fill={color} />
    <polyline
      points="7 12.5 10.5 16 17 9"
      fill="none"
      stroke="#fff"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

const ClockBadge = ({ color = AMBER, size = 22 }: { color?: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="11" fill={color} />
    <circle cx="12" cy="12" r="8.2" fill="none" stroke="#fff" strokeWidth="1.6" opacity="0.55" />
    <polyline
      points="12 7.5 12 12 15.5 14"
      fill="none"
      stroke="#fff"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
)

const AlertBadge = ({ color = DANGER, size = 22 }: { color?: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="11" fill={color} />
    <line x1="12" y1="7.5" x2="12" y2="13" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
    <circle cx="12" cy="16.8" r="1.3" fill="#fff" />
  </svg>
)

const InfoBadge = ({ color = BRAND, size = 22 }: { color?: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="11" fill={color} />
    <rect x="11" y="10.5" width="2" height="6.5" rx="1" fill="#fff" />
    <circle cx="12" cy="7.6" r="1.3" fill="#fff" />
  </svg>
)

const OutlineIcon = ({ d, size = 26 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" {...stroke} stroke={MUTED2} aria-hidden>
    <path d={d} />
  </svg>
)

const iconPaths = {
  faq: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.5 9.5a2.5 2.5 0 0 1 4.6 1.3c0 1.7-2.1 2.2-2.1 3.7M12 17.5h.01",
  support:
    "M4 13a8 8 0 0 1 16 0v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2zM4 13l2-3h12l2 3M12 8V5M9 5h6",
  docs: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4",
}

/* History empty-state artwork: soft clover + info badge (SVG placeholder) */
const HistoryEmptyArt = () => (
  <svg width={52} height={52} viewBox="0 0 52 52" aria-hidden>
    <circle cx="18" cy="18" r="9" fill="#93A9C4" opacity="0.6" />
    <circle cx="34" cy="18" r="9" fill="#93A9C4" opacity="0.6" />
    <circle cx="18" cy="34" r="9" fill="#93A9C4" opacity="0.6" />
    <circle cx="34" cy="34" r="9" fill="#93A9C4" opacity="0.6" />
    <path d="M26 21.5l1.7 3.8 3.8 1.7-3.8 1.7-1.7 3.8-1.7-3.8-3.8-1.7 3.8-1.7z" fill="#fff" />
    <circle cx="14" cy="14" r="8" fill={BRAND} />
    <rect x="13" y="10" width="2" height="5" rx="1" fill="#fff" />
    <circle cx="14" cy="17.6" r="1.1" fill="#fff" />
  </svg>
)

/* ---------- bottom sheet ---------- */
const Sheet = ({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title?: string
  children: React.ReactNode
}) => {
  useBodyScrollLock(open)
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end md:hidden" role="dialog" aria-modal="true">
      <button
        aria-label="Close"
        className="absolute inset-0 bg-black/40"
        onClick={onClose}
      />
      <div
        className="relative w-full bg-white rounded-t-[28px] max-h-[82vh] overflow-y-auto"
        style={{ paddingBottom: "calc(16px + env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="w-10 h-1 rounded-full bg-[#D9D9E0] mx-auto mt-2.5 mb-1" />
        {title && (
          <p className="text-[18px] font-semibold text-center px-4 pb-3" style={{ color: TEXT }}>
            {title}
          </p>
        )}
        {children}
      </div>
    </div>
  )
}

/* ---------- plan detail sheet ---------- */
const PlanSheet = ({
  plan,
  onClose,
  onChanged,
  walletBalance,
}: {
  plan: InstallmentPlan | null
  onClose: () => void
  onChanged: () => void
  walletBalance: number | null
}) => {
  const [busy, setBusy] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    setBusy(null)
    setToast(null)
  }, [plan?.id])

  if (!plan) return null

  const total = num(plan.total_amount)
  const paid = num(plan.amount_paid)
  const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 0
  const payments = (plan.payments ?? [])
    .slice()
    .sort((a, b) => a.part_number - b.part_number)
  const next = payments.find((p) => p.status === "pending" || p.status === "failed")
  const items = planItems(plan)
  const paused =
    plan.paused_until && new Date(plan.paused_until).getTime() > Date.now()

  const showToast = (t: string) => {
    setToast(t)
    setTimeout(() => setToast(null), 3500)
  }

  const payWallet = async () => {
    if (!next) return
    setBusy("wallet")
    const res = await payInstallmentWithWallet(plan.id, next.part_number)
    setBusy(null)
    if (!res.ok) return showToast(res.message || "Wallet payment failed")
    showToast("Installment paid")
    onChanged()
  }

  const payMomo = async () => {
    if (!next) return
    setBusy("momo")
    const res = await createInstallmentMomoCharge(plan.id, next.part_number)
    setBusy(null)
    if (!res.ok || !res.authorization_url) {
      return showToast(res.message || "Could not start MoMo payment")
    }
    window.location.href = res.authorization_url
  }

  const doPause = async () => {
    setBusy("pause")
    const res = await pauseInstallmentPlan(plan.id)
    setBusy(null)
    if (!res.ok) return showToast(res.message || "Pause failed")
    showToast("Plan paused for 14 days")
    onChanged()
  }

  const doCancel = async () => {
    if (
      !window.confirm(
        "Cancel this plan? Paid installments are refunded minus the cancellation fee."
      )
    )
      return
    setBusy("cancel")
    const res = await cancelInstallmentPlan(plan.id)
    setBusy(null)
    if (!res.ok) return showToast(res.message || "Cancel failed")
    showToast(
      res.refund
        ? `Cancelled - ${thin(res.refund)} XAF refunded to your wallet`
        : "Plan cancelled"
    )
    onChanged()
    onClose()
  }

  return (
    <Sheet open onClose={onClose} title="Plan details">
      <div className="px-4 pb-2">
        {toast && (
          <div className="mb-3 rounded-2xl bg-[#1F1F23] text-white text-sm px-3.5 py-2.5">
            {toast}
          </div>
        )}
        {/* item */}
        <div className="flex items-center gap-3">
          {items[0]?.image_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={items[0].image_url}
              alt=""
              className="w-14 h-14 rounded-xl object-cover bg-[#F0F0F3]"
            />
          ) : (
            <div className="w-14 h-14 rounded-xl bg-[#F0F0F3]" />
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[16px] font-semibold truncate" style={{ color: TEXT }}>
              {items[0]?.title ?? "Pay Small Small plan"}
              {items.length > 1 ? ` +${items.length - 1} more` : ""}
            </p>
            <p className="text-[13px] mt-0.5" style={{ color: MUTED2 }}>
              {plan.parts_count} parts · every {plan.interval_days} days
              {paused ? " · paused" : ""}
            </p>
          </div>
        </div>

        {/* progress */}
        <div className="mt-4">
          <div className="h-2 rounded-full overflow-hidden" style={{ background: INSET }}>
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${pct}%`, background: BRAND }}
            />
          </div>
          <div className="flex justify-between mt-1.5 text-[13px]">
            <span style={{ color: MUTED2 }}>{pct}% paid</span>
            <span className="font-medium" style={{ color: TEXT }}>
              {thin(paid)} / {thin(total)} XAF
            </span>
          </div>
        </div>

        {/* next payment */}
        {next && (
          <div className="mt-4 rounded-2xl p-3.5" style={{ background: INSET }}>
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[15px] font-medium" style={{ color: TEXT }}>
                  Part {next.part_number} of {plan.parts_count}
                </p>
                <p className="text-[13px] mt-0.5" style={{ color: MUTED2 }}>
                  {thin(num(next.amount))} XAF · due {fmtShort(next.due_at)}
                  {isOverdue(next) ? " (overdue)" : ""}
                </p>
              </div>
            </div>
            <div className="flex gap-2 mt-3">
              <button
                disabled={
                  !!busy ||
                  walletBalance == null ||
                  walletBalance < num(next.amount)
                }
                onClick={payWallet}
                className="flex-1 h-11 rounded-xl text-white text-[14px] font-medium disabled:opacity-40"
                style={{ background: BRAND }}
              >
                {busy === "wallet" ? "…" : "Pay with Wallet"}
              </button>
              <button
                disabled={!!busy}
                onClick={payMomo}
                className="flex-1 h-11 rounded-xl text-[14px] font-medium disabled:opacity-40"
                style={{ background: "#fff", color: TEXT }}
              >
                {busy === "momo" ? "…" : "Pay with MoMo"}
              </button>
            </div>
            {walletBalance != null && walletBalance < num(next.amount) && (
              <p className="text-[12px] mt-2" style={{ color: "#B45309" }}>
                Wallet balance too low - top up or pay via MoMo.
              </p>
            )}
          </div>
        )}

        {/* schedule */}
        <div className="mt-4">
          <p className="text-[14px] font-semibold mb-1" style={{ color: TEXT }}>
            Schedule
          </p>
          {payments.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between py-2.5"
              style={{ borderBottom: `1px solid ${LINE}` }}
            >
              <span className="text-[14px]" style={{ color: TEXT }}>
                Part {p.part_number} · {thin(num(p.amount))} XAF
              </span>
              <span
                className="text-[13px]"
                style={{
                  color:
                    p.status === "paid"
                      ? GREEN
                      : isOverdue(p)
                        ? DANGER
                        : MUTED2,
                }}
              >
                {p.status === "paid"
                  ? "Paid"
                  : p.status === "void"
                    ? "Cancelled"
                    : p.status === "failed"
                      ? "Failed"
                      : isOverdue(p)
                        ? "Overdue"
                        : "Pending"}
                {p.method === "notchpay" ? " · MoMo" : p.method ? ` · ${p.method}` : ""}
              </span>
            </div>
          ))}
        </div>

        {/* actions */}
        <div className="flex gap-2 mt-4">
          {plan.order_group_id && (
            <LocalizedClientLink
              href={`/user/orders/${plan.order_group_id}`}
              className="h-10 px-3 rounded-xl text-[13px] font-medium flex items-center"
              style={{ background: BRAND_TINT, color: BRAND }}
            >
              View order
            </LocalizedClientLink>
          )}
          {!paused && plan.status === "active" && (
            <button
              disabled={!!busy}
              onClick={doPause}
              className="h-10 px-3 rounded-xl text-[13px] font-medium disabled:opacity-40"
              style={{ background: INSET, color: TEXT }}
            >
              Pause 14 days
            </button>
          )}
          {plan.status === "active" && (
            <button
              disabled={!!busy}
              onClick={doCancel}
              className="h-10 px-3 rounded-xl text-[13px] font-medium disabled:opacity-40 ml-auto"
              style={{ background: "#FEE2E2", color: "#B91C1C" }}
            >
              Cancel plan
            </button>
          )}
        </div>
      </div>
    </Sheet>
  )
}

/* ---------- simple list sheet (active plans / full history) ---------- */
const PlanListSheet = ({
  open,
  onClose,
  title,
  plans,
  emptyText,
  onOpenPlan,
}: {
  open: boolean
  onClose: () => void
  title: string
  plans: InstallmentPlan[]
  emptyText: string
  onOpenPlan: (p: InstallmentPlan) => void
}) => (
  <Sheet open={open} onClose={onClose} title={title}>
    <div className="px-4 pb-2">
      {plans.length === 0 ? (
        <p className="text-center text-[14px] py-8" style={{ color: MUTED2 }}>
          {emptyText}
        </p>
      ) : (
        plans.map((p) => {
          const items = planItems(p)
          const total = num(p.total_amount)
          const paid = num(p.amount_paid)
          return (
            <button
              key={p.id}
              onClick={() => onOpenPlan(p)}
              className="w-full flex items-center gap-3 py-3 text-left"
              style={{ borderBottom: `1px solid ${LINE}` }}
            >
              {items[0]?.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={items[0].image_url}
                  alt=""
                  className="w-11 h-11 rounded-lg object-cover bg-[#F0F0F3]"
                />
              ) : (
                <div className="w-11 h-11 rounded-lg bg-[#F0F0F3]" />
              )}
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-medium truncate" style={{ color: TEXT }}>
                  {items[0]?.title ?? "Plan"}
                  {items.length > 1 ? ` +${items.length - 1}` : ""}
                </p>
                <p className="text-[13px]" style={{ color: MUTED2 }}>
                  {thin(total)} XAF · {p.parts_count} parts
                </p>
              </div>
              <span
                className="text-[13px] font-medium"
                style={{
                  color:
                    p.status === "active" ? BRAND : p.status === "completed" ? GREEN : MUTED2,
                }}
              >
                {p.status === "active"
                  ? `${Math.round((paid / (total || 1)) * 100)}%`
                  : p.status === "completed"
                    ? "Done"
                    : p.status === "cancelled"
                      ? "Cancelled"
                      : "Expired"}
              </span>
              <Chevron size={18} />
            </button>
          )
        })
      )}
    </div>
  </Sheet>
)

/* ---------- FAQ content (real Pay Small Small rules) ---------- */
const FAQS: { q: string; a: string }[] = [
  {
    q: "How does Pay Small Small work?",
    a: "At checkout, choose Pay Small Small on an eligible item and pick how many parts to split it into. You pay the first part right away and the item is reserved for you. It ships once every part is paid.",
  },
  {
    q: "How do I pay each part?",
    a: "Each installment can be paid with your Hybreed Wallet or Mobile Money (MoMo) - you choose each time. We remind you before every due date.",
  },
  {
    q: "What are the limits?",
    a: `You can have up to 3 active plans and ${thin(MAX_OUTSTANDING_XAF)} XAF total outstanding at a time.`,
  },
  {
    q: "What happens if I cancel?",
    a: "You get back everything you paid minus a cancellation fee that covers the seller's costs and platform processing. The fee grows slightly the more parts you have already paid, and you have a 3-day grace period on overdue payments before a plan can expire.",
  },
  {
    q: "Can I pause a plan?",
    a: "Yes - you can pause an active plan for 14 days from its detail sheet. Payments resume after the pause.",
  },
]

const FaqSheet = ({ open, onClose }: { open: boolean; onClose: () => void }) => (
  <Sheet open={open} onClose={onClose} title="Pay Small Small FAQ">
    <div className="px-4 pb-2">
      {FAQS.map((f) => (
        <div key={f.q} className="py-3" style={{ borderBottom: `1px solid ${LINE}` }}>
          <p className="text-[15px] font-medium" style={{ color: TEXT }}>
            {f.q}
          </p>
          <p className="text-[14px] leading-relaxed mt-1" style={{ color: MUTED }}>
            {f.a}
          </p>
        </div>
      ))}
    </div>
  </Sheet>
)

const DocsSheet = ({ open, onClose }: { open: boolean; onClose: () => void }) => (
  <Sheet open={open} onClose={onClose} title="Documents">
    <div className="px-4 pb-2">
      <p className="text-[14px] leading-relaxed" style={{ color: MUTED }}>
        Pay Small Small is Hybreed's installment plan. Items paid in parts stay
        reserved for you and ship after the final part is paid. You can cancel
        an active plan at any time - your refund is the total you paid minus a
        cancellation fee that covers seller compensation and platform
        processing. Overdue payments get a 3-day grace period before the plan
        can expire.
      </p>
      <p className="text-[14px] leading-relaxed mt-3" style={{ color: MUTED }}>
        Questions? Use Support to chat with our team.
      </p>
    </div>
  </Sheet>
)

/* ---------- main mobile page ---------- */
export default function InstallmentsMobile({
  plans: initialPlans,
}: {
  plans: InstallmentPlan[]
  userName: string
}) {
  const router = useRouter()
  const [plans, setPlans] = useState<InstallmentPlan[]>(initialPlans)
  const [scrolled, setScrolled] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const [walletBalance, setWalletBalance] = useState<number | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [planSheet, setPlanSheet] = useState<InstallmentPlan | null>(null)
  const [sheet, setSheet] = useState<
    "plans" | "history" | "faq" | "docs" | null
  >(null)

  const reload = async () => {
    const fresh = await listInstallmentPlans().catch(() => null)
    if (fresh) setPlans(fresh)
    router.refresh()
  }

  const showToast = (t: string) => {
    setToast(t)
    setTimeout(() => setToast(null), 3500)
  }

  // header transition after ~160px of scroll
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener("scroll", onScroll, { passive: true })
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  useEffect(() => {
    getWalletStatement()
      .then((s) => setWalletBalance(s?.balance ?? null))
      .catch(() => setWalletBalance(null))
  }, [])

  // confirm pending NotchPay charges on return from MoMo checkout
  useEffect(() => {
    let cancelled = false
    const run = async () => {
      const pending: { planId: string; reference: string }[] = []
      for (const plan of plans) {
        if (plan.status !== "active") continue
        for (const p of plan.payments ?? []) {
          if (
            p.status === "pending" &&
            p.method === "notchpay" &&
            p.provider_reference
          ) {
            pending.push({ planId: plan.id, reference: p.provider_reference })
          }
        }
      }
      if (!pending.length) return
      setConfirming(true)
      for (const item of pending) {
        if (cancelled) return
        try {
          await confirmInstallmentMomo(item.planId, item.reference)
        } catch {
          // best-effort; lifecycle job reconciles later
        }
      }
      if (!cancelled) {
        reload()
        setConfirming(false)
      }
    }
    run()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const active = useMemo(
    () => plans.filter((p) => p.status === "active"),
    [plans]
  )
  const history = useMemo(
    () =>
      plans
        .filter((p) => p.status !== "active")
        .sort(
          (a, b) =>
            new Date(b.started_at).getTime() - new Date(a.started_at).getTime()
        ),
    [plans]
  )

  const outstanding = active.reduce(
    (s, p) => s + Math.max(0, num(p.total_amount) - num(p.amount_paid)),
    0
  )

  // earliest pending/failed payment across active plans
  const nextPay = useMemo(() => {
    let best: { plan: InstallmentPlan; pay: InstallmentPayment } | null = null
    for (const plan of active) {
      for (const pay of plan.payments ?? []) {
        if (pay.status !== "pending" && pay.status !== "failed") continue
        if (
          !best ||
          new Date(pay.due_at).getTime() < new Date(best.pay.due_at).getTime()
        ) {
          best = { plan, pay }
        }
      }
    }
    return best
  }, [active])

  const nextOverdue = nextPay ? isOverdue(nextPay.pay) : false

  const historyShown = history.slice(0, 5)

  const openPlan = (p: InstallmentPlan) => {
    setSheet(null)
    setPlanSheet(p)
  }

  const statusCard = (() => {
    if (nextPay) {
      const amt = thin(num(nextPay.pay.amount))
      if (nextOverdue) {
        return {
          icon: <AlertBadge />,
          title: `Payment overdue: ${amt} XAF`,
          desc: "Pay now to keep your plan",
          btn: "Pay now",
          btnBg: DANGER,
          btnFg: "#fff",
          action: () => openPlan(nextPay.plan),
        }
      }
      return {
        icon: <ClockBadge />,
        title: `Next payment: ${amt} XAF`,
        desc: `Due on ${fmtDate(nextPay.pay.due_at)}`,
        btn: "Pay now",
        btnBg: BRAND,
        btnFg: "#fff",
        action: () => openPlan(nextPay.plan),
      }
    }
    if (active.length > 0) {
      return {
        icon: <CheckBadge />,
        title: "No upcoming payments",
        desc: "Pay Small Small. Your upcoming payment will appear here",
        btn: "Shop Now",
        btnBg: INSET,
        btnFg: TEXT,
        action: () => router.push("/"),
      }
    }
    return {
      icon: <InfoBadge />,
      title: "Pay Small Small isn't active yet",
      desc: "Split eligible purchases into parts at checkout",
      btn: "Start shopping",
      btnBg: BRAND,
      btnFg: "#fff",
      action: () => router.push("/catalog"),
    }
  })()

  const historyStatus = (p: InstallmentPlan) => {
    if (p.status === "completed") return { label: "Completed", color: GREEN }
    if (p.status === "cancelled") return { label: "Cancelled", color: MUTED2 }
    return { label: "Expired", color: AMBER }
  }

  const historyRow = (p: InstallmentPlan) => {
    const items = planItems(p)
    const paidCount = (p.payments ?? []).filter((x) => x.status === "paid").length
    const st = historyStatus(p)
    return (
      <button
        key={p.id}
        onClick={() => openPlan(p)}
        className="w-full flex items-center gap-3 text-left active:scale-[0.99] transition-transform"
        style={{ height: 64 }}
      >
        {items[0]?.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={items[0].image_url}
            alt=""
            className="w-11 h-11 rounded-xl object-cover shrink-0"
            style={{ background: INSET }}
          />
        ) : (
          <div className="w-11 h-11 rounded-xl shrink-0" style={{ background: INSET }} />
        )}
        <div className="min-w-0 flex-1">
          <p className="text-[17px] font-medium truncate" style={{ color: TEXT }}>
            {items[0]?.title ?? "Pay Small Small plan"}
          </p>
          <p className="text-[14px] mt-0.5" style={{ color: MUTED }}>
            {paidCount} of {p.parts_count} payments
          </p>
        </div>
        <div className="text-right shrink-0">
          <p className="text-[17px] font-semibold" style={{ color: TEXT }}>
            {thin(num(p.total_amount))} XAF
          </p>
          <p className="text-[13px] mt-0.5" style={{ color: st.color }}>
            {st.label}
          </p>
        </div>
      </button>
    )
  }

  return (
    <div className="md:hidden -mx-2" style={{ background: HERO_FROM }}>
      {/* hide footer on mobile */}
      <style>{`@media (max-width:767.98px){[data-testid="footer"]{display:none}}`}</style>

      {/* A - header */}
      <header
        className="sticky top-0 z-40 transition-all duration-200"
        style={{
          height: "calc(44px + env(safe-area-inset-top, 0px))",
          paddingTop: "env(safe-area-inset-top, 0px)",
          background: scrolled ? "#fff" : "transparent",
          borderRadius: scrolled ? "0 0 28px 28px" : "0",
        }}
      >
        <div className="relative h-11 flex items-center">
          <LocalizedClientLink
            href="/user"
            aria-label="Back"
            className="absolute left-2 w-11 h-11 flex items-center justify-center active:scale-95 transition-transform"
            style={{ color: scrolled ? TEXT : "#fff" }}
          >
            <BackIcon color={scrolled ? TEXT : "#fff"} />
          </LocalizedClientLink>
          <p className="absolute inset-0 flex items-center justify-center text-center text-[20px] font-medium pointer-events-none" style={{ color: scrolled ? TEXT : "#fff" }}>
            Pay Small Small
          </p>
        </div>
      </header>

      {/* B - hero */}
      <section
        className="relative -mt-11"
        style={{
          background: `linear-gradient(180deg, ${HERO_FROM} 0%, ${HERO_TO} 100%)`,
          paddingTop: "calc(44px + 61px + env(safe-area-inset-top, 0px))",
          paddingBottom: 178,
        }}
      >
        <div className="text-center" style={{ color: "#fff" }}>
          <div className="flex items-baseline justify-center" style={{ gap: 6 }}>
            <span
              className="font-normal"
              style={{
                fontSize: "clamp(40px, 15vw, 56px)",
                lineHeight: "64px",
                letterSpacing: "-1px",
              }}
            >
              {thin(MAX_OUTSTANDING_XAF)}
            </span>
            <span style={{ fontSize: 28, lineHeight: "40px" }}>XAF</span>
          </div>
          <p className="mt-2" style={{ fontSize: 18 }}>
            Maximum Pay Small Small limit
          </p>
        </div>

        {/* C - status card floating over hero bottom */}
        <div
          className="absolute left-4 right-4 rounded-[28px] p-3"
          style={{
            bottom: 17,
            background: "#fff",
          }}
        >
          <div className="flex items-start gap-3.5 px-1 pt-1">
            {statusCard.icon}
            <div className="min-w-0">
              <p className="text-[18px] font-medium leading-snug" style={{ color: TEXT }}>
                {statusCard.title}
              </p>
              <p
                className="text-[15px] mt-1 leading-[17px]"
                style={{ color: MUTED, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}
              >
                {statusCard.desc}
              </p>
            </div>
          </div>
          <button
            onClick={statusCard.action}
            className="mt-2.5 w-full h-[38px] rounded-[19px] text-[18px] font-medium active:scale-[0.98] transition-transform"
            style={{ background: statusCard.btnBg, color: statusCard.btnFg }}
          >
            {statusCard.btn}
          </button>
        </div>
      </section>

      {/* toasts */}
      {toast && (
        <div className="fixed left-4 right-4 z-[60] top-16 rounded-2xl bg-[#1F1F23] text-white text-sm px-3.5 py-2.5">
          {toast}
        </div>
      )}
      {confirming && (
        <div className="fixed left-4 right-4 z-[60] top-16 rounded-2xl bg-[#EFF6FF] text-[#2563EB] text-sm px-3.5 py-2.5">
          Confirming your MoMo payment...
        </div>
      )}

      {/* D - white sheet */}
      <section
        className="relative rounded-t-[28px] px-0 pt-10"
        style={{ background: "#fff", paddingBottom: "calc(24px + env(safe-area-inset-bottom, 0px))" }}
      >
        {/* D1 - action tiles */}
        <div className="flex justify-center gap-10 px-7">
          <button
            onClick={() => setSheet("plans")}
            className="flex flex-col items-center active:scale-[0.96] transition-transform"
          >
            <span
              className="w-[55px] h-[55px] rounded-[20px] flex items-center justify-center"
              style={{ background: INSET }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/pay-small-small.png"
                alt=""
                aria-hidden
                className="w-[30px] h-[30px] object-contain"
              />
            </span>
            <span
              className="mt-2 text-center text-[16px] font-medium leading-[18px]"
              style={{ color: TEXT, maxWidth: 110 }}
            >
              Active plans
            </span>
          </button>
        </div>

        {/* D3 - history */}
        <div className="mt-[21px] px-4">
          <div className="flex items-center justify-between">
            <h2 className="text-[20px] font-semibold leading-[26px]" style={{ color: TEXT }}>
              History
            </h2>
            {history.length > 0 && (
              <button
                onClick={() => setSheet("history")}
                className="text-[14px] font-medium active:opacity-70"
                style={{ color: BRAND }}
              >
                All
              </button>
            )}
          </div>
          {history.length === 0 ? (
            <div className="mt-[26px] flex flex-col items-center text-center">
              <HistoryEmptyArt />
              <p
                className="mt-[11px] text-[17px] leading-[20px]"
                style={{ color: MUTED2, maxWidth: 240 }}
              >
                Your Pay Small Small history will appear here
              </p>
            </div>
          ) : (
            <div className="mt-3 space-y-1">{historyShown.map(historyRow)}</div>
          )}
        </div>

        {/* D4 - more list */}
        <div className="mt-[21px]">
          <h2 className="text-[20px] font-semibold leading-[26px] px-4" style={{ color: TEXT }}>
            More
          </h2>
          <div className="mt-3">
            {(
              [
                { label: "FAQ", icon: iconPaths.faq, onClick: () => setSheet("faq") },
                {
                  label: "Support",
                  icon: iconPaths.support,
                  onClick: () => router.push("/user/messages"),
                },
                { label: "Documents", icon: iconPaths.docs, onClick: () => setSheet("docs") },
              ] as const
            ).map((row, i) => (
              <div key={row.label}>
                {i > 0 && (
                  <div
                    className="ml-[56px] mr-4"
                    style={{ height: 1, background: LINE }}
                  />
                )}
                <button
                  onClick={row.onClick}
                  className="w-full h-14 flex items-center gap-[17px] px-4 text-left active:bg-[#F0F0F3]"
                >
                  <OutlineIcon d={row.icon} size={26} />
                  <span className="flex-1 text-[20px]" style={{ color: TEXT }}>
                    {row.label}
                  </span>
                  <Chevron size={20} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* sheets */}
      <PlanSheet
        plan={planSheet}
        onClose={() => setPlanSheet(null)}
        onChanged={() => {
          reload()
          setPlanSheet(null)
        }}
        walletBalance={walletBalance}
      />
      <PlanListSheet
        open={sheet === "plans"}
        onClose={() => setSheet(null)}
        title="Active plans"
        plans={active}
        emptyText="No active plans - split an eligible purchase at checkout."
        onOpenPlan={openPlan}
      />
      <PlanListSheet
        open={sheet === "history"}
        onClose={() => setSheet(null)}
        title="History"
        plans={history}
        emptyText="No history yet."
        onOpenPlan={openPlan}
      />
      <FaqSheet open={sheet === "faq"} onClose={() => setSheet(null)} />
      <DocsSheet open={sheet === "docs"} onClose={() => setSheet(null)} />
    </div>
  )
}
