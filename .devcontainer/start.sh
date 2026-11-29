#!/bin/bash
cd "$(dirname "$0")/.."
PGBIN="$(dirname "$(find /usr/lib/postgresql -name initdb 2>/dev/null | sort -V | tail -1)")"
export PATH="$PGBIN:$HOME/.bun/bin:$PATH"
export BUN_INSTALL="$HOME/.bun"
export PATH="$BUN_INSTALL/bin:$PATH"

PGDATA="$HOME/pgdata"
if [ -d "$PGDATA" ] && ! pg_ctl -D "$PGDATA" status >/dev/null 2>&1; then
  pg_ctl -D "$PGDATA" -o "-p 5433 -c listen_addresses=localhost -k /tmp" -l "$HOME/pg.log" -w start >/dev/null 2>&1 || true
fi

# Keep forwarded ports public + mobile .env pointed at this codespace
if [ -n "$CODESPACE_NAME" ]; then
  DOMAIN="${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN:-app.github.dev}"
  gh codespace ports visibility 9000:public 3000:public -c "$CODESPACE_NAME" >/dev/null 2>&1 || true
  cat > apps/mobile/.env <<EOF
EXPO_PUBLIC_DATA_MODE=live
EXPO_PUBLIC_MEDUSA_BACKEND_URL=https://${CODESPACE_NAME}-9000.${DOMAIN}
EXPO_PUBLIC_MEDUSA_PUBLISHABLE_KEY=pk_ecb6c439849923bed2b09921d83ad8af35fb5cef113bb727021d11c5fab01390
EXPO_PUBLIC_DEFAULT_COUNTRY=cm
EXPO_PUBLIC_STOREFRONT_URL=https://${CODESPACE_NAME}-3000.${DOMAIN}
EOF
fi

LOGS="$HOME/hybreed-logs"
mkdir -p "$LOGS"

start() {
  local name=$1 dir=$2 port=$3
  if ss -ltn | grep -q ":$port "; then
    echo "$name already running on :$port"
    return
  fi
  (cd "$dir" && nohup bun run dev > "$LOGS/$name.log" 2>&1 &)
  echo "started $name (log: $LOGS/$name.log)"
}

start api packages/api 9000
start admin apps/admin 7000
start vendor apps/vendor 7001
start storefront apps/storefront 3000
