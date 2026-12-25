#!/usr/bin/env bash
# Smoke test: start the production server (after `npm run build`), request every route, print status codes.
# Usage: bash scripts/smoke.sh [port]
set -u
PORT="${1:-3100}"
cd "$(dirname "$0")/.."
npx next start -p "$PORT" >/tmp/rt-server.log 2>&1 &
SERVER_PID=$!
trap 'kill $SERVER_PID 2>/dev/null' EXIT
sleep 6

fail=0
check() {
  local path="$1" expected="$2"
  local code
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:${PORT}${path}")
  if [ "$code" = "$expected" ]; then status=OK; else status=FAIL; fail=1; fi
  printf '%-28s expected %s got %s  %s\n' "$path" "$expected" "$code" "$status"
}

for p in / /about /divisions /divisions/software /divisions/mechanical /divisions/electrical /divisions/kominfo \
  /activities /achievements /news /recruitment /contact /login /portal /portal/members /portal/divisions \
  /portal/structure /portal/events /portal/attendance /portal/tasks /portal/documents /portal/letters \
  /portal/finance /portal/inventory /portal/recruitment /portal/projects /portal/knowledge /portal/analytics \
  /portal/settings /portal/profile; do
  check "$p" 200
done
check /divisions/nope 404
check /portal/nope 404
check /nope 404

echo "--- content checks"
curl -s "http://localhost:${PORT}/" | grep -q "design, build" && echo "home hero: OK" || { echo "home hero: FAIL"; fail=1; }
curl -s "http://localhost:${PORT}/portal" | grep -q "<html" && echo "portal html: OK" || { echo "portal html: FAIL"; fail=1; }
exit $fail
