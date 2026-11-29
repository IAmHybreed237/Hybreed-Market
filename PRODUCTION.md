# Production Readiness Checklist

Everything in this repo that is **dev-only or environment-bound** and must be
reviewed before going live. Read this file before any production deploy work.

## Environment / secrets

| Item | Dev value | Production |
|---|---|---|
| `DATABASE_URL` | `postgresql://hybreed@localhost:5434/hybreed` | Managed Postgres connection string |
| `FILE_BACKEND_URL` | `http://192.168.31.130:9000/static` | Public origin of the media host (CDN domain) |
| `STORE_CORS` / `ADMIN_CORS` / `AUTH_CORS` (medusa-config) | localhost / LAN | Real domains |
| `EXPO_PUBLIC_MEDUSA_BACKEND_URL` | `http://192.168.31.130:9000` | API domain, baked into the app build |
| `EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | dev pk | Production publishable key |
| `WHATSAPP_*` (phone id, access token, template) | dev app creds | Production WhatsApp Business app + approved template |
| `NOTCHPAY_*` | test keys | Live keys |
| `VAPID_*` | dev keys | Regenerate per environment, keep private key secret |
| `JWT_SECRET` / `COOKIE_SECRET` | dev | Strong unique secrets |

## Media pipeline (`src/providers/file-optimized`)

- Currently wraps **`file-local`** — disk storage on the API host. For
  production, mirror the same wrapper around `@medusajs/file-s3` (or R2):
  process the buffer exactly as `upload()` does today, then hand the three
  WebP buffers to the remote provider. Keep the `name.webp` /
  `name-card.webp` / `name-thumb.webp` naming — clients derive variants from
  it (`mediaAsset` on mobile, `variantUrl` on API).
- Local `static/` is dev storage, not a CDN. In prod, put a CDN in front of
  the bucket and set `FILE_BACKEND_URL` to the CDN domain.
- Seeded `/static/images/*` assets: re-run `medusa exec
  src/scripts/optimize-images.ts` once on the production host (or pre-generate
  variants in the bucket during the migration).
- Existing legacy `.png/.jpg` originals were **kept** alongside generated
  `.webp` files — safe to delete the originals once every URL consumer is
  confirmed on variant URLs.

## Media cache headers

Medusa mounts `express.static` for `/static` **before** the middleware layer,
so no app-level `Cache-Control` is possible — today it sends `max-age=0` with
ETag (304 revalidation still works). In production, set far-future caching at
the **CDN / reverse proxy** layer (`location /static/` → `expires 7d` or a CDN
rule). Uploaded files get unique `Date.now()` keys so they are immutable; seed
images keep stable names, so purge the CDN cache if a seeded file is replaced.

## Auth

- WhatsApp OTP returns `dev_otp` in responses — **must be off in production**
  (`/store/auth/whatsapp` in `src/api/store/auth/whatsapp/`). Gate on `NODE_ENV`
  or a dedicated flag and verify the OTP actually goes through WhatsApp.
- `verify` mints real customer sessions — confirm token TTL and refresh
  behavior for the mobile app.
- Emailpass accounts in seed scripts use weak shared passwords — dev-only data.

## Observability / ops

- `MEDUSA_DISABLE_TELEMETRY=true` is set in `.env` — telemetry caused a 1GB
  local queue and an `EPERM` crash on Windows. Keep it off or point it at a
  real endpoint.
- Local Event Bus + fake redis warnings on boot — production needs a real
  Redis (`REDIS_URL`) for events, locking, and workflows.
- Rate limiting / request logging: confirm what fronts the API (reverse
  proxy, WAF) — nothing app-level exists today.
- **Response compression**: the API sends JSON uncompressed (verified — a
  270KB product list transfers as 270KB). Enable gzip/brotli at the reverse
  proxy (`gzip on; gzip_types application/json;` or CDN equivalent). This is
  the single biggest bandwidth lever for the mobile app — it cannot be added
  inside Medusa for `/static` (same pre-middleware static mount) but CAN be
  proxied for `/store`, `/admin`, and `/static` alike.

## Content safety

- `src/lib/contact-guard.ts` enforces the no-contact rule on questions,
  answers, and review text. Review its thresholds before launch and decide on
  the flagged-vs-blocked policy for medium-confidence hits.
- Contact violations are counted on actor metadata — surface them in the
  admin panel (not yet exposed as a UI).

## Seed data

- All `src/scripts/seed-*` are **dev/demo content** — do not run on a
  production database. If a staging clone is wanted, run them explicitly
  there only.
- Seed scripts now build image URLs from `FILE_BACKEND_URL` — set it before
  running them on staging.

## Mobile build

- `.env` values are **baked into the bundle** at build time — set production
  `EXPO_PUBLIC_*` values before `eas build`.
- `EXPO_PUBLIC_STOREFRONT_URL` still exists for storefront-hosted marketing
  assets — product/feed media no longer depends on it. Remove after verifying
  nothing reads it in prod builds.
- `expo-secure-store` is a **native module** — auth tokens now live in
  Keystore/Keychain, not AsyncStorage. Any build after this change needs a
  new dev/production build (`eas build` / `expo run:*`); Expo Go bundles
  won't have it. A one-time migration moves existing AsyncStorage tokens on
  first launch.
- `apiFetch` enforces a 20s timeout, dedupes in-flight GETs, retries GETs
  once on network/5xx, and clears the session on authenticated 401s. If prod
  endpoints need a longer budget (e.g. upload routes), pass `timeoutMs`
  per-call rather than raising the global default.
