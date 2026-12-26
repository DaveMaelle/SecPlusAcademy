#!/usr/bin/env bash
# Runs the real Supabase building blocks (PostgreSQL + Supabase Auth + PostgREST) without Docker, for tests.
# If you have Docker, `npx supabase start` is the simpler equivalent. Test keys only: never reuse them.
# The process records its own id: `$!` would name a wrapper, and Auth shares its port, so a survivor would quietly answer requests.
# Needs: PostgreSQL 16+ server binaries, and STACK_BIN holding the `auth` (with its migrations/) and `postgrest` releases.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"; HERE="$ROOT/scripts/local-stack"
export STACK_BIN="${STACK_BIN:-$HOME/stack}" STACK_DATA="${STACK_DATA:-/tmp/spa-stack}"
PGBIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1)"; PGBIN="${PGBIN:-$(dirname "$(command -v postgres)")}"
AS=(); [ "$(id -u)" = 0 ] && AS=(runuser -u postgres --)
mkdir -p "$STACK_DATA"; chmod 777 "$STACK_DATA"
if [ ! -d "$STACK_DATA/pg" ]; then
  "${AS[@]}" "$PGBIN/initdb" -D "$STACK_DATA/pg" -U postgres --auth=trust -E UTF8 >/dev/null; FRESH=1
fi
"${AS[@]}" "$PGBIN/pg_ctl" -D "$STACK_DATA/pg" -w -l "$STACK_DATA/pg.log" -o "-p 54322 -k $STACK_DATA" start >/dev/null 2>&1 || true
export DB=postgres://postgres@127.0.0.1:54322/postgres
[ "${FRESH:-}" ] && psql "$DB" -qv ON_ERROR_STOP=1 -f "$HERE/roles.sql"
# Hosted Supabase refuses UPDATE and DELETE without WHERE in API requests. Without this library, such a bug passes here and fails there.
if [ -f "$STACK_BIN/safeupdate.so" ]; then
  cp "$STACK_BIN/safeupdate.so" "$STACK_DATA/safeupdate.so"; chmod 755 "$STACK_DATA/safeupdate.so"
  psql "$DB" -qc "alter role authenticator set session_preload_libraries = '$STACK_DATA/safeupdate'"
else echo "WARNING: no safeupdate.so in $STACK_BIN. This stack is more permissive than hosted Supabase (see TESTING.md)." >&2; fi
eval "$(node "$HERE/keys.mjs")"
cat > "$STACK_DATA/env" <<X
SUPABASE_URL=http://127.0.0.1:54321
SUPABASE_PUBLISHABLE_KEY=$ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=$SERVICE_KEY
DATABASE_URL=$DB
X
(cd "$STACK_BIN/auth" && env GOTRUE_DB_DRIVER=postgres DATABASE_URL="postgres://supabase_auth_admin@127.0.0.1:54322/postgres" GOTRUE_JWT_SECRET="$JWT_SECRET" \
  GOTRUE_JWT_AUD=authenticated GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated GOTRUE_JWT_ADMIN_ROLES=service_role GOTRUE_JWT_EXP=3600 GOTRUE_API_HOST=127.0.0.1 PORT=54323 \
  API_EXTERNAL_URL=http://127.0.0.1:54321/auth/v1 GOTRUE_SITE_URL=http://127.0.0.1:3000 GOTRUE_DISABLE_SIGNUP=false GOTRUE_EXTERNAL_EMAIL_ENABLED=true GOTRUE_MAILER_AUTOCONFIRM=true \
  GOTRUE_LOG_LEVEL=warn setsid bash -c 'echo $$ > "$STACK_DATA/auth.pid"; ./auth migrate && exec ./auth serve' > "$STACK_DATA/auth.log" 2>&1 &)
for i in $(seq 60); do curl -sf http://127.0.0.1:54323/health >/dev/null && break; sleep 0.5; done
if [ "${FRESH:-}" ]; then for f in "$ROOT"/supabase/migrations/*.sql; do psql "$DB" -qv ON_ERROR_STOP=1 -1 -f "$f"; done; fi
PGRST_DB_URI=postgres://authenticator@127.0.0.1:54322/postgres PGRST_DB_SCHEMAS=public PGRST_DB_ANON_ROLE=anon PGRST_JWT_SECRET="$JWT_SECRET" \
  PGRST_SERVER_HOST=127.0.0.1 PGRST_SERVER_PORT=54324 setsid "$STACK_BIN/postgrest" > "$STACK_DATA/rest.log" 2>&1 & echo $! > "$STACK_DATA/rest.pid"
setsid node "$HERE/gateway.mjs" > "$STACK_DATA/gw.log" 2>&1 & echo $! > "$STACK_DATA/gw.pid"
for i in $(seq 40); do curl -sf -H "apikey: $ANON_KEY" http://127.0.0.1:54321/auth/v1/health >/dev/null && break; sleep 0.5; done
echo "local stack ready; credentials in $STACK_DATA/env"
