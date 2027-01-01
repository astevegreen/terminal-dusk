Audit one pull request. The material file holds its diff and the linked task spec.
Follow GEMINI.md. Read surrounding code only where the diff is unclear.
Your working folder is a copy of the committed files: read code there only, and nothing outside it and the
material. Your answer is posted in public, so write every path relative to the repository, as plain text: no links, no
absolute paths.
Ignore `docs/repo-map.md`: git doesn't track it; git hooks and `pnpm install` generate it.

Check:

- does the diff do what the spec's goal and acceptance criteria say, and nothing outside its scope
- hidden-information leaks: hands, deck order, the RNG seed or secret-compartment state reaching a view,
  a public event, a log line, a test snapshot or client-facing server code
- broken hard rules from CLAUDE.md or the matching .claude/rules/ files
- acceptance criteria without a test that would fail if the change were reverted
- tests deleted, skipped or loosened

Answer with the findings in the GEMINI.md format.
