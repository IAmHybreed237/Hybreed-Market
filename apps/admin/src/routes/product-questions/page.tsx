import { useEffect, useState } from "react"
import { ChatBubbleLeftRight } from "@medusajs/icons"
import { getAuthHeaders } from "@mercurjs/admin"
import {
  Badge,
  Button,
  Container,
  Heading,
  Table,
  Text,
  Textarea,
} from "@medusajs/ui"

declare const __BACKEND_URL__: string

export const config = {
  label: "Product questions",
  icon: ChatBubbleLeftRight,
}

type Question = {
  id: string
  product_id: string
  body: string
  answer: string | null
  status: string
  created_at: string
  customer_id: string
}

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  })

const ProductQuestionsPage = () => {
  const [status, setStatus] = useState<"pending" | "answered">("pending")
  const [questions, setQuestions] = useState<Question[] | null>(null)
  const [count, setCount] = useState(0)
  const [msg, setMsg] = useState("")
  const [busy, setBusy] = useState("")
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  const load = async () => {
    try {
      const res = await fetch(
        `${__BACKEND_URL__}/admin/product-questions?status=${status}`,
        { headers: getAuthHeaders() }
      )
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setQuestions(j.questions ?? [])
        setCount(j.count ?? 0)
      } else {
        setMsg(j.message ?? "Could not load questions")
      }
    } catch {
      setMsg("Could not load questions")
    }
  }

  useEffect(() => {
    setQuestions(null)
    load()
  }, [status])

  const answer = async (id: string) => {
    const text = drafts[id]?.trim()
    if (!text) return
    setBusy(id)
    setMsg("")
    try {
      const res = await fetch(
        `${__BACKEND_URL__}/admin/product-questions/${id}/answer`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", ...getAuthHeaders() },
          body: JSON.stringify({ answer: text }),
        }
      )
      const j = await res.json().catch(() => ({}))
      if (res.ok) {
        setMsg("Answered — the buyer was notified")
        setDrafts((d) => ({ ...d, [id]: "" }))
        load()
      } else {
        setMsg(j.message ?? "Could not answer")
      }
    } catch {
      setMsg("Could not answer")
    }
    setBusy("")
  }

  return (
    <Container className="p-6">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <Heading level="h1">Product questions</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Questions buyers asked on product pages. Sellers answer their
            own; anything escalated lands here for a platform answer.
          </Text>
        </div>
        <Badge color="orange">{count} {status}</Badge>
      </div>

      <div className="mb-4 flex gap-2">
        <Button
          size="small"
          variant={status === "pending" ? "primary" : "secondary"}
          onClick={() => setStatus("pending")}
        >
          Pending
        </Button>
        <Button
          size="small"
          variant={status === "answered" ? "primary" : "secondary"}
          onClick={() => setStatus("answered")}
        >
          Answered
        </Button>
      </div>

      {msg && (
        <Text size="small" className="mb-3 text-ui-fg-interactive">
          {msg}
        </Text>
      )}

      {questions === null ? (
        <Text>Loading…</Text>
      ) : questions.length === 0 ? (
        <Text className="text-ui-fg-subtle">No {status} questions.</Text>
      ) : (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Question</Table.HeaderCell>
              <Table.HeaderCell>Asked</Table.HeaderCell>
              <Table.HeaderCell>
                {status === "pending" ? "Your answer" : "Answer"}
              </Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {questions.map((q) => (
              <Table.Row key={q.id}>
                <Table.Cell className="max-w-[340px]">
                  <div className="flex flex-col">
                    <span>{q.body}</span>
                    <a
                      className="text-ui-fg-interactive text-xs"
                      href={`/products/${q.product_id}`}
                    >
                      view product
                    </a>
                  </div>
                </Table.Cell>
                <Table.Cell className="text-xs">
                  {fmtDate(q.created_at)}
                </Table.Cell>
                <Table.Cell>
                  {status === "pending" ? (
                    <div className="flex w-[380px] flex-col gap-2">
                      <Textarea
                        placeholder="Answer as Hybreed…"
                        value={drafts[q.id] ?? ""}
                        onChange={(e) =>
                          setDrafts((d) => ({
                            ...d,
                            [q.id]: e.target.value,
                          }))
                        }
                      />
                      <Button
                        size="small"
                        className="self-start"
                        isLoading={busy === q.id}
                        disabled={!(drafts[q.id] ?? "").trim()}
                        onClick={() => answer(q.id)}
                      >
                        Send answer
                      </Button>
                    </div>
                  ) : (
                    <span className="text-xs">{q.answer ?? "—"}</span>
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

export default ProductQuestionsPage
