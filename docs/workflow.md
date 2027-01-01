# Terminal Dusk: how work happens

This file is the source of truth for how the game gets built. `CLAUDE.md` holds the rules every session follows, and
`docs/day-shift.md` is the playbook for a day when the owner is away. "You" below is the owner.

The Night Shift, which built `ready` issues overnight on a schedule, was retired on 1 Jan 2027 (owner). Concurrent
sprints ended on 29 Nov 2026; their files are in `archive/sprints-2026-10/`.

## At a glance

1. **You decide** what the game is: rules, cards, balance, scope. That happens in a design session with Claude, in chat,
   or as a note on the inbox page.
2. **Claude builds it** in a session you start, or on a day you are away, through the Day Shift. Each task gets a fresh
   session and its own worktree, and ends in a pull request.
3. **Machines and a second reader check it**: CI, SonarCloud and the `reviewer` agent on every pull request, and Gemini
   on the high-risk ones and the rails.
4. **It merges itself** when those are green. You play the preview, and what you find feeds the next session.

## Who does what

| Who                                                 | Does                                                                                                                                | Never does                                                            |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| **You**                                             | Design decisions, playing the preview, playtests, held pull requests, accounts, money and secrets                                   | Reading code line by line                                             |
| **Claude**                                          | Design drafts, task specs, most of the code and tests, and the review and merge of every pull request                               | Design decisions; changing a spec it disagrees with (it asks instead) |
| **Gemini** (Antigravity app and `agy` command line) | In the app: research, browser tests, and code on its own branch up to an open pull request. In an audit: reading and reporting only | Editing anything during an audit; merging anything                    |
| **GitHub Actions**                                  | Type checks, lint, boundary checks, tests, fuzzing, deploying the preview                                                           | Anything that uses AI                                                 |

Two rules keep this honest. Gemini's findings are inputs: Claude checks each one against the code before changing
anything, and says which it rejected and why. And a different Claude session or agent reviews every change than the one
that wrote it.

**Models and effort**

| Work                                                                    | Model  | Effort                                      |
| ----------------------------------------------------------------------- | ------ | ------------------------------------------- |
| Design sessions and task specs                                          | Opus   | medium; high for hard rules questions       |
| Engine core, the AI, security reviews, and issues labelled `model:opus` | Opus   | medium                                      |
| App, content and tooling work                                           | Sonnet | medium                                      |
| Day Shift orchestrator                                                  | Opus   | medium                                      |
| `reviewer` agent                                                        | Opus   | medium; it reads only the diff and the spec |
| "Where is X" (`scout` agent)                                            | Haiku  | low                                         |
| "How does X work" (`Explore` agent)                                     | Sonnet | default                                     |

**Who decides what.** You decide product and design, money, identity and anything destructive. A technical question never
goes to you: the `architect` agent answers it, and the answer is recorded on the issue as `Decision (architect): …`. With
you in the session, a design question is asked in chat with a recommendation. While you are away it is commented on the
issue (`Blocked: Design question:` and `Recommendation:`), the issue is labelled `blocked`, and the day's report lists it.

## Design

The repo's `docs/` folder is the only source of truth for design: rules in `docs/design/*.md`, cards in
`docs/design/cards/` and `packages/content`, decisions in `docs/architecture.md`.

In a design session, pick one topic or a batch of 5-10 cards. You set the intent, Claude drafts options with their
trade-offs, and you choose and edit. Claude then writes the result into the repo in a pull request. Gemini can prepare
material first, such as event lists for an era or a critique of a draft, in `docs/research/`.

**The Notion inbox.** Notion keeps one private page for this repo, "Terminal Dusk" under "Repo inboxes", where you jot
quick notes from your phone. It is an inbox, not a design workspace: agents read it, put each bullet in the repo's own
queue and stamp the bullet with where it went. `AGENTS.md` gives the page ID; the `notion-inbox` skill has the full
intake rules.

- Write a note as a bullet under `## Inbox`. `## Parked` is for notes you want kept but not acted on.
- Orchestrators and interactive sessions read the page at startup and
  between waves. Actionable work becomes a GitHub issue labelled `ready`; a design pick becomes an issue labelled
  `blocked` with numbered options and a recommendation.
- Each processed bullet gets an inline stamp such as `↳ #123 (2026-12-11)`; a day later the archiver moves it under
  `## Processed`. Nothing is deleted without a copy first, and Notion's 7-day page history is the undo.
