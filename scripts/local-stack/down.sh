#!/usr/bin/env bash
# Stops only the processes this stack started. Data stays in $STACK_DATA.
STACK_DATA="${STACK_DATA:-/tmp/spa-stack}"
for p in gw rest auth; do [ -f "$STACK_DATA/$p.pid" ] && kill "$(cat "$STACK_DATA/$p.pid")" 2>/dev/null; done
PGBIN="$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | tail -1)"; AS=(); [ "$(id -u)" = 0 ] && AS=(runuser -u postgres --)
"${AS[@]}" "$PGBIN/pg_ctl" -D "$STACK_DATA/pg" -m fast stop
