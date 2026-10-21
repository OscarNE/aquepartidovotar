#!/usr/bin/env bash
# Stop services and verify. Idempotent: stopping what is not running succeeds quietly.
set -uo pipefail
cd "$(dirname "$0")/../.." && . scripts/services/_common.sh

rc=0
list=("$@"); [ $# -eq 0 ] && list=("${SERVICES[@]}")
for s in "${list[@]}"; do
  [ -f "$RUN/$s.pid" ] || continue
  pid="$(cat "$RUN/$s.pid")"
  kill -TERM -- "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
  for ((i = 0; i < 20; i++)); do kill -0 "$pid" 2>/dev/null || break; sleep 0.25; done
  if kill -0 "$pid" 2>/dev/null; then
    echo "$s: SIGUE en marcha (pid $pid)" >&2
    rc=1
    continue
  fi
  rm -f "$RUN/$s.pid"
  if [ "$s" = web ] && port_busy "$WEB_PORT"; then
    echo "$s: parado, pero el puerto $WEB_PORT SIGUE ocupado" >&2
    rc=1
  else
    echo "$s: parado."
  fi
done
exit $rc