- The page is never shared and has no form, and anything promoted from it becomes public on GitHub.

**Retired, 11 Dec 2026.** The Notion databases "Card concepts", "Open questions" and "Playtest feedback" and the `promote` and `triage`
skills are retired. The first two now live in `docs/design/cards/notion-card-concepts.md` and
`docs/design/notion-open-questions.md`; playtest notes go to the inbox page. The Notion databases are renamed
"Retired — …" and left in place.

## From decision to merged code

Work is a GitHub issue written as a spec, sized to finish in one fresh session. Small work you ask for in chat needs no
issue.

1. The `plan-tasks` skill breaks a decided design into issues with the task form: **Goal**, **Read first** (exact files
   and doc sections), **Acceptance criteria** (testable statements), **Out of scope**, **Size** (S or M; split anything
   larger) and **Depends on**, and the `model:opus` label where it fits. It then has Gemini audit the specs.
2. A session builds the issue with the `implement-issue` skill: failing tests first, then the code, then `pnpm gate`.
3. `CLAUDE.md`, "Finishing", is the whole path to a merge: the reviewer, the pull request, CI and Sonar, one fix push,
   Gemini's second look, then auto-merge or `held`.

**Labels**

| Label         | Meaning                                                                                                                                         |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `needs-spec`  | An idea, not ready to build                                                                                                                     |
| `spec-review` | Spec written; waiting for the spec audit, never for you                                                                                         |
| `ready`       | Approved to build                                                                                                                               |
| `blocked`     | A design question waits for you                                                                                                                 |
| `held`        | A pull request with a [blocker] left, or one the rail audit says loosens a rail. Added by you, it also allows fewer tests (see "Quality gates") |
| `model:opus`  | Build this one with Opus                                                                                                                        |

`in-progress`, `auto-merge`, `sprint-ready` and the `lane:` labels are left over from the Night Shift, the sprints and the
orchestrators that followed. No tool reads them.

**What auto-merges.** Since 28 Oct 2026, everything: nothing waits for your review. You don't read code, and 43 of your 46 code-owner approvals had nothing to say, so CI, the reviewer agent and, on high-risk code and the rails, a second look (agy's, or a second reviewer's when agy's usage is low) decide, and `git revert` is the safety net. Only a [blocker] (from the reviewer or agy) left after one fix pass holds a pull request; [minor] concerns and agy's notes merge as a note on it. The one change that waits for you is one that loosens a rail: a change to the hooks, gates, git hooks, CI workflows, `.claude/settings*.json`, CODEOWNERS, the audit itself, `GEMINI.md` or the root `package.json` (its scripts run the gate) gets a deep agy audit asking whether it loosens, bypasses or disables any check, and a yes holds it for you with the reason (`tools/gemini/rails.mjs`). CI gates merges: the required `gate` check passes only when the full gate, the e2e smoke tests, the migrations and stack tests on a local Supabase (`db`) and the dependency report with `pnpm audit` (`deps`) all pass. `.github/CODEOWNERS` lists no path, and the ruleset on `main` still requires green `gate` and `tools-windows` checks; without that, auto-merge would merge a pull request before CI finished. You still decide product and design (game rules, cards, balance, mechanics, scope), money, identity and the outside world (billing, secrets, the gh account, visibility, the rulesets), and anything destructive.

**Bugs** use a short form: what you did, what happened, what should have happened, and the match ID shown in the game.
The engine is deterministic, so Claude can rebuild the exact game from that ID (`pnpm replay <matchId>`) and turn it into a
permanent regression test.

## Sessions

- **Few prompts.** Routine work runs without asking: tests, the gate, git, pull requests, web pages and read-only GitHub
  calls. You still get a prompt for edits to the settings and the guard hooks, `gh auth`, `gh secret`, most `gh repo`
  calls, and `gh api` calls that delete something or change settings (`tools/hooks/bash-guard.mjs` decides which).
- **Fences.** Deny rules in `.claude/settings.json` win even over auto mode: no `curl` or `wget`, no reading `.env` files, no
  force push, no push to `main`, no `git reset --hard`. The bash guard blocks disguised versions of them, and shell writes
  to the guards, hooks and gates.
- **One worktree per parallel session.** Two sessions in one folder test each other's half-finished work. A single session
  can stay in the main folder.
