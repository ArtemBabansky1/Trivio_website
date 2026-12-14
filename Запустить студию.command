#!/bin/zsh
set -eu
cd "${0:A:h}/cms"
if curl -fsS --max-time 2 http://127.0.0.1:48272/admin/studio.js >/dev/null 2>&1; then
  open http://127.0.0.1:48272/admin/
  exit 0
fi
runtime="$HOME/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin"
if [[ -x "$runtime/node" ]]; then export PATH="$runtime:$PATH"; fi
if [[ ! -d node_modules/payload ]]; then
  pnpm install --frozen-lockfile
fi
node server/start.mjs &
server_pid=$!
trap 'kill "$server_pid" 2>/dev/null || true' EXIT
for attempt in {1..90}; do
  if curl -fsS --max-time 1 http://127.0.0.1:48272/admin/studio.js >/dev/null 2>&1; then
    open http://127.0.0.1:48272/admin/
    break
  fi
  kill -0 "$server_pid" 2>/dev/null || exit 1
  sleep 1
done
wait "$server_pid"
