import crypto from "crypto"

/**
 * Pickup QR tokens: `hbp1.<orderGroupId>.<expUnix>.<hmac>`
 * HMAC-SHA256 over `hbp1.<orderGroupId>.<expUnix>` keyed by JWT_SECRET.
 * The token is a bearer capability - whoever holds it can redeem the pickup,
 * which is why redemption is single-use and order details shown are minimal.
 */
const PREFIX = "hbp1"

const secret = () =>
  process.env.PICKUP_TOKEN_SECRET || process.env.JWT_SECRET || "supersecret"

export const createPickupToken = (orderGroupId: string, ttlSeconds = 30 * 24 * 3600) => {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds
  const body = `${PREFIX}.${orderGroupId}.${exp}`
  const sig = crypto.createHmac("sha256", secret()).update(body).digest("hex")
  return `${body}.${sig}`
}

export const verifyPickupToken = (
  token: string
): { orderGroupId: string; exp: number } | null => {
  const parts = token.trim().split(".")
  if (parts.length !== 4 || parts[0] !== PREFIX) return null
  const [, orderGroupId, expStr, sig] = parts
  const exp = Number(expStr)
  if (!orderGroupId || !Number.isFinite(exp)) return null
  if (exp * 1000 < Date.now()) return null
  const body = `${PREFIX}.${orderGroupId}.${expStr}`
  const expected = crypto.createHmac("sha256", secret()).update(body).digest("hex")
  const a = Buffer.from(sig)
  const b = Buffer.from(expected)
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null
  return { orderGroupId, exp }
}

export const pickupTokenHash = (token: string) =>
  crypto.createHash("sha256").update(token.trim()).digest("hex")

/**
 * Customer pickup codes (v2): `hbp2.<customerId>.<day>.<epoch>.<hmac>`
 * One QR covers every package the customer has waiting — the Ozon/WB model.
 *
 * - `day` is the calendar day at the pickup point (Africa/Douala, UTC+1 —
 *   Cameroon has no DST so a fixed offset is safe). Tokens carry no expiry;
 *   they are only valid while `day` equals today, i.e. they rotate at
 *   midnight local time with zero server work.
 * - `epoch` is a per-customer counter stored in the pickup module. Bumping
 *   it instantly kills the current code (lost phone, shared by mistake)
 *   without waiting for the day to roll over.
 */
const PREFIX_V2 = "hbp2"
const DOUALA_OFFSET_MIN = 60

export const pickupDay = (d = new Date()) =>
  new Date(d.getTime() + DOUALA_OFFSET_MIN * 60_000).toISOString().slice(0, 10)

const sign = (body: string) =>
  crypto.createHmac("sha256", secret()).update(body).digest("hex")

const sigOk = (sig: string, body: string) => {
  const a = Buffer.from(sig)
  const b = Buffer.from(sign(body))
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

export const createCustomerPickupToken = (
  customerId: string,
  epoch = 0,
  day = pickupDay(),
) => `${PREFIX_V2}.${customerId}.${day}.${epoch}.${sign(`${PREFIX_V2}.${customerId}.${day}.${epoch}`)}`

export const verifyCustomerPickupToken = (
  token: string,
): { customerId: string; day: string; epoch: number } | null => {
  const parts = token.trim().split(".")
  if (parts.length !== 5 || parts[0] !== PREFIX_V2) return null
  const [, customerId, day, epochStr, sig] = parts
  const epoch = Number(epochStr)
  if (!customerId || !/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isInteger(epoch))
    return null
  if (day !== pickupDay()) return null
  const body = `${PREFIX_V2}.${customerId}.${day}.${epochStr}`
  if (!sigOk(sig, body)) return null
  return { customerId, day, epoch }
}
