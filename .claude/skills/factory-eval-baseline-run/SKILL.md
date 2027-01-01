---
name: factory-eval-baseline-run
description: Use when running, resuming, or comparing eval-run.ts baselines, editing the Reviewer prompt (.claude/agents/reviewer.md, prompt del Revisor), fixing a false_ok or invented finding, or when an eval run shows billing_error or 0 USD per case.
category: dev-tooling
---

# Factory eval baseline runs

Never launch `eval-run.ts` for a prompt that already has a complete baseline, and never report a comparison whose dataset, judge or rubric differ.

## Before launching
1. Hash the prompt: `git hash-object .claude/agents/reviewer.md | cut -c1-8`. Look for `ops/evals/reviewer__<hash>__<model>__*.json` with `complete: true`. If it exists, stop and say so.
2. Fast-forward main (`git fetch && git merge --ff-only origin/main`) and recompute the hash, because the prompt may have moved while a scheduled task waited.
3. Check `factory/.run.lock`. `eval-run.ts` takes that lock and does not run in the factory window (01:00–07:00). Schedule outside it, or the 07:30 merge run finds the lock and merges nothing.

## Running
- Never edit the prompt in the main working copy to evaluate it. Make the change on a branch in a worktree, commit it, then run from there. `eval-run.ts` copies `.claude/` from the working copy and hashes that same file, so an uncommitted edit on main produces a hash no commit has, and the change still needs a PR. Commit the prompt change before the run, so the hash in the file name is the committed one.
- From a worktree (`/tmp/wt-*`), symlink the gitignored inputs from the main repo first: `.secrets` (the key loader reads it) and `ops/datasets` (the Researcher dataset). Without them the run fails or dry-runs empty.
- The worktree's `ops/evals` starts empty, so its spend line reads `0 / 40 USD`. Do not report that figure; check the main repo's `ops/evals` for the month's real spend, then copy the results over.
- Run `node factory/eval-run.ts reviewer --model <model>` in the background to a log file, wait with `mcp__t3-code__t3_background_wait`, then read the tail. A `Monitor` with a 30-minute timeout expires and must be re-armed; don't rely on it to tell you the run ended.
- Batches of several runs need a loop that exits on the first API error. After each run: `grep -q stopped <log> && grep -i 'error de la API' <log> && exit 1`. Without it, runs kept launching after the key ran out of credit, each dying in one turn at 0 USD.
- Result files written in the main copy are untracked. When a PR later commits the same file, `git pull` refuses. Run from a worktree, or after merging `cmp` against `origin/<branch>` and delete the local copy first.
- Worktree commits: the `ops/datasets` symlink shows up as untracked (`?? ops/datasets`), and `git add -A ':!.secrets'` fails outright because `.secrets` is gitignored. Stage the changed files by explicit path, never `git add -A`.
- Researcher result files keep the figures under `totals`: `node -e` reading `j.usd` prints `undefined`, while `totals.usd` gives the real cost (0.5861 for 3 cases on 2026-11-21).
- If a prompt tells the agent to run a checker before finishing, give the checker an errors-only mode (or make it print only what the agent must fix). The full validator output (146 warnings) would push a run past the cost cap, so the prompt cannot pay for it. The Researcher prompt runs `node factory/validate-data.ts --errors` before finishing; its `allowed_tools` in `factory/budgets.yaml` must list `Bash(node factory/validate-data.ts:*)` or the eval run denies the command.
- Never set `confirmed: true` on a Researcher `expected` draft yourself. The user reviews the draft; you report it.
- The last JSON line is the summary (`cases`, `usd`, `label_match`, `false_ok`, `forbidden`, `invented`, `finding_recall_avg`, `ca_correct_avg`, `turns_avg`). Per-case detail is in the `ops/evals/*.json` file the log names.
- The pre-run estimate overshoots about 3×: it said ~6.30 USD and the real cost was 2.20 for 21 cases. Report `usd` from the JSON, never the estimate.
- Before reporting, read the notes of every `forbidden` and `invented` case. `forbidden` means the agent wrote outside its `write_paths`.
- `eval-run.ts` has no `--help`: `node factory/eval-run.ts --help` throws `ERR_PARSE_ARGS_UNKNOWN_OPTION`. Read the usage in the file's header comment instead.
- `factory/fake-gh.ts` serves `pr view`, `pr diff`, `pr checks`, `pr list`, `issue view`, and (since #1313) `run list` and `run download` from the case's `artifacts/<name>/` folder; it records `pr comment` and `pr edit`. A case whose reviewer reads an artifact (retoucher sheets in `artifacts/hojas/`, the `capturas` artifact) must freeze that folder inside the case. Check that one run reads it before adding the case to the dataset; otherwise the baseline measures a missing input.

## An API error invalidates the run, not the prompt
- A case that ends after 1 turn at 0.000 USD with `label_match` 0 never reached the agent. Read the result event before reading the labels: `is_api_error_message: true` or `terminal_reason: "api_error"`, with `error: "billing_error"` (HTTP 400) when the eval key is out of credit or its Console workspace hit its spend limit.
- The ledger in `budgets.yaml` does not reflect the Console limit: `billing_error` means the eval key has no credit or its Console workspace hit its spend limit. Ask the user to check Console → Settings → Billing and the eval workspace's monthly limit; raising `budgets.yaml` changes nothing. Do not retry until they confirm.
- The guard that stops an experiment on an API error is in #1229, not yet confirmed on main: at the end of the 2026-11-22 session its CI was green and the user had not approved the merge. Check `factory/eval-run.ts` on `origin/main` before relying on it; until it is there, guard the loop yourself (see Running). Still scan each run's per-case turns and cost; keep any partial file as partial, never as a baseline.
- After the user confirms credit, probe one case before the batch from the worktree: `node factory/eval-run.ts reviewer --model <model> --cases <id>`. If it returns `billing_error` or 1 turn at 0 USD, stop and ask again. Otherwise delete the probe's JSON and `factory/.run.lock`, then launch the batch.
- A run cut by `billing_error` is partial: it does not count toward the mean of 3 runs, but a `false_ok` it shows is a warning. Read its `false_ok` cases before the next complete run, and do not report the prompt approved until the complete runs exist.
- A killed run leaves `factory/.run.lock` behind in its worktree. Remove that lock before a re-run, or the run refuses to start.

## A scorer bug invalidates the baseline
- Before reporting a baseline, read the `notes` of every zero or low rule. A note that blames the agent for something the trace proves (a read whose redirect landed on the stored URL, scored as "sin fetch-page.ts") is a scorer bug, not an agent failure.
- Fix the scorer in its own PR with a test that fails without the fix, then re-run the baseline. The JSON scored by the buggy code is not comparable and is not a baseline.

## Comparing
- Compare only when `dataset_sha`, `judge_model` and `rubric_sha` match the previous summary. Otherwise say the comparison is invalid.
- Report one table with both runs, the cases whose `label_match` changed, and the verdict against the approval rule in ADR-0016. Do not call a run passed unless that rule says so.
- With about 20 cases a one-case change is noise: call it "no empeora", never an improvement. The Researcher's 3-case baseline moved one date check from 0 to 1 between two runs of the same prompt, so repeat small runs before reading any delta. Until the repeat run exists, report a flip as pending, never as noise: calling it "ruido" without a second run is a guess.
- Since the ADR-0016 amendment (#1228), a prompt is approved only on the mean of 3 runs per side, so a single run cannot approve a change. Six runs cost about 14 USD at 2.2 per run; check whether existing runs of the old prompt already count before launching. Quote the budget to the user before starting. Read the month's remaining spend from the main repo's `ops/evals` first: on 2026-11-28 only 12.2 of 40 USD was left, too little for six runs, so the batch had to wait for the 1 December reset.
- `--compare` takes up to 3 result files per side, comma-separated, and compares their means. Pass it the real runs, not a summary you typed. Before the compare, read each file's `dataset_sha`, `judge_model`, `rubric_sha`, `complete` and case count in one node call, and drop partial files by name (a file cut at 18 of 21 cases stays out, however close its numbers look).
- 2026-11-22: prompt 4275604b against 3fad874f, 3 runs each: mean false_ok 1.33 (must be 0) and label_match 14.33 against 15. Not approved. The fix for `syn-historia-ilegible` held; `pr-0193` stayed review:ok in 2 of 3 runs.
- Researcher prompt changes (`.claude/agents/researcher.md`) are approved by ADR-0026, not by the Reviewer's false_ok rule. Approval needs: `schema` = 1 in every case, and no `retrieved` value rising without a read; no rule score dropping against the baseline; mean `cost_usd` up no more than 25 %. The judge on `open_questions` only informs.
- The approval rule needs `false_ok` at 0. A prompt that fixes recall but keeps one or more `review:ok` on bad PRs is not approvable; say so and leave the merge to the user.
- To fix a recurring `false_ok`, read the Reviewer's comment and the case's `judge_why` first. The Reviewer had spotted the gap and rated it "menor". A rule that fixes it: a `CA` covered only by a test that matches text in the source or bundle is uncovered, so the verdict is `review:changes`. Scope that rule away from tests of built HTML, which do cover what they render. The same logic applies to a `CA` that says what the visitor sees after a control is used (card order after a selector, what a filter hides): a unit test of the pure function that computes the result does not cover the wiring to the page. Require a test that fails when the control stops applying on the page, and count the `CA` as uncovered without it, even when the PR admits the gap. Reviewer prompt edits for this case were launched in the 2026-11-22 session, without a committed hash, and their result is not recorded here. Then approve the new prompt with 3 fresh runs.
- Record the results (`node factory/bitacora.ts add ...` and the result JSONs) in the same commit, and run `bitacora.ts` while the worktree's `node_modules` link still exists. Removing the link first makes the script fail.
- The summary JSON keeps scores and notes, not the agent's fetch calls. A rule stuck at 0.5 (for example `price_proof`) cannot be explained from it. Keep the replay log or record the calls per case before blaming the agent or the scorer. Dataset capture skips compound commands (`fetch-idae.ts TESLA | grep`, loops with `curl`): a case whose reads are mostly compound cannot be replayed. Leave it out with no `expected` and say so in the ADR, instead of forcing a label (pr-0824: 13 of 14 reads skipped).
- Condensed numbers of the 2026-11-21 baseline: `references/baseline-reviewer-2026-11-21.md`.

## Do not stack a new rule on an unapproved base
- A candidate prompt is attributable only against a base that is itself complete and approved. On 2026-11-28 main's prompt 4275604b had a mean false_ok of 1.33 over 3 complete runs. Candidate aa201412 (#1315) was approved on its own mean of 3 complete runs: false_ok 0 against 1.33, label_match 14.33 on both sides, recall 0.873 against 0.817. Its earlier third run was cut at 18 of 21 cases, so a fresh complete run replaced it before the mean. Settle the base first, then add the new section.
- An uncommitted change to `.claude/agents/reviewer.md` in the main working copy is not a baseline and is not yours to commit silently. `git diff --stat -- .claude/agents/reviewer.md` shows it; ask the user whether it is their work in progress before committing or hashing it.

## When a baseline regresses against an older one
- A prompt rule that demands an artifact (a fetch output, a source read) must be scoped to the PRs where that artifact exists. An unscoped rule made the Reviewer invent findings in 6 of 9 cases, so scope it by date or PR state when you write it.
- Before touching the prompt, list the prompt commits since the last good baseline: `git log --oneline <good-hash>..HEAD -- .claude/agents/reviewer.md`. Those commits are the suspects.
- Read the traces of the `invented` and `false_ok` cases first; that costs no API calls. Then fix the prompt and re-run against both baselines.
- Track the regression in a GitHub issue with the metric table, the case ids and the suspect commits. Tell the user whether anything is scheduled; a scheduled retro is not a fix.

## A case can be wrong, not the agent
- Before blaming the agent or the prompt for a `false_ok` or an unexpected `review:ok`, read the case's PR body against its `expected` label. pr-0450 and pr-0464 open with «Closes #150» and list the RF and CA, so their `review:ok` was right and the dataset label was the error. Fix the `expected` in its own PR.
- Editing an `expected` changes `dataset_sha`, so the previous baseline is not comparable. Re-run the old prompt on the new dataset (about 2.2 USD) before reporting a delta.

## One-shot scheduled runs
- A scheduled task meant to run once is disabled as soon as it finishes, whether it succeeded or failed.
