---
name: verify
description: Use when you need to see the site or the data checks really working, not just the tests: before saying a web/ change is done, or to check a page renders after a change.
---

# See the project working

`bash scripts/check.sh` is the gate (tests, types, data validator, build). This skill is for
looking at the result the way a visitor or the factory meets it.

## The site
The site is static: build it, serve the build, request the pages the change touches.

```bash
cd web && pnpm run build                    # ~20 s, writes web/dist/
pnpm run preview --port 4399 > /tmp/preview.log 2>&1 &
until curl -fs -o /dev/null http://localhost:4399/; do sleep 0.5; done
for p in / /coches/ /comparar/ /rankings/mas-baratos/; do
  printf '%s ' "$p"; curl -s -o /dev/null -w '%{http_code}\n' "http://localhost:4399$p"
done
curl -s http://localhost:4399/coches/ | grep -o '<title>[^<]*</title>'
pkill -f 'astro.mjs preview --port 4399'    # stop it when done
```

A page that returns 200 can still be wrong: grep its HTML for the text the change adds (a price,
a label, a CA's wording) and say what you found.

To look at a page, take screenshots: `node web/scripts/design-shot.ts --out /tmp/capturas /coches/`
(one PNG per width; needs Playwright's Chromium, `cd web && pnpm exec playwright install chromium`).

## The data
`node factory/validate-data.ts` checks all of `data/raw/` and `data/sources/`: errors exit 1,
warnings only print. A change to `data/raw/` also goes through `factory/verify-data.ts` (ADR-0020)
when the factory merges it.

## The factory
`node factory/run.ts --status` shows budget and runs; `node factory/run.ts <agent> "task" --dry-run`
shows the command without running it. Do not start a real agent run to check something: it
spends the month's budget (ADR-0002) and needs keys from `.secrets/`, which a session never reads.
