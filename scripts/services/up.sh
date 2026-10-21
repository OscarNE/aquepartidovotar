#!/usr/bin/env bash
# Start services. Idempotent. NO ARGUMENTS = start everything, one copy.
set -euo pipefail
cd "$(dirname "$0")/../.." && . scripts/services/_common.sh
mkdir -p "$RUN"

for s in $(targets "$@"); do
  running "$s" && continue
  case "$s" in
    web)
      # A fresh worktree has no node_modules, and a pulled lockfile leaves them stale.
      if [ ! -f node_modules/.modules.yaml ] || [ pnpm-lock.yaml -nt node_modules/.modules.yaml ]; then
        pnpm install --frozen-lockfile
      fi
      if port_busy "$WEB_PORT"; then
        echo "web: el puerto $WEB_PORT ya está ocupado por otro proceso" >&2
        exit 1
      fi
      # setsid: the dev server gets its own process group, so stop.sh can take
      # down vite and its children together.
      setsid pnpm exec vite --port "$WEB_PORT" --strictPort >"$RUN/web.log" 2>&1 &
      echo $! >"$RUN/web.pid"
      ;;
  esac
done