- **A day away.** One orchestrator session runs the Day Shift with up to three workers: `docs/day-shift.md`.
- **From your phone.** With **Connect new sessions to Remote Control** on in the desktop app, your sessions appear in the
  Claude mobile app.

**Saving usage.** The plan has a 5-hour limit and a weekly one.

1. One task, one fresh session: each turn re-sends everything before it.
2. Specs that name files stop a session from exploring the whole repo; `docs/repo-map.md` (generated, not tracked) replaces
   listing folders.
3. If a task needs `/compact`, it was too big.
4. Don't resume an old session after a gap. `/handoff` writes a note, and `/handoff resume` in a new session picks it up.
5. Hooks and test scripts print only failures.
6. Whole-repo audits, research and long documents go to Gemini, which has its own quota.

## Gemini's lane

`GEMINI.md` sets out Gemini's two roles. In the Antigravity app it can write code like any other agent: on its own branch,
up to an open pull request, which a Claude Code session then reviews and merges. In a headless `agy` run it is a read-only
reviewer, whose findings become GitHub comments. No audit runs on a schedule: a session or you start each one.

| Job                       | When                                                      | How                                                                                        |
| ------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Pull request audit        | Last step before a merge, on a rail or a high-risk change | `node tools/gemini-audit.mjs pr <n>`; `prs` does every open one not audited yet            |
| Spec audit                | After `plan-tasks`, which runs it                         | `node tools/gemini-audit.mjs specs <issues>`                                               |
| Repo audit                | When you ask                                              | `node tools/gemini-audit.mjs weekly`; a comment on the "Gemini weekly audit" issue         |
| Repo narrative            | When you ask                                              | `node tools/gemini-audit.mjs narrative`; a plain-English page on how the code is organised |
| Browser test              | Before a playtest                                         | The Antigravity app plays the preview at phone and desktop sizes                           |
| Research and code changes | When you ask                                              | The Antigravity app                                                                        |

**Which model answers.** Reviews ask Gemini Helium at medium effort and no other Gemini model (owner, 27 Dec 2026). Only a rail audit has a fallback: `agy`'s Claude Opus at high effort. `agy`'s Sonnet is never asked. Each audit asks `agy models` which models it offers, so a new version of Helium or Opus is picked up with no edit; a new kind of Gemini model is named in the comment until someone adds it to `LIGHT` (asked) or `HEAVY` (never asked) in `tools/gemini/agy.mjs`, which also sets the efforts (`GEMINI_EFFORT`, `CLAUDE_EFFORT`). Each audit asks its models in order until one has usage left:

| Review   | Used for                                                                                                                                           | Models, in order                                                                  |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Deep     | Specs; pull requests that touch `packages/engine/`, `packages/host/`, `packages/server/`, `docs/architecture.md`, `tools/gates/` or `tools/hooks/` | Helium (medium)                                                                   |
| Standard | The weekly audit and the monthly narrative, which read the whole repo and must finish within 10 minutes                                            | Helium (medium)                                                                   |
| Rail     | The rail audit of a pull request that touches a rail (`tools/gemini/rails.mjs`)                                                                    | Helium (medium), then Claude Opus (high); with neither available it retries later |

**Which changes agy reads** (owner, 22 Dec 2026). A change to a rail, always. A spec or a high-risk change (the paths under "Deep"), while more than 40% of the week's Gemini usage is left; at 40% or less, or when `agy` can't answer, a second, fresh reviewer agent on Opus reads it instead (verdict `second-review`), so it always gets two readers. Every other change gets the reviewer, CI and Sonar only. The script reads the usage from `agy`'s own `/usage`, which costs no tokens; the 40% is `GAUGE_MIN` in `tools/gemini/agy-quota.mjs`.

When `agy` reports a model out of usage, the script writes down when it resets (in `agy-quota.json` in the temp folder) and skips that model until then, instead of losing 40 seconds asking again. A model that is too busy or runs out of time also passes to the next one, but is asked again on the next run. The 10-minute limit applies to each model in turn, so in the worst case, with every model running out of time, a review takes about 10 minutes for each model it asks, up to 20 for a rail audit. Every comment names the model that answered and why it was picked. The rules in `tools/gemini/agy.mjs` decide this, and its tests check them.

