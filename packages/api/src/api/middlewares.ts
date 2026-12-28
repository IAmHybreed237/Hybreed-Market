// @ts-nocheck
import {
  authenticate,
  MedusaNextFunction,
  MedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { defineMiddlewares } from "@medusajs/medusa"
import { WALLET_MODULE } from "../modules/wallet/service"
import { storeWishlistMiddlewares } from "./store/wishlist/middlewares"

const sellerAsCollection = async (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) => {
  const originalJson = res.json.bind(res)
  res.json = ((body: any) => {
    void (async () => {
      try {
        const products = Array.isArray(body?.products)
          ? body.products
          : body?.product
            ? [body.product]
            : []
        const targets = products.filter(
          (p: any) => p && p.id && p.collection === null
        )
        if (targets.length) {
          const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
          const { data } = await query.graph({
            entity: "product",
            fields: ["id", "sellers.id", "sellers.name"],
            filters: { id: targets.map((p: any) => p.id) },
          })
          const sellersById = new Map(
            (data ?? []).map((p: any) => [p.id, p.sellers ?? []])
          )
          for (const product of targets) {
            const names = (sellersById.get(product.id) ?? [])
              .map((s: any) => s?.name)
              .filter(Boolean)
            if (names.length) {
              product.collection = { id: null, title: names.join(", ") }
            }
          }
        }
      } catch {
        // enrichment is best-effort
      } finally {
        originalJson(body)
      }
    })()
    return res
  }) as typeof res.json
  next()
}

/**
 * Blocks wallet payment sessions when the customer's Hybreed Balance can't
 * cover the payment collection amount. Runs after optional customer auth so
 * guest checkout with other providers is unaffected.
 */
const walletBalanceGuard = async (
  req: MedusaRequest,
  res: MedusaResponse,
  next: MedusaNextFunction
) => {
  const providerId = String(req.body?.provider_id ?? "")
  if (!providerId.includes("wallet")) {
    next()
    return
  }

  const customerId = req.auth_context?.actor_id as string | undefined
  if (!customerId) {
    res.status(401).json({ message: "Hybreed Wallet requires a logged-in customer" })
    return
  }

  try {
    const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
    const { data } = await query.graph({
      entity: "payment_collection",
      fields: ["id", "amount", "currency_code", "cart.id"],
      filters: { id: req.params.id as string },
    })
    const pc = data?.[0]
    const amount = Number(pc?.amount ?? 0)
    if (amount <= 0) {
      next()
      return
    }

    const wallet = req.scope.resolve(WALLET_MODULE)
    const { balance } = await wallet.getBalance(customerId)
    if (balance < amount) {
      res.status(402).json({
        message: `Insufficient Hybreed Wallet balance: have ${balance}, need ${amount} ${pc?.currency_code ?? "xaf"}`,
      })
      return
    }
    next()
  } catch (err) {
    next(err as Error)
  }
}

export default defineMiddlewares({
  routes: [
    ...storeWishlistMiddlewares,
    {
      matcher: "/admin/products*",
      method: ["GET"],
      middlewares: [sellerAsCollection],
    },
    {
      // optional auth: attach the customer when signed in, but anonymous
      // tracking by device_id must also flow
      matcher: "/store/tracking/events",
      method: ["POST"],
      middlewares: [
        authenticate("customer", ["session", "bearer"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      // optional auth: personalized for customers, device-personalized
      // or cold-start otherwise
      matcher: "/store/personalized/feed",
      method: ["GET"],
      middlewares: [
        authenticate("customer", ["session", "bearer"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      matcher: "/store/auctions/*/bids",
      method: ["POST"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/auctions/*/comments",
      method: ["GET"],
      middlewares: [
        authenticate("customer", ["session", "bearer"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      matcher: "/store/auctions/*/comments",
      method: ["POST"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/auctions/*/comments/*",
      method: ["DELETE"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/my-bids",
      method: ["GET"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/hidden-products*",
      method: ["GET", "POST", "DELETE"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/product-reports*",
      method: ["POST"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/product-questions*",
      method: ["POST"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/product-questions*",
      method: ["GET"],
      middlewares: [
        authenticate("customer", ["session", "bearer"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      matcher: "/store/wallet*",
      method: ["GET", "POST"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/direct-purchases*",
      method: ["POST"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/orders/*/confirm-delivery",
      method: ["POST"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/installments*",
      method: ["GET", "POST"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/product-reviews/*",
      method: ["GET"],
      middlewares: [
        authenticate("customer", ["session", "bearer"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      matcher: "/store/review-queue*",
      method: ["GET"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/reviews*",
      method: ["POST"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/review-actions/*",
      method: ["POST"],
      middlewares: [
        authenticate("customer", ["session", "bearer"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      matcher: "/store/review-authors/*",
      method: ["POST"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/seller-follows",
      method: ["GET"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/seller-follow/*",
      method: ["POST"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/loyalty*",
      method: ["GET", "POST"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/tracking/events",
      method: ["POST"],
      middlewares: [
        authenticate("customer", ["session", "bearer"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      matcher: "/store/notifications*",
      method: ["GET", "POST"],
      middlewares: [
        authenticate("customer", ["session", "bearer"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      matcher: "/store/push/subscribe",
      method: ["POST"],
      middlewares: [
        authenticate("customer", ["session", "bearer"], {
          allowUnauthenticated: true,
        }),
      ],
    },
    {
      matcher: "/store/payment-collections/:id/payment-sessions",
      method: ["POST"],
      middlewares: [
        authenticate("customer", ["session", "bearer"], {
          allowUnauthenticated: true,
        }),
        walletBalanceGuard,
      ],
    },
    {
      matcher: "/store/payments/notchpay*",
      method: ["POST"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/seller-applications*",
      method: ["POST"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/me/seller-application",
      method: ["GET"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/me/products",
      method: ["GET"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/me/orders",
      method: ["GET"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/me/money",
      method: ["GET"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/me/products/*",
      method: ["GET", "PATCH"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/me/product-questions",
      method: ["GET"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/me/product-questions/*",
      method: ["GET", "POST"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
  ],
})
