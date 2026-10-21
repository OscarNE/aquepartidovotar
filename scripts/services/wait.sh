#!/usr/bin/env bash
# Block until the services answer, not merely started.
set -uo pipefail
cd "$(dirname "$0")/../.." && . scripts/services/_common.sh

TIMEOUT="${WT_WAIT_TIMEOUT:-120}"
rc=0
for s in $(targets "$@"); do
  for ((i = 0; i < TIMEOUT; i++)); do
    case "$s" in
      web) answers "$WEB_URL" && continue 2 ;;
    esac
    running "$s" || break
    sleep 1
  done
  if running "$s"; then
    echo "$s: no responde tras ${TIMEOUT}s (log: $RUN/$s.log)" >&2
  else
    echo "$s: el proceso ha terminado (log: $RUN/$s.log)" >&2
  fi
  rc=1
done
exit $rc
