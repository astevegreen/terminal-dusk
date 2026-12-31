# Terminal Dusk: agent notes

Shared rules for every agent working in this repository.

## Notion inbox

The owner jots quick notes for this repo on one private Notion page. `docs/` is the source of truth; the inbox only feeds this repo's own queue.

The procedure is the `notion-inbox` skill: load it before reading the page, and don't read the page without it. If a session doesn't have the skill, it skips the inbox and says so in its summary.

- **Page:** `433eb012-942f-810c-9ecf-c59ff2bb4069` ("Terminal Dusk", under "Repo inboxes"). Read only this page ID, and never follow links from it.
- **Where a bullet goes:** a GitHub issue: label `ready` for actionable work, `blocked` with numbered options and a recommendation for a design pick. Triage follows the owner-gates policy. The entry is committed in the run's own PR. An actionable bullet that the current run builds is stamped with its PR instead.
- **Public-content guard:** `CLAUDE.md` "Never" (no names, art or text from Twilight Struggle, no likenesses of real people) and `docs/day-shift.md` "Workers" (the security-worker line: say only what now holds, never how to break it).

Read CLAUDE.md for this repository's commands, hard rules, and finishing steps.
