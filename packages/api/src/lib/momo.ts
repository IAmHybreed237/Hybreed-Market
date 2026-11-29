import { Modules } from "@medusajs/framework/utils"
import { NotchPayClient } from "../providers/notchpay/client"
import { NotchPayTransaction } from "../providers/notchpay/types"

export type MomoInstrument = {
  number: string
  network: "mtn" | "orange" | "other"
  last_used_at: string
}

// Cameroon prefixes: MTN 67x/680-684, Orange 655-659/69x
const guessNetwork = (digits: string): MomoInstrument["network"] => {
  const local = digits.startsWith("237") ? digits.slice(3) : digits
  if (/^6(7|80|81|82|83|84)/.test(local)) return "mtn"
  if (/^6(55|56|57|58|59|9)/.test(local)) return "orange"
  return "other"
}

const networkFromChannel = (channel?: string): MomoInstrument["network"] | null => {
  if (channel?.includes("mtn")) return "mtn"
  if (channel?.includes("orange")) return "orange"
  return null
}

export const getNotchPayClient = () =>
  new NotchPayClient({
    publicKey: process.env.NOTCHPAY_PUBLIC_KEY ?? "",
    privateKey: process.env.NOTCHPAY_PRIVATE_KEY,
    webhookHash: process.env.NOTCHPAY_WEBHOOK_HASH,
    apiUrl: process.env.NOTCHPAY_API_URL,
    callbackUrl: process.env.NOTCHPAY_CALLBACK_URL,
    lockedChannel: process.env.NOTCHPAY_LOCKED_CHANNEL,
    lockedCountry: process.env.NOTCHPAY_LOCKED_COUNTRY ?? "CM",
  })

/**
 * Silent MoMo capture: after a Notch Pay transaction completes, store the
 * payer's mobile-money number on the customer profile. This is what lets
 * the next checkout prefill their payment method - never throws.
 */
export const captureMomoFromTxn = async (
  scope: { resolve: (key: string) => any },
  customerId: string | undefined | null,
  txn: NotchPayTransaction
): Promise<void> => {
  try {
    const phone = String(txn?.customer?.phone ?? "").replace(/[^\d]/g, "")
    if (!customerId || phone.length < 9) return

    const customers = scope.resolve(Modules.CUSTOMER)
    const customer = await customers.retrieveCustomer(customerId).catch(() => null)
    if (!customer) return

    const instrument: MomoInstrument = {
      number: phone,
      network: networkFromChannel(txn.channel) ?? guessNetwork(phone),
      last_used_at: new Date().toISOString(),
    }

    const existing = (customer.metadata?.momo_numbers as MomoInstrument[] | undefined) ?? []
    const history = [
      instrument,
      ...existing.filter(m => m?.number !== instrument.number),
    ].slice(0, 5)

    await customers.updateCustomers(customer.id, {
      metadata: {
        ...(customer.metadata ?? {}),
        momo: instrument,
        momo_numbers: history,
      },
    })
  } catch {
    // capture is best-effort - payment success must never depend on it
  }
}