**Settings for the audits.** A headless run gets read access and nothing else: `agy` works in a fresh copy of the committed files, under settings that refuse the rest of the PC (apart from the temp folder), writes, commands and the web (`tools/gemini/tracked-copy.mjs`). The `tools/gemini-audit.mjs` script hands it the material, runs `agy -p`, and posts the findings to GitHub itself, so an audit never needs GitHub access. Never use `--dangerously-skip-permissions`; in headless runs, anything not pre-approved is quietly refused.

**Expect Gemini to be unavailable sometimes.** Google cut AI Pro quotas four times between December 2025 and March 2026, with week-long lockouts reported. The spec, weekly and narrative audits are optional: if one fails, the pipeline continues; a failed spec audit goes to a reviewer agent instead (`second-review`), and the others say they were skipped. The pull request audit is a merge gate: when it can't run on a high-risk change, a second, fresh reviewer agent reads the change instead (verdict `second-review`; your yes, 22 Dec 2026). A pull request on a rail path waits (verdict `retry`) until a session runs the audit again; it never waits for you.

**Docs-only changes get a quick CI.** A pull request that changes only Markdown or text under `docs/` (or the root README or SECURITY notes) skips the heavy CI jobs, and the required checks still pass in about a minute (your yes, 4 Dec 2026). CLAUDE.md, `.claude/`, workflows, code, `docs/architecture.md` and `docs/design/tutorial.md` always get the full run.

## Quality gates

| Layer                                        | When                                                     | Checks                                                                                                                          |
| -------------------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Session hooks                                | After an edit, and on `git push`                         | Lint of the changed file; then type check, lint and tests for what the branch changed (`tools/gates/push-check.mjs`)            |
| `pnpm gate`                                  | Before a pull request; the session runs it, no hook does | The full local check of the changed packages                                                                                    |
| `reviewer` agent                             | Before a pull request                                    | The diff against the spec and the architecture rules                                                                            |
| CI and SonarCloud                            | Every pull request                                       | `pnpm verify` (every check on every package), the fuzz, Playwright at phone and desktop sizes, the database and dependency jobs |
| Gemini, or a second reviewer                 | Before a merge, on rails and high-risk changes           | A second look at the diff                                                                                                       |
| Nightly CI (`.github/workflows/nightly.yml`) | 09:17 UTC on `main`                                      | The full gate and a 10,000-game fuzz; a failure opens a "Nightly run failed" issue                                              |
| You                                          | When something visible changed                           | How the preview plays                                                                                                           |

**Tests can't be weakened quietly.** CI fails if the number of tests drops or any test is marked skip. Only you can allow
fewer tests, by adding the `held` label to the pull request yourself on GitHub (`tools/gates/test-count.mjs`). Golden
replays change only when a rules change is intended.

**Preview.** After CI passes on `main`, the newest build is deployed to the preview address on Cloudflare, with the build
number and ruleset in a corner. That build is what you, Gemini's browser tests and your friends play.

