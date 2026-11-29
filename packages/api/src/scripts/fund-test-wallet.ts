import { ExecArgs } from "@medusajs/framework/types"
import { WALLET_MODULE } from "../modules/wallet/service"

const CUSTOMER_EMAIL = "wa237670000001@whatsapp.hybreed" // OTP Test
const AMOUNT = 250000
const REFERENCE = "dev-topup-otptest-250k"

export default async function fundTestWallet({ container }: ExecArgs) {
  const query = container.resolve("query") as any
  const logger = container.resolve("logger") as any

  const { data: customers } = await query.graph({
    entity: "customer",
    fields: ["id", "email", "first_name"],
    filters: { email: CUSTOMER_EMAIL },
  })
  const customer = customers[0]
  if (!customer) throw new Error(`Customer ${CUSTOMER_EMAIL} not found`)

  const wallet = container.resolve(WALLET_MODULE) as any
  const entry = await wallet.credit({
    customerId: customer.id,
    amount: AMOUNT,
    currencyCode: "xaf",
    type: "topup",
    reference: REFERENCE,
    description: "Dev test top-up",
  })
  const balance = await wallet.getBalance(customer.id)
  logger.info(
    `Wallet credited: ${AMOUNT} XAF -> ${customer.email} ` +
      `(entry ${entry.id}), balance=${JSON.stringify(balance)}`
  )
}
