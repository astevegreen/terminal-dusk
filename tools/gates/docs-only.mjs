// Whether a pull request changes only documentation, so CI can skip its heavy jobs (owner's yes, 4 Dec 2026, item H of
// the merge-latency review). Docs-only: every changed file is Markdown or text under docs/, or README.md or SECURITY.md
// at the root. Never docs-only: no changed files, changes that can't be read, or a doc that a check reads or that is a
// rail: CLAUDE.md, AGENTS.md, GEMINI.md, docs/architecture.md (the hard rules' package table) and
// docs/design/tutorial.md (firstGameLesson.test.ts reads it). Anything else (code, .claude/, .github/, tools/, the
// install) runs everything. A rename counts both its old and its new path (git diff --no-renames), so moving code,
// CLAUDE.md or tutorial.md into docs/ is not docs-only.
//   node tools/gates/docs-only.mjs --base <sha>   prints true or false for the changes from <sha> to HEAD
import { spawnSync } from "node:child_process";
import path from "node:path";

const DOCS = [/^docs\/.+\.(md|txt)$/, /^(README|SECURITY)\.md$/];
const FULL = new Set(["docs/architecture.md", "docs/design/tutorial.md"]);

// files: the changed paths, or null when they are unknown.
export function docsOnly(files) {
  if (!files?.length) return false;
  return files.every((f) => !FULL.has(f) && DOCS.some((re) => re.test(f)));
}

/** Every path changed from `base` to HEAD, a rename as its old and its new path; null when the diff can't be read. */
export function changedPaths(root, base) {
  if (!/^[0-9a-f]{7,40}$/i.test(base ?? "")) return null;
  const args = ["diff", "--no-renames", "--name-only", base, "HEAD"];
  // git from PATH, as every tool here runs it (fuzz-games.mjs).
  // eslint-disable-next-line sonarjs/no-os-command-from-path
  const r = spawnSync("git", args, { cwd: root, encoding: "utf8", windowsHide: true }); // NOSONAR (javascript:S4036)
  return r.status === 0 ? r.stdout.split(/\r?\n/).filter(Boolean) : null;
}

if (import.meta.main) {
  const ROOT = path.resolve(import.meta.dirname, "..", "..");
  const argv = process.argv.slice(2);
  const at = argv.indexOf("--base");
  process.stdout.write(`${docsOnly(at < 0 ? null : changedPaths(ROOT, argv[at + 1]))}\n`);
}
