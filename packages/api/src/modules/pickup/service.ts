import crypto from "crypto"
import { MedusaService } from "@medusajs/framework/utils"
import PickupRedemption from "./models/redemption"
import PickupCustomerState from "./models/customer-state"
import PickupCode from "./models/code"
import PickupHandover from "./models/handover"

export const PICKUP_MODULE = "pickup"

class PickupModuleService extends MedusaService({
  PickupRedemption,
  PickupCustomerState,
  PickupCode,
  PickupHandover,
}) {
  // ---- v1 single-use order-group tokens ----

  async findByTokenHash(tokenHash: string) {
    const [row] = await this.listPickupRedemptions({ token_hash: tokenHash })
    return row ?? null
  }

  async redeem(input: {
    tokenHash: string
    orderGroupId: string
    customerId?: string | null
    redeemedBy?: string | null
    agentNote?: string | null
  }) {
    const created = await this.createPickupRedemptions({
      token_hash: input.tokenHash,
      order_group_id: input.orderGroupId,
      customer_id: input.customerId ?? null,
      redeemed_by: input.redeemedBy ?? null,
      agent_note: input.agentNote ?? null,
      redeemed_at: new Date(),
    })
    return Array.isArray(created) ? created[0] : created
  }

  // ---- v2 per-customer rotating codes ----

  async getEpoch(customerId: string) {
    const [row] = await this.listPickupCustomerStates({
      customer_id: customerId,
    })
    return row?.epoch ?? 0
  }

  /** Bump the customer epoch, killing today's token immediately. */
  async bumpEpoch(customerId: string) {
    const [row] = await this.listPickupCustomerStates({
      customer_id: customerId,
    })
    if (row) {
      const next = row.epoch + 1
      await this.updatePickupCustomerStates({
        id: row.id,
        epoch: next,
      })
      return next
    }
    await this.createPickupCustomerStates({ customer_id: customerId, epoch: 1 })
    return 1
  }

  /** Lazily mint the customer's 6-digit code for a day; retries collisions. */
  async getDailyCode(customerId: string, day: string) {
    const [existing] = await this.listPickupCodes({
      customer_id: customerId,
      day,
    })
    if (existing) return existing
    for (let i = 0; i < 6; i++) {
      const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, "0")
      try {
        const created = await this.createPickupCodes({
          customer_id: customerId,
          day,
          code,
        })
        return Array.isArray(created) ? created[0] : created
      } catch {
        // (customer_id, day) raced us, or (day, code) collided — look again
        const [row] = await this.listPickupCodes({
          customer_id: customerId,
          day,
        })
        if (row) return row
      }
    }
    throw new Error("Could not allocate a pickup code")
  }

  async findDailyCode(day: string, code: string) {
    const [row] = await this.listPickupCodes({ day, code })
    return row ?? null
  }

  async recordCodeAttempt(codeId: string) {
    const [row] = await this.listPickupCodes({ id: codeId })
    if (!row) return
    await this.updatePickupCodes({ id: codeId, attempts: row.attempts + 1 })
  }

  /** Reset today's spoken code (after an epoch bump). */
  async rotateDailyCode(customerId: string, day: string) {
    await this.deletePickupCodes({ customer_id: customerId, day })
    return this.getDailyCode(customerId, day)
  }

  // ---- handover records (per-order single handover) ----

  async isHandedOver(orderId: string) {
    const [row] = await this.listPickupHandovers({ order_id: orderId })
    return row ?? null
  }

  async handover(input: {
    orderId: string
    orderGroupId: string
    customerId: string
    method: "qr" | "code"
    redeemedBy?: string | null
    agentNote?: string | null
  }) {
    const created = await this.createPickupHandovers({
      order_id: input.orderId,
      order_group_id: input.orderGroupId,
      customer_id: input.customerId,
      method: input.method,
      redeemed_by: input.redeemedBy ?? null,
      agent_note: input.agentNote ?? null,
      redeemed_at: new Date(),
    })
    return Array.isArray(created) ? created[0] : created
  }
}

export default PickupModuleService
