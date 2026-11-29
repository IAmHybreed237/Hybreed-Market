import { Modules } from "@medusajs/framework/utils"

export const STREAK_DAYS = [5, 8, 10, 15, 20, 25, 50]

// Must stay in sync with the task list in the storefront MyHybreedClient.
export const TASK_XP: Record<number, number> = {
  1: 50,
  2: 40,
  3: 25,
  4: 25,
  5: 15,
  6: 15,
  7: 10,
  8: 30,
  9: 20,
  10: 10,
}

export type Loyalty = {
  xp: number
  points: number
  streakDay: number
  lastClaim: string
  claimedTasks?: number[]
}

const todayStr = () => new Date().toISOString().slice(0, 10)
const yestStr = () =>
  new Date(Date.now() - 86400e3).toISOString().slice(0, 10)

export const readLoyalty = (customer: any): Loyalty => ({
  xp: 0,
  points: 0,
  streakDay: 0,
  lastClaim: "",
  ...((customer?.metadata?.loyalty as Partial<Loyalty>) || {}),
})

export const loyaltyState = (l: Loyalty) => {
  const today = todayStr()
  const yest = yestStr()
  const claimedToday = l.lastClaim === today
  const streakDone = claimedToday
    ? l.streakDay
    : l.lastClaim === yest
      ? l.streakDay
      : 0
  return {
    xp: l.xp,
    points: l.points,
    streakDone,
    claimedToday,
    claimedTasks: l.claimedTasks ?? [],
  }
}

export const getLoyaltyCustomer = async (req: any) => {
  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) return null
  const customerService = req.scope.resolve(Modules.CUSTOMER) as any
  return customerService.retrieveCustomer(customerId).catch(() => null)
}

export const saveLoyalty = async (req: any, customer: any, next: Loyalty) => {
  const customerService = req.scope.resolve(Modules.CUSTOMER) as any
  await customerService.updateCustomers(customer.id, {
    metadata: { ...(customer.metadata || {}), loyalty: next },
  })
}
