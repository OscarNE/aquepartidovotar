# The list of services, in one place, so the scripts cannot disagree.
SERVICES=(web)
# The worktree root, absolute. Every path handed to another process derives from it.
ROOT="$(pwd)"
# Runtime state. Gitignored, inside the worktree, so it dies with the worktree.
RUN="$ROOT/.services"

# Per-worktree ports when present; the fallback lives here, in the code that runs.
[ -f "$ROOT/.env.worktree" ] && . "$ROOT/.env.worktree"
WEB_PORT="${WEB_PORT:-5173}"
export WEB_PORT
WEB_URL="http://localhost:$WEB_PORT/"

# Which services a call is about: the names given, or every service minus the
# ones in $WT_SUPPRESS. Used by up.sh and wait.sh alike.
targets() {
  local list=("$@") s
  [ $# -eq 0 ] && list=("${SERVICES[@]}")
  for s in "${list[@]}"; do
    case " ${WT_SUPPRESS:-} " in *" $s "*) continue ;; esac
    echo "$s"
  done
}

running() { [ -f "$RUN/$1.pid" ] && kill -0 "$(cat "$RUN/$1.pid")" 2>/dev/null; }
port_busy() { ss -Htln "sport = :$1" | grep -q .; }
answers() { curl -fsS -o /dev/null "$1" 2>/dev/null; }
