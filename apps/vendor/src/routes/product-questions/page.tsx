import { useCallback, useEffect, useState } from "react"
import { ChatBubbleLeftRight } from "@medusajs/icons"
import { getAuthHeaders } from "@mercurjs/vendor"

declare const __BACKEND_URL__: string

type Question = {
  id: string
  body: string
  author_name: string
  status: "pending" | "answered"
  answer: string | null
  answered_by: "seller" | "admin" | null
  escalated_at: string | null
  created_at: string
  product: { id: string; title: string; handle?: string; thumbnail?: string } | null
}

const api = async <T,>(path: string, options: RequestInit = {}): Promise<T> => {
  const res = await fetch(`${__BACKEND_URL__}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...getAuthHeaders(),
      ...(options.headers ?? {}),
    },
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error((json as { message?: string }).message ?? `Request failed (${res.status})`)
  }
  return json as T
}

const urlBase64ToUint8Array = (base64: string) => {
  const pad = "=".repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + pad).replace(/-/g, "+").replace(/_/g, "/"))
  return Uint8Array.from(raw, c => c.charCodeAt(0))
}

// the panel may be served at the origin root (vite dev) or under /seller
const swPath = () =>
  `${location.pathname.startsWith("/seller") ? "/seller" : ""}/push-sw.js`

const subscribeToPush = async (): Promise<{ ok: boolean; error?: string }> => {
  if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
    return { ok: false, error: "Push is not supported in this browser" }
  }
  try {
    const { public_key } = await api<{ public_key: string }>("/vendor/push/vapid")
    if (!public_key) return { ok: false, error: "Push is not configured on the server" }

    const perm = await Notification.requestPermission()
    if (perm !== "granted") {
      return { ok: false, error: "Notification permission not granted" }
    }

    const reg = await navigator.serviceWorker.register(swPath(), {
      scope: location.pathname.startsWith("/seller") ? "/seller/" : "/",
    })
    await navigator.serviceWorker.ready
    let sub = await reg.pushManager.getSubscription()
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(public_key),
      })
    }
    await api("/vendor/push/subscribe", {
      method: "POST",
      body: JSON.stringify(sub),
    })
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Subscribe failed" }
  }
}

const timeAgo = (iso: string) => {
  const h = Math.floor((Date.now() - new Date(iso).getTime()) / 3600000)
  if (h < 1) return "just now"
  if (h < 48) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

const ProductQuestionsPage = () => {
  const [tab, setTab] = useState<"pending" | "answered">("pending")
  const [questions, setQuestions] = useState<Question[]>([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [pushState, setPushState] = useState<"idle" | "on" | "denied">("idle")
  const [pushError, setPushError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await api<{ questions: Question[]; count: number }>(
        `/vendor/product-questions?status=${tab}`
      )
      setQuestions(res.questions)
      setCount(res.count)
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load questions")
    } finally {
      setLoading(false)
    }
  }, [tab])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    navigator.serviceWorker?.ready
      .then(r => r.pushManager.getSubscription())
      .then(s => setPushState(s ? "on" : "idle"))
      .catch(() => {})
  }, [])

  const answer = async (q: Question) => {
    const text = (drafts[q.id] ?? "").trim()
    if (text.length < 2 || busy) return
    setBusy(q.id)
    try {
      await api(`/vendor/product-questions/${q.id}/answer`, {
        method: "POST",
        body: JSON.stringify({ answer: text }),
      })
      setDrafts(d => ({ ...d, [q.id]: "" }))
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not send answer")
    } finally {
      setBusy(null)
    }
  }

  const enablePush = async () => {
    setPushError(null)
    const res = await subscribeToPush()
    if (res.ok) setPushState("on")
    else {
      setPushState("denied")
      setPushError(res.error ?? "Could not enable")
    }
  }

  return (
    <div style={{ padding: "24px 32px", maxWidth: 900 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 22, fontWeight: 700, margin: 0 }}>Questions</h1>
          <p style={{ color: "#6B6B76", fontSize: 14, margin: "4px 0 0" }}>
            Answer buyers' questions about your products. Unanswered questions
            are flagged to support after 48 hours.
          </p>
        </div>
        {pushState === "on" ? (
          <span style={{ fontSize: 13, color: "#16A34A" }}>Notifications on</span>
        ) : (
          <button
            onClick={enablePush}
            style={{
              padding: "8px 14px",
              borderRadius: 8,
              border: "1px solid #E4E4EA",
              background: "#fff",
              fontSize: 13,
              cursor: "pointer",
            }}
          >
            Enable push notifications
          </button>
        )}
      </div>
      {pushError && (
        <p style={{ color: "#DC2626", fontSize: 13, marginTop: -12 }}>{pushError}</p>
      )}

      <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
        {(["pending", "answered"] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            style={{
              padding: "7px 16px",
              borderRadius: 999,
              border: "1px solid #E4E4EA",
              background: tab === t ? "#2563EB" : "#fff",
              color: tab === t ? "#fff" : "#1F1F23",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              textTransform: "capitalize",
            }}
          >
            {t}
          </button>
        ))}
      </div>

      {error && <p style={{ color: "#DC2626", fontSize: 14 }}>{error}</p>}
      {loading ? (
        <p style={{ color: "#6B6B76", fontSize: 14 }}>Loading…</p>
      ) : questions.length === 0 ? (
        <div
          style={{
            background: "#fff",
            border: "1px solid #ECECF0",
            borderRadius: 12,
            padding: "40px 20px",
            textAlign: "center",
            color: "#6B6B76",
            fontSize: 14,
          }}
        >
          {tab === "pending"
            ? "No unanswered questions - you're all caught up."
            : "No answered questions yet."}
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {questions.map(q => (
            <div
              key={q.id}
              style={{
                background: "#fff",
                border: `1px solid ${q.escalated_at ? "#F59E0B" : "#ECECF0"}`,
                borderRadius: 12,
                padding: 16,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, marginBottom: 8 }}>
                <span style={{ fontSize: 13, color: "#6B6B76" }}>
                  {q.product?.title ?? "Product"} · {q.author_name}
                </span>
                <span style={{ fontSize: 12, color: "#8A8A96", whiteSpace: "nowrap" }}>
                  {timeAgo(q.created_at)}
                </span>
              </div>
              {q.escalated_at && q.status === "pending" && (
                <p style={{ fontSize: 12, color: "#B45309", margin: "0 0 8px", fontWeight: 600 }}>
                  Support was alerted about this unanswered question (48h+)
                </p>
              )}
              <p style={{ fontSize: 15, margin: "0 0 12px", lineHeight: 1.45 }}>{q.body}</p>

              {q.status === "answered" ? (
                <div
                  style={{
                    background: "#F5F5F7",
                    borderRadius: 8,
                    padding: "10px 12px",
                    fontSize: 14,
                    lineHeight: 1.45,
                  }}
                >
                  <span style={{ color: "#6B6B76", fontSize: 12, display: "block", marginBottom: 4 }}>
                    {q.answered_by === "seller" ? "Your answer" : "Answered by support"}
                  </span>
                  {q.answer}
                </div>
              ) : (
                <div style={{ display: "flex", gap: 8 }}>
                  <textarea
                    value={drafts[q.id] ?? ""}
                    onChange={e =>
                      setDrafts(d => ({ ...d, [q.id]: e.target.value }))
                    }
                    placeholder="Write your answer…"
                    rows={2}
                    style={{
                      flex: 1,
                      border: "1px solid #E4E4EA",
                      borderRadius: 8,
                      padding: "8px 10px",
                      fontSize: 14,
                      resize: "vertical",
                      fontFamily: "inherit",
                    }}
                  />
                  <button
                    onClick={() => answer(q)}
                    disabled={busy === q.id || !(drafts[q.id] ?? "").trim()}
                    style={{
                      alignSelf: "flex-end",
                      padding: "9px 18px",
                      borderRadius: 8,
                      border: "none",
                      background: "#2563EB",
                      color: "#fff",
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: "pointer",
                      opacity: busy === q.id || !(drafts[q.id] ?? "").trim() ? 0.5 : 1,
                    }}
                  >
                    {busy === q.id ? "Sending…" : "Send"}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
      {!loading && count > questions.length && (
        <p style={{ color: "#8A8A96", fontSize: 13, marginTop: 12 }}>
          Showing {questions.length} of {count}
        </p>
      )}
    </div>
  )
}

export const config = {
  label: "Questions",
  icon: ChatBubbleLeftRight,
}

export default ProductQuestionsPage
