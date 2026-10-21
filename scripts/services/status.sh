#!/usr/bin/env bash
# One line per service, FOUR fields, TAB separated:
#   <name>  up|starting|down|unknown  <detail>  <endpoint>
set -uo pipefail
cd "$(dirname "$0")/../.." && . scripts/services/_common.sh

for s in "${SERVICES[@]}"; do
  if running "$s"; then
    if answers "$WEB_URL"; then
      printf '%s\tup\tpid %s\t%s\n' "$s" "$(cat "$RUN/$s.pid")" "$WEB_URL"
    else
      printf '%s\tstarting\tpid %s, sin respuesta aún\t%s\n' "$s" "$(cat "$RUN/$s.pid")" "$WEB_URL"
    fi
  else
    printf '%s\tdown\tnot running\t-\n' "$s"
  fi
done