**Release order: database before app.** Deploy the database migrations to the hosted Supabase project before the app build that needs them; an app that reads a column the database does not have yet stops every online game from updating. Pending: migration `20261029000000` (the `stand_in` column on `match_event`, #611) must be deployed before any app build from #611 onwards (#616). Pending: migration `20261229000000` (the limit of online games) must be deployed before the server functions that call it, and those before the app build that explains its refusals. Pending: migration `20261230000000` (a buyer's kept replays) must be deployed before the `replay`, `expire-replays` and `delete-account` functions, which call it, and those before the app build that lists the kept replays. Pending: migration `20261231010000` (the timed jobs' own secret) must be deployed before the server functions, with `SWEEP_SECRET` set for the functions and the same value as the Vault secret `sweep_secret`; until all three are in place no timed job runs. The project needs `20261231000000` (the server's access to its tables) before anything online works.

### Releasing a rules change

Every game records its ruleset id, and the id changes by itself when a card's effect, a shipped setup or the engine's play changes (`docs/architecture.md`, Decisions 1 and 4). Nobody writes an id by hand, and changing only words (names, card text, history, art) keeps it. If the golden test `engineVersion` fails after an intended rules change, put the value it prints into `packages/engine/src/engineVersion.ts`; in any other change, that failure is a bug.

- **A merge to `main` updates only the preview app.** No workflow deploys the server, so a merge never touches an online match.
- **Batches may merge one at a time.** Each batch with a changed effect gets a new id, and that needs no extra step.
- **Unfinished games against the AI:** one saved on a device before the new id cannot be continued. The app says so and keeps the save until the player removes it or starts a new game.

**Deploying the server with a new ruleset id.** Until v1 the server knows one ruleset at a time, so online matches on the old one cannot go on. Ending them belongs to this deploy, by hand, never to a merge. `packages/server/scripts/end-old-matches.mjs` counts them, and ends them only when told exactly which and how many. Every match it ends has no winner and rates nobody, and both players read "Game voided: the rules changed, so this game could not go on".

1. **Take one commit.** Check out the commit being deployed, run `pnpm install --frozen-lockfile`, and take every step from there. The published app must already know this ending: any build from #1106 step 3g onwards does; an older one would call it a draw.
2. **Count.** Set `SUPABASE_URL` and `SUPABASE_SECRET_KEY` for the hosted project in the terminal, never in a file in the repository (an older project has `SUPABASE_SERVICE_ROLE_KEY` instead; clear any `API_URL`, `SERVICE_ROLE_KEY` or `SECRET_KEY` left from the local stack, since the tool refuses a mix), and run `node packages/server/scripts/end-old-matches.mjs`. It prints the project it reads and the number of active matches on each ruleset id, and changes nothing.
3. **Warn the owner before any live match is ended.** Tell them how many matches would end, that each ends with no winner and no rating change, that the number can still rise until step 5 is done, and that it cannot be undone. Go on only with their yes, in their own words. When the count is 0 there is nothing to ask yet.
4. **See what would change.** `node tools/deploy-server.mjs --project <project ref>` names the project and the commit, builds the functions and lists the migrations waiting. It changes nothing, and refuses a checkout with uncommitted changes. Sign in first with `pnpm exec supabase login`, from `packages/server`.
5. **Deploy the migrations, then the functions** (see "Release order" above): the same command with `--deploy` at its end. It always builds the functions first, since a checkout does not refresh their built files and the old rules could be deployed. From here on, moves in the old matches are refused and new matches use the new rules, so do step 6 right away.
6. **Count again, always, then end the old matches.** Count twice, a minute apart: a match can start on the old rules until step 5 is done, even after a count of 0. If more matches would end than the owner said yes to, ask again first. If an old id's number rises between the two, the old functions are still running: stop, and end nothing. Then, for each old id: `node packages/server/scripts/end-old-matches.mjs --end <ruleset id> --expect <number>`. It refuses the checkout's own id, and a number other than the one it finds. Count once more, and finish only when no match is on an old id.
7. Deploy the app.

## Long test runs wait until the rules are locked in

Temporary rule (owner, 15 Dec 2026): long test runs tell us little while the rules and mechanics still change, so they wait. It ends when the owner says the rules and mechanics are locked in. Read this before choosing what to test.

- **Deferred:** soaks, mass playtests, and long fuzz or balance runs. That means hundreds of played or simulated games or more, or anything that takes hours.
- **Still done:** a small playtest, or a few seeded games, to confirm that a change works.
- **Unchanged:** the unit tests, the end-to-end tests, `pnpm gate`, `pnpm fuzz:quick`, and everything CI already runs by itself, its fuzz included. "Hundreds" counts games, not unit tests.

When a task or document asks for a longer run, skip that run, say so in the summary, and keep the request listed as "Deferred: long run" with a link here. Don't replace its evidence with a guess: a number that needs the run stays open.

## Device testing and playtesting

The preview build is the shared test bed for you, Gemini and your friends. Automated tests cover rules and layout; people cover feel, clarity and fun.

**Your devices**

- **Android and iPhone**: open the preview in the browser when a pull request changed something visible. iPhone Safari is the strictest browser you'll ship on, so treat it as the reference.
- **Mac**: desktop browser testing now. Later it can build the iOS app with Xcode, which removes the cloud Mac service the architecture doc planned. Check that your Mac can run the latest Xcode before build phase 8; if it can't, fall back to a cloud build service.
- No Steam Deck: use Steam Playtest with a friend who has one, and Linux checks in CI, when the Steam phase comes.

**Playtesting with friends**

- **Start in build phase 3**, when a 25-card game against the AI runs on phones. Online games between friends come in phase 4.
- **Friends tell you; you add it to the inbox.** Friends tell you what was confusing and what was fun, with the match ID (shown in the game menu) and the device, and you add their notes to the private Terminal Dusk inbox page. The Notion Playtest feedback database and its form are retired (owner, 11 Dec 2026). Never ask friends for code-level detail.
- **Triage** happens at intake: feedback you add to the Terminal Dusk inbox page becomes `ready` issues for bugs and `blocked` issues, with numbered options and a recommendation, for design questions.
- **Every bug report with a match ID becomes a regression test.** Claude rebuilds the game from its move log and keeps it as a golden replay, so the same bug can't return unnoticed.
- **Scripted sessions before big changes.** For a new era or a rules change, give friends one specific goal ("try to win as LIO using only ops"). Focused tests find more than open play.

**Balance data.** Once AI-vs-AI games and online games run, results by side are recorded automatically. Review them monthly in a design session (what is already recorded, with no large runs made for it while "Long test runs wait" above applies); balance changes then go through the normal design and promotion steps.

## Art and audio pipeline

Use placeholders until the cards stop changing, then produce AI art and audio through one repeatable pipeline with a written style guide. Generating final art early wastes effort on cards that will be cut or reworded.

**Until build phase 5: placeholders.** Claude builds clean card frames, icons and map styling in SVG and CSS. They cost nothing, stay readable on phones, and are swapped out by changing the asset manifest, not the code.

**Style guide first.** Already decided, in `docs/design/art-direction.md`: the world map is real geography from public-domain data, and each era has its own theme on the board, frames, menus, decks and tracks. The style guide works inside that. The look of the card pictures is picked: Quiet Canvas, a dark, realistic oil painting (owner, 24 Dec 2026), in `docs/design/card-art-style-guide.md`. It must stay readable at phone size. Two hard rules:

- **No likenesses of real people.** Illustrate events through places, objects, symbols, documents and crowds without identifiable faces. This keeps you clear of the store and likeness risks in the architecture review, and image tools often refuse real people anyway.
- **No imitation of the original game's look**, its card frames or its map.

**Images**

1. **Choose the tool with a bake-off.** When you write the style guide, generate the same 5 cards in Gemini (Nano Banana, included in Google AI Pro) and in one alternative, such as ChatGPT's image model or Midjourney. Judge how well each tool keeps the set consistent, not which made the single best image. Switching tools after 50 cards breaks the look of the set, so treat this choice as permanent.
2. A Claude skill (`art-prompts`) writes one prompt per card from its data, its historical note and the style guide, in batches.
3. You generate each image, giving the tool 3–5 approved style-guide cards as reference images (Nano Banana 2.1 accepts up to 14). Pick the best variant and drop it into `assets/inbox/`. Picking is the one step worth keeping human.
4. A script resizes and converts images for phone and desktop, and records each one in `assets/manifest.json`: tool, prompt, date, and that you approved it.

**Rules for every illustration**

- **No text in the art.** The game draws card names and rules in HTML. Text baked into an image can't be edited or corrected, and it blurs on phones.
- **One colour treatment, applied in code.** A light, limited-palette filter over every illustration makes images from slightly different generations look like one set, and makes the files smaller. It must keep the blue or red accent that shows a card's side, so not a duotone.
- **Illustrations and key art only.** The map, icons and card frames stay as SVG built in code, so they stay sharp and easy to change.
- **Turn off Gemini's visible watermark** in its settings (offered since August 2026, except where local law requires a visible mark). The invisible SynthID watermark always remains; it's harmless and fits the Steam disclosure.

**Music.** Lyria 3 Pro in the Gemini app makes tracks up to three minutes for paid subscribers, and every output carries Google's SynthID watermark. Google's terms for commercial use of those tracks in a paid game weren't confirmed; check them before you ship any. Plan on a handful of tracks: menu, one per era, and victory and defeat stings.

**Sound effects.** Use CC0 libraries (no attribution, commercial use allowed), checking each file's licence and recording it in the manifest. An AI sound-effect tool can fill gaps later within your budget.

**Disclosure.** Steam's AI disclosure, updated in January 2026, covers AI-generated content players see or hear — art, audio, text — but not AI coding tools. The manifest makes that disclosure, and the matching notes for other stores, a five-minute job.

**One caveat.** Purely AI-generated images generally can't be copyrighted in the US, so others could reuse your card art. Consider having your logo and key store art touched up or made by a person.
