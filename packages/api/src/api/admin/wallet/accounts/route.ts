// @ts-nocheck
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { WALLET_MODULE } from "../../../../modules/wallet/service"

const localPhone = (phone: string): string => {
  const digits = phone.replace(/\D/g, "")
  return digits.startsWith("237") ? digits.slice(3) : digits
}

const nameOf = (c: any) =>
  [c?.first_name, c?.last_name].filter(Boolean).join(" ") || null

/**
 * GET /admin/wallet/accounts - look up one customer's wallet for support.
 * Query: ?customer_id=... or ?phone=... (any MoMo format).
 * Returns the customer identity, balance, points, ledger and top-ups.
 */
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const customerModule = req.scope.resolve("customer") as any
  const byId = req.query?.customer_id as string | undefined
  const byPhone = req.query?.phone as string | undefined

  if (!byId && !byPhone) {
    res.status(400).json({ message: "customer_id or phone is required" })
    return
  }

  let customer: any = null
  if (byId) {
    const [c] = await customerModule
      .listCustomers({ id: byId })
      .catch(() => [])
    customer = c ?? null
  } else if (byPhone) {
    const local = localPhone(byPhone)
    if (/^6\d{8}$/.test(local)) {
      for (const candidate of [`+237${local}`, `237${local}`, local]) {
        const [c] = await customerModule
          .listCustomers({ phone: candidate })
          .catch(() => [])
        if (c) {
          customer = c
          break
        }
      }
    }
  }

  if (!customer) {
    res.json({ found: false })
    return
  }

  const service = req.scope.resolve(WALLET_MODULE)
  const statement = await service.getStatement(customer.id)

  res.json({
    found: true,
    customer: {
      id: customer.id,
      name: nameOf(customer),
      phone: customer.phone ?? null,
      email: customer.email ?? null,
    },
    balance: statement.balance,
    points: statement.points,
    entries: statement.entries,
    topups: statement.topups,
  })
}
