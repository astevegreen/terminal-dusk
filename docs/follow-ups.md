# Follow-ups

Known work that a session found outside its task. The list carries it forward, so session summaries stop repeating
it. Sessions add to it by day; night runs file follow-up issues instead. Moving an item into an issue deletes it here.

## How to use

- Grep this file before adding: an item already here gets nothing more.
- One item per bullet: what is wrong or missing, and where (`file:line`, an issue or pull request number), then
  the date found and how, in brackets.
- Finish an item: delete its bullet in the same commit.
- A design question goes to the owner as a question, not here.
- An item marked "Deferred: long run" stays listed but isn't started until the owner says the rules are locked in
  (`docs/workflow.md`, "Long test runs wait until the rules are locked in").

## agy audit owed

Pull requests that merged on the reviewer, CI and Sonar while agy couldn't answer (verdict `retry`, off the rail
paths: CLAUDE.md, Finishing, step 5; a night run lists them in the "Night shift log" for the day session to copy
here). Whoever next finds agy answering runs `node tools/gemini-audit.mjs owed <n...>` for them (one agy call, #1223),
opens one fix pull request for any blockers, and deletes the numbers here.

Owed, rail PRs merged while agy had no quota (owner, 18 Dec 2026: "Proceed without agy review and only for
sensitive/high-risk items flag them as owing agy review later but continue to push and merge."): #1217, #1222,
#1223, #1228, and this list's own PR.

## Rules engine and content

- The Hard AI wins 60% as LIO against Hard as SAE on the six-region map (60-38, 2 draws; `node tools/balance/run.mjs
--scenario six-region --lio-tier hard --sae-tier hard --games 50 --seed hh6r-<1..2>` at b9af85e), while Medium
  against Medium is 47%. Find what Hard does less well as SAE (`packages/ai/src/`), like #628 did for Unified
  command; the run's per-card tables and its tech race attempts (SAE 4, LIO 0 in 100 games) are a start.
  [27 Nov 2026, balance re-measure; owner kept the numbers]
  Decided, no AI change: #694 closed. Over 100 Hard games, LIO beat SAE 65-31-4. Owner, 1 Dec 2026: "I approve all
  the recommendations from the decisions for owner." Reopen only if a later measure shows Hard worse as SAE. Re-measured 10 Dec at e7c49a09: LIO 51-46-3 over 100 games, no runaway; see docs/proposals/hard-ai-sae.md.
  Any later measure: deferred, long run.
- Medium and Hard weigh Credibility since #1151, so the Numbers runs in `docs/proposals/credibility.md` (made with
  the unaware AI) are due a rerun. Owner, 13 Dec 2026: rerun them, and change no rule unless the numbers shift.
  **Deferred: long run** (owner, 15 Dec 2026). [12 Dec 2026, #1151]
- Card evidence still owed on #1106: the other 47 of 120 Hard v Hard games, and more cases for the rare cards and the
  four future cards. **Deferred: long run** (owner, 15 Dec 2026). [15 Dec 2026, W17]

## App, host and server

- The Electron and Capacitor shells, once built, need their own content security policy (a meta tag, or Electron's
  session headers): they never read the web build's `_headers` (`packages/app/securityHeaders.ts`). [10 Dec 2026,
  client and shells review]
- The pay page's policy (`payPolicy` in `packages/app/securityHeaders.ts`) is checked only with Paddle's script stood
  in for; run one sandbox checkout on the preview once Paddle's sandbox is set up (#717) and widen it only by what
  the browser reports refused. [10 Dec 2026, client and shells review]

- The card in play's folded tab (#775, `packages/app/src/game/playedCard.css`) lies over the map's bottom left
  corner, which only today's six-region layout leaves empty at Whole map; a new map (#479) must keep that corner clear
  (`e2e/cardFace.e2e.ts` `expectClearOf` fails if a country lands there). Zoomed views already keep clear of it
  (`mapControl.ts` `footRoom`). [30 Nov 2026, #775 architect decision]
- At the move speed Instant, and with reduced motion, events that arrive in one frame still start their sounds at the
  same instant (`packages/app/src/audio/useEventSounds.tsx` `playEventSounds`; at the other speeds each sounds as its
  beat starts, #885): once sound files exist, listen to a busy move and stagger or merge them. [27 Nov 2026, #645]
- While the rival's move plays, one Escape both skips the move and closes a drawer or details panel opened before
  it (`packages/app/src/game/movePlayer/MovePlayer.tsx`, its Escape handler, beside `drawerControl.ts`
  `dismissPanel`), as Escape already does during a scoring walk (`ScoringHold`): if players find it surprising, let
  the first Escape close the panel and the next skip the move. [3 Dec 2026, #885 review]
- Decided, no engine change: a game with no map has no era in its frame (`packages/engine/src/createGame.ts:84-92`
  sets it only with a map), and the app hides the "Era not shown yet" line (status bar and Details panel) instead of
  showing it; the rules and goldens do not change. Owner, 1 Dec 2026: "I approve all the recommendations from the
  decisions for owner." Delete this bullet when the engine ever sets an era without a map. [27 Nov 2026, #669]
- `tools/unmatched-receipts.mjs` says "Nothing was changed" when a waiting order already has its copy, though the grant
  does clear it from the list (as `docs/owner-prep/paddle-sandbox.md` says). Reword it, and test the case. [15 Dec
  2026, agy on #1208]
- `packages/app/src/online/OnlineScreen.props.test.tsx` checks only the props `OnlineScreen` hands to its flow; nothing
  renders the whole path down to `PlaySetup` inside `SetUpFlow`, which needs a signed-in game rig. [18 Dec 2026, #1219]
- `migrations/graphql.test.ts` only proves "no data" while the pg_graphql extension is off (as on the stack today); if the extension is ever enabled, add a function (RPC) field to its query and mutation and make it fail while the extension is unexpectedly on. [11 Dec 2026, #1057]

## Tests and tooling

- `tools/hooks/hookspath-ask.test.mjs:513`: the "finishes fast: heredocs" tests allow 1000 ms, and took 1.4-2.6 s in
  two local `pnpm gate` runs on a docs-only branch while passing alone (562/562). Measure the hook's own work, not
  wall time under the gate's parallel load. [11 Dec 2026, notion-inbox PR's gate]

- Re-run the free game's side balance after the Medium AI changes (W3, W6): at `da4a4844` LIO won 21.5% Medium v
  Medium and 25.7% Easy v Easy over 1,000 games each (`docs/proposals/intervention-review.md`, "Side balance"), and
  no balance run has measured the free game before. **Deferred: long run** (owner, 15 Dec 2026). [12 Dec 2026, #1105 runs]
- `tools/hooks/hookspath-ask.mjs` carries 7 sonarjs findings (4 regex-complexity, 2 super-linear regexes, 1
  cognitive-complexity) and its test 1 publicly-writable-directories, baselined in `eslint-suppressions.json`
  because the file is a byte-identical copy from Korean. Fix them in the root copy, port it to every repo, then
  `pnpm exec eslint . --prune-suppressions`. [28 Nov 2026, architect on the hookspath-ask port]
- `callAsks` in `tools/hooks/hookspath-ask.mjs` stops at any subcommand but `config`, so `git clone -c
core.hooks$X=…` with a key built from a variable does not ask. Fix it in the root copy with the findings above.
  [28 Nov 2026, agy on #758]
- SonarCloud flags three minor things in `tools/hooks/hookspath-ask.mjs`: `String.fromCharCode` twice (line 39,
  wants `fromCodePoint`) and a global regex at line 222 that `replaceAll` can do. Fix them in the root copy with
  the findings above. [30 Nov 2026, SonarCloud on #791]
- The type check runs on TypeScript 7.0.2 as `typescript7` (`tools/tsc7.mjs`, #1217); 7.1.2 is out but younger
  than the 7-day `minimumReleaseAge`: from 24 Dec 2026, move the `typescript7` catalog entry in `pnpm-workspace.yaml`
  to 7.1.x by hand (Dependabot skips `npm:` aliases, `tools/gates/dependabot.test.mjs`). Lint and
  `tools/gates/boundaries.mjs` stay on 6.0 until typescript-eslint accepts TypeScript 7 (8.76.0 refuses it); then
  move them and drop 6.0. [18 Dec 2026, #1217]
- Oxlint was measured against ESLint and stays out (#1217): 55 of the 228 SonarJS rules in use need type
  information Oxlint's alpha JS plugins can't give, it can't load `tools/eslint-formatter.mjs`, and its suppressions
  file is undocumented (ours: 125 files, 220 findings). Look again once Oxlint's plugins can use types.
  [6 Nov 2026, owner's research request; 18 Dec 2026, #1217]
- Watch after #1222 and #1227: the e2e shards still spread about 2 minutes (7.7-9.9 min on #1222's run) after
  re-recording `tools/gates/e2e-durations.json`, and the tutorial e2e at Instant now waits 6 x 2 s per lesson
  (#1227); re-record from several main runs (`node tools/gates/e2e-shards.mjs --record <dir>...`) if a shard drifts
  past a minute. If the "Install Chromium's system libraries" retry ever fails on dpkg's lock (a first try cut off
  mid-install), free the lock before the second try. [18 Dec 2026, #1222 reviewer]
- `heldByOwner` (`tools/gates/test-count.mjs`) and `tools/sprint/snapshot.mjs:41` now treat anything posted in the
  owner's name through a GitHub App as an agent's (#1222). If GitHub Mobile sets `performed_via_github_app`, the
  owner's own `held` label or answer from the phone won't count until repeated on the web; check one. [18 Dec 2026,
  #1222]
- `packages/engine/src/views.property.test.ts` and `views.test.ts` overlap (both check what each viewer sees);
  consolidating them into one property suite with a few named examples would cut duplicate cases. The test-count
  gate (`tools/gates/test-count.mjs`) fails a PR with fewer tests than its base unless the owner labels it `held`,
  so the merge needs the owner's label. [6 Nov 2026, test-suite audit; 30 Nov 2026, parked overnight]
- With no REST route, `gh pr ready` (`tools/sprint/moves.mjs:100`), `gh pr merge --auto` (`tools/sprint/moves.mjs:106`) and `gh issue pin`
  (`tools/gemini-audit.mjs:171`) stay undone in a cloud session, which is told so; the CCR routes the 403 names could
  do them. [27 Nov 2026, #665]
- In a cloud session the Gemini API fallback (#529) reviews an ordinary `pr <n>`, but three audits still end in
  verdict `retry` there: the rail audit (`tools/gemini-audit.mjs:260`), a diff too long to send whole
  (`tools/gemini/gemini-api.mjs:60`), and spec and repo audits (`gemini-api.mjs:66`). Each is a choice the code comments explain;
  a PR touching a rail waits for a local run. [7 Nov 2026, reviewer on #538]
- `checkGit` in `tools/hooks/bash-guard.mjs:186-199` never looks at `--delete`, `-d` or a `:branch` refspec, so the
  `git push … task/*`, `design/*` and `claude/*` allow rules in `.claude/settings.json` also let a session delete
  another remote branch unasked: have bash-guard ask about push deletions. [27 Nov 2026, reviewer on #720]

- `pnpm gate` lints changed `tools/` scripts, but `pnpm verify` (CI, nightly) still does not lint `tools/`: four files
  carry older findings (`tools/gemini/rails.test.mjs`, `tools/hooks/bash-guard.mjs` (7), `tools/hooks/gate.mjs`,
  `tools/unmatched-receipts.test.mjs`). Fix them (hooks are owner-asked edits), then lint all of `tools/` under
  `--all`. [9 Dec 2026, gate improvements]
- No test in `tools/hooks/settings.test.mjs` names the Notion rules of `.claude/settings.json`: the narrow allows (#1115)
  and the four delete rules under `deny` (#1212). [15 Dec 2026, agy on both]
