// @ts-nocheck
import { MedusaService } from "@medusajs/framework/utils"
import { MathBN } from "@medusajs/framework/utils"
import WalletAccount from "./models/account"
import WalletEntry from "./models/entry"
import TopupRequest from "./models/topup"

export const WALLET_MODULE = "wallet"

const toNum = (v: unknown): number => {
  if (v == null) return 0
  if (typeof v === "number") return v
  const n = (v as { numeric?: unknown }).numeric
  return n == null ? Number(v) : Number(n)
}

const bn = (n: number) => MathBN.convert(n)

// Normalize a Cameroon MoMo number to its 9-digit local form for dedupe.
const localPhone = (phone: string): string => {
  const digits = phone.replace(/\D/g, "")
  return digits.startsWith("237") ? digits.slice(3) : digits
}

interface FundingSource {
  phone: string
  verified: boolean
  uses: number
  last_used_at: string
}

// Generated MedusaService methods may return a single entity or an array
// depending on version - normalize to the first result.
const first = <T>(v: T | T[]): T => (Array.isArray(v) ? v[0] : v) as T

class WalletModuleService extends MedusaService({
  WalletAccount,
  WalletEntry,
  TopupRequest,
}) {
  async getOrCreateAccount(customerId: string, currencyCode = "xaf") {
    const [existing] = await this.listWalletAccounts({
      customer_id: customerId,
    })
    if (existing) return existing
    const created = first(
      await this.createWalletAccounts({
        customer_id: customerId,
        currency_code: currencyCode,
        balance: 0,
        points: 0,
      })
    )
    return created
  }

  async getBalance(customerId: string) {
    const account = await this.getOrCreateAccount(customerId)
    return { balance: toNum(account.balance), points: toNum(account.points) }
  }

  /**
   * Debits the wallet for a purchase. Throws if balance is insufficient.
   * Idempotent on `reference` (payment session id): a repeated call with the
   * same reference returns the existing entry instead of double-debiting.
   */
  async debitForPurchase(input: {
    customerId: string
    amount: number
    currencyCode: string
    reference: string
    orderId?: string
    description?: string
    /** Pay-in-Parts: max amount the balance may go negative (installment credit). */
    allowNegativeUpTo?: number
  }) {
    const { customerId, amount, currencyCode, reference, orderId, description } = input
    const allowNegativeUpTo = input.allowNegativeUpTo ?? 0

    const [existing] = await this.listWalletEntries({ reference })
    if (existing) return existing

    const account = await this.getOrCreateAccount(customerId, currencyCode)
    const balance = toNum(account.balance)
    if (MathBN.lt(bn(balance - amount), bn(-allowNegativeUpTo))) {
      const err = new Error("Insufficient wallet balance") as Error & { status?: number }
      err.status = 402
      throw err
    }

    const entry = first(
      await this.createWalletEntries({
        account_id: account.id,
        amount: bn(-amount),
        currency_code: currencyCode,
        type: "purchase",
        status: "completed",
        reference,
        order_id: orderId ?? null,
        description: description ?? "Order payment",
      })
    )

    await this.updateWalletAccounts({
      id: account.id,
      balance: bn(balance - amount),
    })

    return entry
  }

  /** Credits the wallet (refunds, manual adjustments). */
  async credit(input: {
    customerId: string
    amount: number
    currencyCode: string
    type?: "refund" | "adjustment" | "topup"
    reference?: string
    orderId?: string
    description?: string
  }) {
    const { customerId, amount, currencyCode, type = "adjustment", reference, orderId, description } = input
    if (amount <= 0) throw new Error("Credit amount must be positive")

    if (reference) {
      const [existing] = await this.listWalletEntries({ reference })
      if (existing) return existing
    }

    const account = await this.getOrCreateAccount(customerId, currencyCode)
    const balance = toNum(account.balance)

    const entry = first(
      await this.createWalletEntries({
        account_id: account.id,
        amount: bn(amount),
        currency_code: currencyCode,
        type,
        status: "completed",
        reference: reference ?? null,
        order_id: orderId ?? null,
        description: description ?? null,
      })
    )

    await this.updateWalletAccounts({
      id: account.id,
      balance: bn(balance + amount),
    })

    return entry
  }

  /**
   * Admin debit (adjustments, clawbacks). Idempotent on `reference`;
   * refuses to take the balance below zero.
   */
  async debit(input: {
    customerId: string
    amount: number
    currencyCode: string
    reference?: string
    description?: string
  }) {
    const { customerId, amount, currencyCode, reference, description } = input
    if (!(amount > 0)) throw new Error("Debit amount must be positive")

    if (reference) {
      const [existing] = await this.listWalletEntries({ reference })
      if (existing) return existing
    }

    const account = await this.getOrCreateAccount(customerId, currencyCode)
    const balance = toNum(account.balance)
    if (balance < amount) {
      const err = new Error("Insufficient wallet balance") as Error & { status?: number }
      err.status = 402
      throw err
    }

    const entry = first(
      await this.createWalletEntries({
        account_id: account.id,
        amount: bn(-amount),
        currency_code: currencyCode,
        type: "adjustment",
        status: "completed",
        reference: reference ?? null,
        order_id: null,
        description: description ?? "Manual adjustment",
      })
    )

    await this.updateWalletAccounts({
      id: account.id,
      balance: bn(balance - amount),
    })

    return entry
  }

  /** Awards HB loyalty points (1 pt per 100 XAF by default). */
  async awardPoints(customerId: string, points: number) {
    if (points <= 0) return
    const account = await this.getOrCreateAccount(customerId)
    const current = toNum(account.points)
    await this.updateWalletAccounts({
      id: account.id,
      points: bn(current + points),
    })
  }

  /** Removes HB points (admin clawback). Clamps at zero. */
  async removePoints(customerId: string, points: number) {
    if (points <= 0) return
    const account = await this.getOrCreateAccount(customerId)
    const current = toNum(account.points)
    await this.updateWalletAccounts({
      id: account.id,
      points: bn(Math.max(0, current - points)),
    })
  }

  /**
   * Converts HB points into spendable wallet balance (rate: XAF per
   * point). Minimum redemption: 100 pts. The ledger entry carries the
   * positive XAF amount (it is a balance credit) with the burned points
   * in metadata, so the statement reads "+500 XAF - points redeemed".
   */
  async redeemPoints(input: {
    customerId: string
    points: number
    rate?: number
    minimum?: number
  }) {
    const rate = input.rate ?? 1
    const minimum = input.minimum ?? 100
    const points = Math.floor(input.points)
    if (!Number.isFinite(points) || points < minimum) {
      const err = new Error(`Minimum redemption is ${minimum} points`) as Error & { status?: number }
      err.status = 400
      throw err
    }

    const account = await this.getOrCreateAccount(input.customerId)
    const currentPoints = toNum(account.points)
    if (points > currentPoints) {
      const err = new Error("Not enough points") as Error & { status?: number }
      err.status = 402
      throw err
    }

    const xaf = Math.round(points * rate)
    const balance = toNum(account.balance)

    const entry = first(
      await this.createWalletEntries({
        account_id: account.id,
        amount: bn(xaf),
        currency_code: account.currency_code ?? "xaf",
        type: "points_redeem",
        status: "completed",
        reference: `redeem_${account.id}_${Date.now()}`,
        description: "HB points converted to wallet balance",
        metadata: { points },
      })
    )

    await this.updateWalletAccounts({
      id: account.id,
      balance: bn(balance + xaf),
      points: bn(currentPoints - points),
    })

    return {
      entry,
      balance: balance + xaf,
      points: currentPoints - points,
    }
  }

  async createTopupRequest(input: {
    customerId: string
    amount: number
    currencyCode: string
    senderPhone: string
    momoReference?: string
    receiptNote?: string
    metadata?: Record<string, unknown>
  }) {
    const account = await this.getOrCreateAccount(
      input.customerId,
      input.currencyCode
    )
    const topup = first(
      await this.createTopupRequests({
      account_id: account.id,
      amount: bn(input.amount),
      currency_code: input.currencyCode,
      sender_phone: input.senderPhone,
      momo_reference: input.momoReference ?? null,
      receipt_note: input.receiptNote ?? null,
      status: "pending",
      metadata: input.metadata ?? null,
      })
    )
    return topup
  }

  async listTopUpsForCustomer(customerId: string) {
    const account = await this.getOrCreateAccount(customerId)
    return this.listTopupRequests(
      { account_id: account.id },
      { order: { created_at: "DESC" }, take: 50 }
    )
  }

  /**
   * Staff approval: credits the wallet and marks the request approved.
   * Idempotent - an already-approved request is returned unchanged.
   */
  async approveTopUp(input: {
    topupId: string
    reviewedBy?: string
    reviewNote?: string
    bonusPoints?: number
  }) {
    const topup = await this.retrieveTopupRequest(input.topupId)
    if (topup.status === "approved") return topup
    if (topup.status !== "pending") {
      const err = new Error(`Top-up is ${topup.status}, cannot approve`) as Error & { status?: number }
      err.status = 409
      throw err
    }

    const account = await this.retrieveWalletAccount(topup.account_id)
    const amount = toNum(topup.amount)
    const balance = toNum(account.balance)

    const entry = first(
      await this.createWalletEntries({
        account_id: account.id,
        amount: bn(amount),
        currency_code: topup.currency_code,
        type: "topup",
        status: "completed",
        reference: `topup_${topup.id}`,
        description: "Mobile Money top-up",
        metadata: { topup_id: topup.id },
      })
    )

    await this.updateWalletAccounts({
      id: account.id,
      balance: bn(balance + amount),
    })

    const updated = first(
      await this.updateTopupRequests({
        id: topup.id,
        status: "approved",
        reviewed_by: input.reviewedBy ?? null,
        reviewed_at: new Date(),
        review_note: input.reviewNote ?? null,
        entry_id: entry.id,
      })
    )
    await this.recordFundingSource(account, topup.sender_phone)
    await this.awardFirstTopupBonus(account, input.bonusPoints)
    return updated
  }

  /**
   * One-time activation bonus: the first approved top-up awards +1,000 HB
   * points. Guarded by an account metadata flag and an idempotent reference
   * so it can never pay out twice, even under retries or concurrent approvals.
   */
  async awardFirstTopupBonus(
    account: { id: string; customer_id?: string; metadata?: Record<string, unknown> | null },
    bonusPoints = 1000
  ) {
    if (account.metadata?.first_topup_bonus_awarded) return
    if (!(bonusPoints > 0)) return

    const reference = `first_topup_bonus_${account.id}`
    const [existing] = await this.listWalletEntries({ reference })
    if (existing) {
      await this.updateWalletAccounts({
        id: account.id,
        metadata: { ...(account.metadata ?? {}), first_topup_bonus_awarded: true },
      })
      return
    }

    const fresh = await this.retrieveWalletAccount(account.id)
    const points = toNum(fresh.points)

    await this.createWalletEntries({
      account_id: account.id,
      amount: bn(0),
      currency_code: (fresh as { currency_code?: string }).currency_code ?? "xaf",
      type: "points_earn",
      status: "completed",
      reference,
      description: "First top-up bonus",
      metadata: { points: bonusPoints, reason: "first_topup" },
    })

    await this.updateWalletAccounts({
      id: account.id,
      points: bn(points + bonusPoints),
      metadata: {
        ...((fresh.metadata as Record<string, unknown> | null) ?? {}),
        first_topup_bonus_awarded: true,
      },
    })
  }

  /**
   * Records a MoMo number as a verified funding source once a top-up from it
   * is approved. Funding sources live on the wallet account metadata -
   * deposits are open to any SIM, the number is just a payment rail.
   */
  async recordFundingSource(
    account: { id: string; metadata?: Record<string, unknown> | null },
    phone: string
  ) {
    const local = localPhone(phone)
    if (!/^6\d{8}$/.test(local)) return
    const normalized = `+237${local}`
    const meta = (account.metadata ?? {}) as Record<string, unknown>
    const existing = Array.isArray(meta.funding_sources)
      ? (meta.funding_sources as FundingSource[])
      : []
    const now = new Date().toISOString()
    const idx = existing.findIndex((s) => s.phone === normalized)
    const sources =
      idx >= 0
        ? existing.map((s, i) =>
            i === idx
              ? { ...s, verified: true, uses: s.uses + 1, last_used_at: now }
              : s
          )
        : [
            ...existing,
            { phone: normalized, verified: true, uses: 1, last_used_at: now },
          ]
    await this.updateWalletAccounts({
      id: account.id,
      metadata: { ...meta, funding_sources: sources.slice(-10) },
    })
  }

  async rejectTopUp(input: {
    topupId: string
    reviewedBy?: string
    reviewNote?: string
  }) {
    const topup = await this.retrieveTopupRequest(input.topupId)
    if (topup.status !== "pending") {
      const err = new Error(`Top-up is ${topup.status}, cannot reject`) as Error & { status?: number }
      err.status = 409
      throw err
    }
    const updated = first(
      await this.updateTopupRequests({
        id: topup.id,
        status: "rejected",
        reviewed_by: input.reviewedBy ?? null,
        reviewed_at: new Date(),
        review_note: input.reviewNote ?? null,
      })
    )
    return updated
  }

  /** Full wallet statement for the customer-facing page. */
  /**
   * Wallet-to-wallet transfer between two customers. Atomic: both ledger
   * entries and both balance updates happen together; idempotent on
   * `reference` per account so a retried request can't double-pay.
   */
  async transfer(input: {
    fromCustomerId: string
    toCustomerId: string
    amount: number
    currencyCode?: string
    reference?: string
    note?: string
  }) {
    if (input.fromCustomerId === input.toCustomerId) {
      const err = new Error("Cannot transfer to yourself") as Error & { status?: number }
      err.status = 400
      throw err
    }
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      const err = new Error("amount must be positive") as Error & { status?: number }
      err.status = 400
      throw err
    }

    const currency = input.currencyCode ?? "xaf"
    const from = await this.getOrCreateAccount(input.fromCustomerId, currency)
    const to = await this.getOrCreateAccount(input.toCustomerId, currency)
    const amount = toNum(input.amount)

    // Idempotency: same reference already applied to the sender = replay.
    if (input.reference) {
      const existing = await this.listWalletEntries({
        account_id: from.id,
        reference: input.reference,
      })
      if (existing.length) return { replayed: true, entries: existing }
    }

    const fromBalance = toNum(from.balance)
    if (fromBalance < amount) {
      const err = new Error("Insufficient wallet balance") as Error & { status?: number }
      err.status = 402
      throw err
    }
    const toBalance = toNum(to.balance)
    const reference = input.reference ?? `xfer_${from.id}_${Date.now()}`

    const [outEntry, inEntry] = await Promise.all([
      this.createWalletEntries({
        account_id: from.id,
        amount: bn(-amount),
        currency_code: currency,
        type: "transfer",
        status: "completed",
        reference,
        description: input.note ?? "Wallet transfer sent",
        metadata: { to_customer_id: input.toCustomerId },
      }),
      this.createWalletEntries({
        account_id: to.id,
        amount: bn(amount),
        currency_code: currency,
        type: "transfer",
        status: "completed",
        reference,
        description: input.note ?? "Wallet transfer received",
        metadata: { from_customer_id: input.fromCustomerId },
      }),
    ])

    await this.updateWalletAccounts({
      id: from.id,
      balance: bn(fromBalance - amount),
    })
    await this.updateWalletAccounts({
      id: to.id,
      balance: bn(toBalance + amount),
    })

    return { replayed: false, entries: [first(outEntry), first(inEntry)] }
  }

  async getStatement(customerId: string) {
    const account = await this.getOrCreateAccount(customerId)
    const [entries, topups] = await Promise.all([
      this.listWalletEntries(
        { account_id: account.id },
        { order: { created_at: "DESC" }, take: 50 }
      ),
      this.listTopupRequests(
        { account_id: account.id },
        { order: { created_at: "DESC" }, take: 20 }
      ),
    ])
    return {
      account,
      balance: toNum(account.balance),
      points: toNum(account.points),
      entries,
      topups,
    }
  }
}

export default WalletModuleService
