// An issue as the audits read it, as material for agy (called from tools/gemini-audit.mjs).
import { collaborators, trustedIssue } from "../github-trust.mjs";
import { issue } from "../github-rest.mjs";

// One issue's spec: its body, then its Decision comments (github-rest.mjs, `issue`), under a heading saying which
// wins, so a change that follows a Decision is not reported as off-spec.
export function specText(i) {
  const text = `# #${i.number} ${i.title}\n\n${i.body}\n`;
  if (!i.decisions.length) return text;
  return [
    text,
    `## Decisions on #${i.number}: they override the issue body above where they differ\n`,
    "The owner's and the architect's Decision comments, oldest first; where two differ, the later one holds.\n",
    `${i.decisions.join("\n\n---\n\n")}\n`,
  ].join("\n");
}

// The spec of the issue a pull request closes. The repository is public: when someone outside the team (the owner, a
// collaborator, the nightly run, the agents' App) opened it, its body and Decisions stay out of agy's material, and
// the material says so. ghRun is (...args) => stdout.
export function linkedSpec(n, ghRun) {
  const rest = (args) => ghRun(...args);
  const i = issue(rest, n);
  if (trustedIssue(i, collaborators(rest))) return specText(i);
  return `Linked issue #${i.number} was opened by someone outside the team, so its body is left out.\n`;
}
