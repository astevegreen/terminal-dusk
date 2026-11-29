# Sprint machinery, archived 29 Nov 2026

No sprint ran after 27 Oct 2026. The owner approved archiving it on 28 Nov ("Tag and archive sprint machinery",
system review #5 in the root repo, `reviews/2026-11-28-system-review/report.md`). The tag `sprints-2026-10` is the
last commit of `main` with everything in place.

Here, below this folder at their old paths (`skills/` was `.claude/skills/`, so Claude Code no longer offers them):

- `skills/sprint-lane`, `sprint-plan`, `sprint-start`, `sprint-status`, `sprint-stop`, `sprint-supervisor`, with
  the hooks their frontmatter wired.
- `docs/sprint.md`, the October sprint's plan.

What stayed, because the night shift still runs on it: `tools/sprint/` (`queue.mjs` and its rules; it runs with
`docs/sprint.md` gone, as `queue.test.mjs` "between sprints" checks), the `implementer` agent and the hooks in
`tools/hooks/`. TD had no StopFailure usage-limit hook in its settings.

## Bring it back

```
git checkout sprints-2026-10 -- .claude/skills/sprint-lane .claude/skills/sprint-plan .claude/skills/sprint-start .claude/skills/sprint-status .claude/skills/sprint-stop .claude/skills/sprint-supervisor docs/sprint.md
git rm -r -q archive/sprints-2026-10
```

Then put the sprint-lane wording back by hand, from `git diff sprints-2026-10 -- CLAUDE.md .claude/skills/implement-issue
.claude/agents/implementer.md tools/hooks/no-plugin-writes.test.mjs tools/hooks/settings.test.mjs`.
