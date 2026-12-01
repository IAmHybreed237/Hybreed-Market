#!/bin/bash
set -e
cd "$(dirname "$0")/.."

echo "==> Ensuring PostgreSQL 17 is installed..."
if ! command -v initdb >/dev/null 2>&1 && ! ls /usr/lib/postgresql/*/bin/initdb >/dev/null 2>&1; then
  sudo sh -c 'echo "deb http://apt.postgresql.org/pub/repos/apt bookworm-pgdg main" > /etc/apt/sources.list.d/pgdg.list'
  curl -fsSL https://www.postgresql.org/media/keys/ACCC4CF8.asc | sudo gpg --dearmor -o /etc/apt/trusted.gpg.d/postgresql.gpg
  sudo apt-get update -qq
  sudo apt-get install -y -qq postgresql-17 >/dev/null
fi
PGBIN="$(dirname "$(find /usr/lib/postgresql -name initdb | sort -V | tail -1)")"
export PATH="$PGBIN:$PATH"
echo "    using postgres at $PGBIN"

PGDATA="$HOME/pgdata"
PGPORT=5433

echo "==> Initializing user-local PostgreSQL (no sudo)..."
if [ ! -d "$PGDATA" ]; then
  initdb -D "$PGDATA" -U hybreed --auth=trust -E UTF8 >/dev/null
fi
if ! pg_ctl -D "$PGDATA" status >/dev/null 2>&1; then
  pg_ctl -D "$PGDATA" -o "-p $PGPORT -c listen_addresses=localhost -k /tmp" -l "$HOME/pg.log" -w start
fi

echo "==> Creating database..."
createdb -h localhost -p $PGPORT -U hybreed hybreed 2>/dev/null || true

echo "==> Installing bun..."
if ! command -v bun >/dev/null 2>&1; then
  curl -fsSL https://bun.sh/install | bash
fi
export BUN_INSTALL="$HOME/.bun"
export PATH="$BUN_INSTALL/bin:$PATH"
grep -q 'BUN_INSTALL' ~/.bashrc || cat >> ~/.bashrc <<'EOF'
export BUN_INSTALL="$HOME/.bun"
export PATH="$BUN_INSTALL/bin:$PATH"
EOF

# Public origins for this codespace (empty when not in Codespaces)
if [ -n "$CODESPACE_NAME" ]; then
  DOMAIN="${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}"
  API_PUBLIC="https://${CODESPACE_NAME}-9000.${DOMAIN}"
  STOREFRONT_PUBLIC="https://${CODESPACE_NAME}-3000.${DOMAIN}"
else
  API_PUBLIC="http://localhost:9000"
  STOREFRONT_PUBLIC="http://localhost:3000"
fi

echo "==> Writing env files..."
cat > packages/api/.env <<EOF
STORE_CORS=http://localhost:3000,http://localhost:8000,https://*.app.github.dev
ADMIN_CORS=http://localhost:7000,http://localhost:9000,https://*.app.github.dev
VENDOR_CORS=http://localhost:7001,https://*.app.github.dev
AUTH_CORS=http://localhost:7000,http://localhost:7001,http://localhost:9000,https://*.app.github.dev
JWT_SECRET=supersecret
COOKIE_SECRET=supersecret
DATABASE_URL=postgresql://hybreed@localhost:5433/hybreed
MERCUR_VENDOR_URL=http://localhost:7001
STOREFRONT_REVALIDATE_URL=http://localhost:3000
STOREFRONT_REVALIDATE_SECRET=supersecret
FILE_BACKEND_URL=${API_PUBLIC}/static
# Add NOTCHPAY_* keys here if you need mobile money payments in dev
EOF

cat > apps/storefront/.env <<'EOF'
MEDUSA_BACKEND_URL=http://localhost:9000
NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_ecb6c439849923bed2b09921d83ad8af35fb5cef113bb727021d11c5fab01390
NEXT_PUBLIC_BASE_URL=http://localhost:3000
NEXT_PUBLIC_DEFAULT_REGION=cm
NEXT_PUBLIC_STRIPE_KEY=supersecret
REVALIDATE_SECRET=supersecret
NEXT_PUBLIC_SITE_NAME="Fleek Marketplace"
NEXT_PUBLIC_SITE_DESCRIPTION="Fleek Markeplace"
NEXT_PUBLIC_VENDOR_URL=http://localhost:9000/seller
EOF

cat > apps/mobile/.env <<EOF
EXPO_PUBLIC_DATA_MODE=live
EXPO_PUBLIC_MEDUSA_BACKEND_URL=${API_PUBLIC}
EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_ecb6c439849923bed2b09921d83ad8af35fb5cef113bb727021d11c5fab01390
EXPO_PUBLIC_DEFAULT_COUNTRY=cm
EXPO_PUBLIC_STOREFRONT_URL=${STOREFRONT_PUBLIC}
EOF

echo "==> Installing dependencies (bun install)..."
bun install

echo "==> Syncing product images into the API static layer..."
node scripts/optimize-static-images.js || echo "    image sync failed - product images may not render"

echo "==> Restoring database..."
if [ -f .devcontainer/hybreed.dump ]; then
  pg_restore -h localhost -p $PGPORT -U hybreed -d hybreed --clean --if-exists --no-owner .devcontainer/hybreed.dump || true
else
  (cd packages/api && bunx medusa db:migrate && bun run seed) || echo "    Migration/seed failed - run manually later"
fi

echo "==> Making forwarded ports public (phone access)..."
if [ -n "$CODESPACE_NAME" ] && command -v gh >/dev/null 2>&1; then
  gh codespace ports visibility 9000:public 3000:public -c "$CODESPACE_NAME" 2>/dev/null || \
    echo "    Could not set port visibility automatically - set 9000+3000 to Public in the Ports tab"
fi

echo "==> Post-create complete."
echo "    API public URL:      $API_PUBLIC"
echo "    Storefront public:   $STOREFRONT_PUBLIC"
echo "    Mobile .env written with those URLs"
