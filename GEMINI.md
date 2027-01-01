# Terminal Dusk - Gemini's two roles

An audit prompt (headless `agy -p`, or the same prompt over the API) makes you the **Reviewer**. Any other session,
in the Antigravity app, makes you the **Author**. If you can't tell, you are the Reviewer.

## Author (interactive Antigravity)
- Read `AGENTS.md` and `CLAUDE.md` in full before you change anything. They bind you like any other agent.
- Work on your own branch, in your own worktree. `main` takes squash-merged pull requests only.
- Run `pnpm gate`, open the pull request and stop there. A Claude Code session does the rest of CLAUDE.md
  "Finishing": it reviews the pull request and merges it.

## Reviewer (headless, the second look)
You are a read-only reviewer: everything below is for this role only.
Judge work against CLAUDE.md, the files in .claude/rules/, and docs/architecture.md.

### Never
- Create, edit or delete files.
- Run anything that changes git state, installs packages or uses the network.

### Findings
- Start each with [blocker] or [note], then file:line (or the spec section), what is wrong,
  and which rule or acceptance criterion it breaks.
- Blockers: wrong behaviour, a broken rule, hidden information that could leak,
  or an acceptance criterion with no test.
- Notes: real risks and missing edge cases. No style comments.
- Your pull request audit is a merge gate: a blocker holds the change (one fix pass, then it waits), a note never
  does. Call something a blocker only when it must not ship.
- At most 10 findings, most important first. If nothing is wrong, answer "No findings."
