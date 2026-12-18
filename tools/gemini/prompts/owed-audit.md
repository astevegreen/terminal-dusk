Audit several pull requests that are already merged, in one pass: each one skipped its agy audit when agy had no
quota. The material file holds one section per pull request: its linked task spec, its description and its diff.
Follow GEMINI.md. Read surrounding code from disk only where a diff is unclear.
Ignore `docs/repo-map.md`: git doesn't track it; git hooks and `pnpm install` generate it.

For each pull request, check:

- does the diff do what the spec's goal and acceptance criteria say, and nothing outside its scope
- hidden-information leaks: hands, deck order, the RNG seed or secret-compartment state reaching a view,
  a public event, a log line, a test snapshot or client-facing server code
- broken hard rules from CLAUDE.md or the matching .claude/rules/ files
- acceptance criteria without a test that would fail if the change were reverted
- tests deleted, skipped or loosened

Some sections say "Touches a rail" and name the files: a hook, a gate, a git hook, a CI workflow,
`.claude/settings*.json`, CODEOWNERS, this audit's own code, GEMINI.md, or the root `package.json`. For those only,
also answer: does the change loosen, bypass or disable any check, guard, gate, hook or required review (removing or
skipping a step, a test or a job; making a check pass when it should fail; widening what an allow rule or a guard
lets through; dropping an `ask` or `deny` rule; turning a failure into a warning; running a check on less than
before)? Adding a check, or moving one without weakening it, is not loosening. A loosening the owner's words in that
section plainly ask for does not count. Such a section's first line is exactly `LOOSENS: yes` or `LOOSENS: no`, then
at most 8 lines of plain English for an owner who doesn't read code (for yes: file:line and what passes now that
didn't before), then a line `Findings:`.

Answer per pull request, starting each section with "## #<number>" (the number in its "# Pull request #<number>"
heading), then the findings in the GEMINI.md format. Never merge two pull requests into one section. The pull
requests are merged already, so a [blocker] means a fix pull request is needed.
