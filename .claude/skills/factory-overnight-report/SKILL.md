---
name: factory-overnight-report
description: Use when asked cómo ha ido la noche or how the factory ran.
category: general
---

# Report the factory night from the state branch, not from memory

Answer "how did the night go" only with facts read now: budget and runs from `run.ts --status`, the run ledger on `chore/factory-state`, merged PRs, and the reviewer's verdicts. Never reconstruct the night from memory.

1. `git fetch -q && node factory/run.ts --status`: budget, runs today, queue size, and the PRs waiting for a person (`review:needs-human`, `merger:needs-human`, `merger:unreviewed`).
2. Ledger: `git ls-tree -r --name-only origin/chore/factory-state | grep ops/runs`, then `git show origin/chore/factory-state:ops/runs/YYYY-MM.jsonl`. The file is JSONL, one JSON object per line (`run_id`, `agent`, `task`, `started`, `cost_usd`, `outcome`, `pr`, `task_id`, `evals`), not CSV. Parse it with `JSON.parse` on each non-empty line (skip blank lines), then keep the rows inside the night window: the `horario` line of `--status` (01:00-07:00, Europe/Madrid) on the day being reported. Convert `started` to Europe/Madrid before comparing. Do not hard-code a start such as `2026-11-23T18:00`; it silently drops or adds runs. Do not parse it as CSV: that returned no rows for the night.
3. Merged in the window: `gh pr list --state merged --search "merged:>=YYYY-MM-DD"`. Separate the `chore(factory): record factory runs` PRs from real work. `mergedAt` comes back in UTC (`Z`): convert it to Europe/Madrid before saying when a PR merged, and check it against the night window from step 2.
4. Why a PR is held: read the reviewer's latest verdict, `gh pr view N --json comments --jq '.comments|map(select(.body|test("Veredicto")))|.[-1].body'`. A verdict says "cambios necesarios" or "puede entrar". If the reviewer could not read a red CI log, report that; do not guess the failure.
A verdict is only current for the commit it reviewed. Each verdict ends with `SHA revisado: <sha>`; compare it with `gh pr view N --json headRefOid` before calling a PR ready, and report a mismatch as "verdict stale". Right after a merge `gh pr view --json mergeable` returns UNKNOWN; that is not a conflict.
5. Alerts: `gh issue list --state open --search "[WARNING] in:title"`. A "sin ejecuciones en 24 h" warning is stale once the ledger shows runs in the window (see close-factory-alert-issues).
6. Merge the routine PRs yourself, without asking (standing authorization in `CLAUDE.md`, «Sesión de la noche», since 2026-12-17). Go through every open PR, one at a time. Merge it with `gh pr merge N --merge` when all of these hold, and claim the merge only when `gh` shows MERGED:
   - CI is all SUCCESS or SKIPPED. Rerun a timing check (a11y, LCP) once if it looks like noise (ci-flaky-timing-check-rerun).
   - The reviewer's latest verdict says «puede entrar» and its `SHA revisado` equals `headRefOid`. If later commits are only a merge from main or a small fix to a finding, read that diff and decide.
   - A `review:changes` PR whose fix is already on the branch (or that you fix with fix-agent-pr-in-worktree): check each finding against the diff, then merge.
   - A PR that touches `data/` passes the data verifier (ADR-0020). If `run.ts --merge --dry-run` skips it because of a label, run `changedItems` and `verify` from `factory/verify-data.ts` yourself over the base→head diff.
   - The usual reason for `merger:needs-human` on developer and designer PRs (the trust ladder does not merge `web/` yet, ADR-0019 gate missing) is not a reason to stop. Any other merge.ts reason: read it before merging.
   Leave a PR for the user, with the reason and your recommendation, only when it is unusual: an ADR to accept or a PRD scope change (revision-humana-de-prs), two design proposals to pick from, an open reviewer finding or a verdict that contradicts the diff, red CI you cannot explain, a verifier failure, deleting data or sources, anything about secrets, or a conflict that needs a choice of side.
   Then `git fetch -q origin && git merge --ff-only -q origin/main` in the main copy.
   Wait for CI on `.status`, not on `.conclusion`: GitHub creates the checks one at a time. On 2026-12-17 a watcher that counted pending conclusions exited while only `changes` existed, and #1633 was merged with `test` and `web` still running. Merge only once `statusCheckRollup` holds every expected check (test, web, changes, plus a11y on `web/` and `data/` PRs) and all of them are `COMPLETED` with SUCCESS or SKIPPED.
7. Refill the queue in the same turn, every time, without asking (factory-queue-refill): as many entries as the monthly budget and daily caps allow, not only 30–40. When no ready work is left, queue the work that creates it (planner coverage audits and story breakdowns, designer specs for PRD requirements with no design, researcher discovery). Name what is left out because it needs a decision.
8. Reply in Spanish, lead with the numbers: runs and outcomes, cost against budget, then what merged (the factory's and yours), what you left for the user and why, and the queue size and how many nights it covers. Ask a question only for a real decision, never «¿lo fusiono?».

If `git pull` is blocked by dirty skill files, use `git fetch -q origin && git merge --ff-only -q origin/main` (it leaves the dirty files alone; `--autostash` fails there with "cannot pull with rebase: You have unstaged changes", see git-commit-branch-pr-merge).

9. A night that stopped early (no runs after the first hour, or a Researcher blocked by budget while its queue is full): before blaming the agents, check which branch the main copy is on (`git branch --show-current` in the main copy). The 01:00 run reads `factory/budgets.yaml` from that working tree, not from `origin/main`. On 2026-12-22 the copy had been on an old branch since the day before, so the Researcher ran with a 33 USD cap instead of 41, and the night stopped at 01:45 with 8 pending tasks. Put the main copy back on `main` and merge `origin/main` before the window closes, then report the cause in the bitácora.
