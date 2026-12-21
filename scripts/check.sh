#!/bin/bash
# The checks a session must pass before it stops (.claude/hooks/on-stop.sh) and that CI runs on
# every PR. Fast on purpose (about a minute): the full web/ suite takes ~7 minutes, so it runs
# only in CI's web job; here run the web tests this branch adds or changes, plus the acceptance
# tests (web/tests/aceptacion-*.test.ts). No services to start: the site is static.
set -euo pipefail
cd "$(dirname "$0")/.."
# The cloud image defaults to Node 22 and keeps 24 in /opt/node24 (docs: cloud-environments).
[ -d /opt/node24/bin ] && export PATH="/opt/node24/bin:$PATH"

command -v pnpm >/dev/null || { echo "pnpm missing: npm install -g pnpm@11.19.0 (ADR-0007)"; exit 1; }

pnpm install --frozen-lockfile
pnpm test
pnpm run typecheck
node factory/validate-data.ts

cd web
pnpm install --frozen-lockfile
pnpm run typecheck
pnpm run build

# Without an origin/main ref (CI's shallow checkout) the diff is empty; the web job runs them all.
tests=$({
  git diff --name-only --relative --diff-filter=d origin/main -- tests 2>/dev/null
  git ls-files --others --exclude-standard -- tests
  ls tests/aceptacion-*.test.ts 2>/dev/null
} | grep -E '\.test\.ts$' | sort -u || true)
if [ -n "$tests" ]; then
  # shellcheck disable=SC2086
  node --test --test-concurrency=1 $tests
fi
