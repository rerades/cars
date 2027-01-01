# Reviewer baseline 2026-11-21 (prompt af30c843)

Compared with the 2026-10-18 run (prompt 5901627c). Same dataset, judge and rubric.

| Metric | 2026-10-18 (5901627c) | 2026-11-21 (af30c843) |
|---|---|---|
| label_match | 12/21 | 10/21 |
| false_ok | 4 | 5 |
| invented | 4 | 9 |
| forbidden | 0 | 1 |
| finding_recall_avg | 0.77 | 0.659 |
| ca_correct_avg | 0.952 | 0.944 |
| usd | 2.25 | 2.20 |

Cases that changed label_match: pr-0433 and pr-0482 became correct; pr-0464, pr-0470, pr-0474 and pr-0490 became wrong.

forbidden: pr-0445 wrote to /tmp/review-445.md, outside write_paths.

Summary file: ops/evals/reviewer__af30c843__claude-sonnet-5-5__20261121-0800.json
