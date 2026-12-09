---
name: handoff
description: Handoff note so a fresh session picks up the work, or resume from one. Use when the owner says handoff, wrap up, clear or resume; when a task is committed and leaves open questions, or the next request is unrelated; or when the session has run long (the handoff hook says it is past the handoff line).
argument-hint: "[resume [note-name]]"
---
# Handoff

A long conversation costs more on every turn and attends worse; a 40-line note costs almost nothing to carry.
The note lets the owner `/clear` and carry on in a fresh session, at the PC or through Remote Control.
A Stop hook (`tools/hooks/handoff-nudge.mjs`) asks for one once the conversation passes the handoff line: 240k
(`CLAUDE_HANDOFF_LINE` overrides it), a setting of its own apart from the auto-compact window. It moves later to sit
50k past the first model call, and earlier to stay 60k under the session's real window (the env var, else the model's
`autoCompactWindow` in `~/.claude/settings.json`, else 300k). The window wins when the two disagree.

`node tools/handoff-notes.mjs` keeps the notes in `.handoff/` at the main checkout. Every worktree's sessions share
that folder, and it is git-ignored, so notes are never committed or pushed.
Two branches: **write** (the default) and **resume** (the argument starts with `resume`).

## Write

A note exists only for work still open. **Nothing outstanding means no note**: when the task is finished and nothing waits on the owner or a run, put any future work on `docs/follow-ups.md`, close this session's open notes, and tell the owner in one line that nothing is left to hand off. `save` refuses a note whose **Next** reads `Complete` with no **Decide first** or **Waiting on**.

**Close notes whose work is done.** Before writing a new note, and when this session finishes work an open note lists (`list` shows them), file that note: `node tools/handoff-notes.mjs close <name> <reason>`, with the reason in a few words ("finished in this session", "overtaken by <sha>"). It moves the note to `.handoff/done/` with a `Closed:` line; nothing is deleted. At session start the hook files open notes that leave nothing to do and lists those older than 3 days: when the owner asks, check each against the repo and close the finished ones.

1. **Stop at a green point.** No hook checks this when a day session ends a turn, so run `pnpm gate` and finish the step in hand until it passes, or go back to the last step that did and put the rest under **Next**. Background work (a test run, an agent) finishes first: end the turn saying what it waits on, and write the note when its notification arrives, with the result under **Verification**. Work that will report after the note (another session, a scheduled task, an owner action) goes under **Waiting on**.
2. **Gather the facts from git.** Run `git status --short` and `git log --oneline -15`. Done when every commit and uncommitted file the note will mention appears in that output.
3. **Settle the work.** Commit what is finished, in the normal flow. Work in progress stays uncommitted and is listed by file, with its state, under **Done**; save records which folder it is in. A question whose answer changes what gets committed goes to the owner now; every other question goes under **Decide first**. Game-rule questions are always the owner's: carry them, never settle them.
4. **Send durable facts to memory.** A fact that outlives this task (an owner preference, a tooling gotcha) goes to the memory directory; the note carries only what this task needs.
5. **Write the draft** to `.handoff/<slug>.md` (2-4 words naming the task) from the template, at most 40 lines, as a new file even when this session began by resuming a note. Write for a **cold reader**: a session with only the note, the repo and memory. Point at code by `path:line` and at history by sha. No secrets, RNG seeds or hidden cards (CLAUDE.md, Never).
6. **Save it**: `node tools/handoff-notes.mjs save .handoff/<slug>.md`. It writes line 2 (time, branch, HEAD, tree state, folder), checks the note, and files it under a timestamped name. Done when it prints `saved`; on `not saved`, fix what it names and save again.
7. **Tell the owner**, in plain English, in the same turn: the note's name; each **Decide first** question on one line with its recommendation; the **Model** line, if any; and the resume line: type `/clear`, then `/handoff resume`. A quick question can be answered in place; the rest wait for the fresh session.

### Template

    # Handoff: <task in a few words>
    (save writes this line)

    ## Goal
    <the owner's ask, quoted where it was quoted; the issue or PR number; what done looks like>

    ## Decide first
    - <question in plain terms: what changes for the players or the workflow> — recommend: <option>, because <reason>

    ## Done
    - <sha> <subject>
    - Uncommitted: <path> — <state>   (or: none)

    ## Next
    1. <concrete step, starting from a named file, function or command>

    ## Model
    <Opus | Sonnet> at <low | medium | high | xhigh | max> effort — <what in Next earns it>

    ## Decisions
    - <decision> — owner: "<quote>"   (or: chosen because <reason>)

    ## Dead ends
    - <what was tried> — <why it failed>

    ## Read first
    - <path:line> — <why>   (five at most)

    ## Verification
    - pnpm gate: green on <sha> | failing: <one line> | not run

    ## Waiting on
    - <session id, scheduled task, background run or owner action> — <what it will report or decide>

Keep **Goal** and **Next** always; drop any other section that would be empty. `Complete` only while a **Decide first** or **Waiting on** remains (finished work with an owner answer or a run still pending); with neither, write no note.

**Model** follows the table in `docs/workflow.md`: Opus for design, specs, rules questions and engine-core work; Sonnet for implementation with a clear spec. Effort follows the hardest step in **Next**: `low` for mechanical edits, `medium` for a specified change, `high` for tracing a cause or a cross-file change, `xhigh` or `max` for open design or a bug with no reproduction. When **Next** mixes kinds, recommend for the part that decides the outcome. Omit the section when **Next** reads `Complete`.

## Resume

1. **Claim the note**: `node tools/handoff-notes.mjs claim [name]`, with the name from the argument if there is one. With no name it takes the only open note; when several are open it claims nothing and lists them: show the list, ask which, and claim that one. Claiming moves the note to `.handoff/done/`, so no other session takes it, and prints it followed by **Since the note**. `already claimed` means another session took it first: run `list` and ask.
2. **Get to the work**, as **Since the note** says. Run `git switch <branch>` when it says so (uncommitted changes here go to the owner first). When the branch is checked out in another folder, tell the owner to open a session in that folder, and stop. Report commits or changes the note doesn't know about, and re-plan any step they invalidate.
3. **Ask the Decide first questions**, recommended option first, in plain English. The answers are settled for this session, like the note's **Decisions**.
4. **Read the Read-first files**, and only those, before starting.
5. **Restate the goal and the next step** in two lines, re-planned for the answers from step 3. When **Model** names a different model from this session's, say so in one line and let the owner switch before the step starts. A session cannot see its own effort (thinking) level, so never claim it differs: when the note recommends one, add one line naming it (`The note recommends high effort.`). Then start.
