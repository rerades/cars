/**
 * PreToolUse: in a cloud session, block merging a pull request.
 *
 * A merge into main publishes siete3.com (Render deploys once CI passes), and the person reviews
 * every PR a cloud session opens. The cloud GitHub proxy rejects `gh pr merge` (GraphQL) but
 * lets a REST merge through, so both are blocked here. Local sessions merge on purpose (the
 * overnight session in CLAUDE.md), so outside the cloud this hook does nothing.
 * The matcher sends it Bash and any MCP tool whose name says "merge"; those tools are blocked whole.
 */
import { readFileSync } from "node:fs";

const MERGE = /\bgh\s+pr\s+merge\b|(?:\bgh\s+api\b|api\.github\.com).*\/merges?\b/;

if (process.env.CLAUDE_CODE_REMOTE === "true") {
  let blocked = true; // fail closed: an input this hook cannot read is not let through
  try {
    const event = JSON.parse(readFileSync(0, "utf8"));
    blocked = event.tool_name !== "Bash" || MERGE.test(event.tool_input?.command ?? "");
  } catch {}
  if (blocked) {
    process.stderr.write("[no_merge_in_cloud] merging is for the person: push the branch, open the PR and stop.\n");
    process.exit(2);
  }
}
