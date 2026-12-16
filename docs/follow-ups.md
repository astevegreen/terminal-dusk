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
here). Whoever next finds agy answering runs `node tools/gemini-audit.mjs pr <n>` for each, opens one fix pull
request for any blockers, and deletes the numbers here.

None owed (all 71 ran on 15 Dec 2026).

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
- The era scoring cap (#1096, `scoring.maxMove`) has no screen or log line of its own: a region that scores while
  the cap holds shows its points but no track move, and the scoring walk (`packages/app/src/game/scoringWalk.ts`,
  `scoringBatch`) can give Quantum Computing's move to the last region when that region's own move was capped away.
  Say "capped at 10" in the walk and the log. The balance tool's `--numbers` file can't set the cap either
  (`tools/balance/numbers.mjs`, `scoringProblem`). [11 Dec 2026, #1096]
- The player-facing Resilient institutions text still says any 1 from LIO's own deck is set aside
  (`packages/content/tutorial/first-game.json:559` and `:571`, the "redraw a 1" label in
  `packages/app/src/game/abilities.tsx:16`); it leaves out the crisis draw and, since #1201, a draw whose 1 is
  LIO's best result. [13 Dec 2026, reviewer on #1201]

## App, host and server

- A side excused from Credibility gets no log line (#1140, #1152). The record that says why (`credibilityTurn`) is reset
  before the app sees the next frame and the app may not compare frames, so it needs an engine event at the turn's end
  (a `credibilityExcused` event, with its `eventPresentation.ts` entry in the same pull request).
  [12 Dec 2026, #1152: the counter and the tutorial line are done]
- The Electron and Capacitor shells, once built, need their own content security policy (a meta tag, or Electron's
  session headers): they never read the web build's `_headers` (`packages/app/securityHeaders.ts`). [10 Dec 2026,
  client and shells review]
- The pay page's policy (`payPolicy` in `packages/app/securityHeaders.ts`) is checked only with Paddle's script stood
  in for; run one sandbox checkout on the preview once Paddle's sandbox is set up (#717) and widen it only by what
  the browser reports refused. [10 Dec 2026, client and shells review]

- On an intervention the Contingency draw card (`packages/app/src/game/contingencyDraw.tsx`, #907) and the country's
  "Draw N" chip (`countryFx`, #903) show the same draw one after the other; one presentation could serve both.
  [4 Dec 2026, builder's note on #907]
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
- A tutorial player can hit a Credibility gap at the end of turn 1, before chapter 5 explains it
  (`packages/content/tutorial/first-game.json`): the tutorial may need a hint there. LIO can also have a gap at the end of turn 3. [11 Dec 2026, #1074; 13 Dec 2026, W27 sweep]
- Decided, no engine change: a game with no map has no era in its frame (`packages/engine/src/createGame.ts:84-92`
  sets it only with a map), and the app hides the "Era not shown yet" line (status bar and Details panel) instead of
  showing it; the rules and goldens do not change. Owner, 1 Dec 2026: "I approve all the recommendations from the
  decisions for owner." Delete this bullet when the engine ever sets an era without a map. [27 Nov 2026, #669]
- `migrations/graphql.test.ts` only proves "no data" while the pg_graphql extension is off (as on the stack today); if the extension is ever enabled, add a function (RPC) field to its query and mutation and make it fail while the extension is unexpectedly on. [11 Dec 2026, #1057]
- The tutorial coach's `placeClear` (`packages/app/src/tutorial/coachAvoid.ts`) rescans an 8 px grid whenever a pan or zoom
  moves a glowing box; on a QHD screen with many glowing countries it may stutter while zooming. Measure, and if so
  search coarser or only when the view settles. [11 Dec 2026, #1081]
- Chapter 4's "such as {interveneExample:lio}" keeps "Crimea" when no stability-2 country is open to intervene in
  (`livePoints.ts`); a rare case that still names a country the learner cannot pick. [11 Dec 2026, #1080]
- `VsAiScreen`'s `ending` prop is used only by `screenTheme.test.tsx` since the tutorial's offer moved into the Game over
  panel (#1084); drop it with that test's use. [11 Dec 2026]
- `src/vsAi/workerAi.test.ts` has a lint error (`sonarjs/public-static-readonly`) on main. [11 Dec 2026]
- After "Play as LIO/SAE" (`src/vsAi/VsAiScreen.tsx` SidePicker), focus waits on the page until the first frame
  draws the game screen: 967 ms with the CPU slowed 4x and four games at once, over focusWatch's 500 ms (never seen on
  CI). Give the keyboard a place while the game starts. [11 Dec 2026, throttled runs of `keyboard.e2e.ts:173`]
- A both-sides secret Yes/No (Kyoto Protocol, e1-neu-008) once took the player's tap but neither took nor refused the
  answer, so `regionLabels.e2e.ts:159` (unseeded) timed out; a rerun passed and 76 local games did not repeat it. Find
  the race in the answer path (`src/vsAi/session.ts` `answer`). [12 Dec 2026, PR #1134 CI e2e (5)]
  It flaked again on main (phone project, CI runs 49080117618 and 49090451731, 13 Dec): a second cause, since there the
  "Whole map" click was blocked by the decision banner's asking card. The test is unseeded; check both causes. [13 Dec 2026]
- At Instant move speed the lesson's "Log" step (Intervene chapter, "Both sides see every draw") is on screen for about
  30 ms: it lasts until the AI's next play, and the AI answers at once, so a player on Instant barely sees it. At
  Normal and slower speeds the move player holds it. Owner, 13 Dec 2026: hold it a beat at Instant too
  (`packages/host/src/tutorial/runner.ts`, `src/tutorial/heldCoaching.ts`). [12 Dec 2026, #1146]
- `tools/unmatched-receipts.mjs` says "Nothing was changed" when a waiting order already has its copy, though the grant
  does clear it from the list (as `docs/owner-prep/paddle-sandbox.md` says). Reword it, and test the case. [15 Dec
  2026, agy on #1208]

## Tests and tooling

- No fuzz driver sends a stand-in answer (`standIn: true`), so the stand-in branch of the Credibility invariant
  (`tests/fuzz/credibilityChecks.ts`, `recordAfter`) and "nothing is excused during the opening" never run in fuzz;
  only the unit tests cover them (`packages/engine/src/credibilityExcuses.test.ts`,
  `packages/host/src/hostStandIn.opening.test.ts`). A driver that marks some answers as the host's would reach it.
  [12 Dec 2026, #1140 reviewer]
- Two unit tests replay the same games: `packages/app/src/transport/rehearsal.test.ts` plays one seeded game three
  times (~2.6 s) and `packages/ai/src/techPowers.test.ts` plays 21 games of which only 16 differ (~1.3 s). Share
  each game once; about 4 s of CPU, off the critical path. [11 Dec 2026, #1043]
- `tools/balance/tiers.test.mjs` "Medium as SAE causes no crisis": it counts forced crises too (a hand where every
  pick scores as a crisis, e.g. the rival's Desert Storm card at Escalation 4), so it only holds on lucky seeds;
  count only the crises Medium could have avoided. [11 Dec 2026, CI on #1117]
- `packages/ai/src/interventionOdds.ts` copies the Escalation maximum and the tech-step +1 instead of sharing them
  with Medium's scoring (`safety.ts`, `medium.ts`). [11 Dec 2026, reviewer on #1117]
- The whole-game e2e specs (`laterEras`, `replayEras`, `eraStop`, `keyboard`, `mapPicking`, `regionHeader`) are
  pinned to seeds that any AI change reshuffles; #1117 re-picked six. [11 Dec 2026, #1117]

- `tools/hooks/hookspath-ask.test.mjs:513`: the "finishes fast: heredocs" tests allow 1000 ms, and took 1.4-2.6 s in
  two local `pnpm gate` runs on a docs-only branch while passing alone (562/562). Measure the hook's own work, not
  wall time under the gate's parallel load. [11 Dec 2026, notion-inbox PR's gate]
- `packages/app/src/testMode/testPlays.dom.test.tsx:65`: the two tests that look for the "Real game vs Medium AI, 3
  plays" button wait a single tick for the lazily loaded Test mode screen, which took about 490 ms on this PC. They
  failed in a local `pnpm gate` on code that had passed in CI, and passed when given 3 s. Wait for the button
  (`findByRole`) instead. [11 Dec 2026, #1075's Sonar push]

- `tools/gemini-audit.mjs` has no mode to audit several merged pull requests in one agy call, so the "agy audit owed"
  list is worked through with one `pr <n>` call each. An `owed <n...>` mode would spend one call. [4 Dec 2026,
  pipeline speedups item E]
- `tools/gates/e2e-durations.json` is recorded by hand (`node tools/gates/e2e-shards.mjs --record <dir>...` from CI
  job logs); re-record when a shard drifts past a minute from the others. [4 Dec 2026, pipeline speedups item B]
- The balance tool's score summary (`tools/balance/score-stats.mjs`) does not count what an era scoring's cap
  (`maxMove`, #1112) held back, so its "points add up" tests take the cap off; count the held-back steps too.
  [12 Dec 2026, #1105 evidence; the Credibility part of the old bullet is done]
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
- Agents comment as astevegreen while greenbeanbot is suspended, so after the bot returns a `Blocked:` comment an
  agent posted as the owner can read as the owner's answer (`tools/sprint/rules.mjs:205` `ownerAnswer`): check blocked
  issues then, or mark agent comments so the queue stops relying on the author (7 Nov 2026, review of #540).
- `tools/gates/test-count.mjs:155-160` `heldByOwner` trusts a `held` label added by astevegreen, which agents now add
  too while gh is signed in as the owner, so a PR an agent held may drop tests (7 Nov 2026, review of #540).
- The two sister repos' copies of `tools/gemini/gemini-api.mjs` still lack the TLS handshake limit this repo's
  `postApi` gained in #608 (a tunnel that opens but carries nothing waits the full 10 minutes there); copy it, with
  its test in `gemini-proxy.test.mjs`, and the `PASS_ON` line in `tools/gemini/agy.mjs` that moves that reason on to
  the next model (tested in `agy-api.test.mjs`). [22 Nov 2026, Gemini API tunnel fix review]
- `packages/engine/src/views.property.test.ts` and `views.test.ts` overlap (both check what each viewer sees);
  consolidating them into one property suite with a few named examples would cut duplicate cases. The test-count
  gate (`tools/gates/test-count.mjs`) fails a PR with fewer tests than its base unless the owner labels it `held`,
  so the merge needs the owner's label. [6 Nov 2026, test-suite audit; 30 Nov 2026, parked overnight]
- Planned: move the type check to TypeScript 7 (Microsoft's native compiler). Measured 6 Nov 2026: all six packages
  pass with no errors and the type check drops from 19.4s to 3.4s. It stays on 6.0 for now because typescript-eslint
  and `tools/gates/boundaries.mjs` need the compiler API that 7.0 lacks (`pnpm-workspace.yaml` catalog note).
  TypeScript 7.1 brings that API (beta 20 Oct 2026; stable reported for late November 2026). Once 7.1 is stable,
  check whether typescript-eslint supports it: if it does, move everything to 7.1 in one step; if not, run 7.x for
  `typecheck` only, beside 6.0 for lint and the boundary check. The Rust port tsrs was looked at and skipped: it
  is experimental and would save under a second here. [6 Nov 2026, owner's research request]
- Planned, after the TypeScript 7 move: replace ESLint with Oxlint (Rust; `oxlint` 1.92, stable since mid-2025).
  Measured 6 Nov 2026 on its default rules: about 0.1s for `packages/` and `tests/`, against 10.9s for
  `pnpm -r run lint` today. Its type-aware rules need TypeScript 7 (`oxlint-tsgolint`). `npx @oxlint/migrate`
  converts `eslint.config.js`; custom rules would need its JS plugins, still alpha; the output formatter
  `tools/eslint-formatter.mjs` and the gate's failure filter would need checking. [6 Nov 2026, owner's research request]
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
- Past 350 lines on main (15a0de3), outside `tools/sprint`, `tools/hooks` and `tools/gates`: `tools/gemini/agy.mjs`
  (402), `tools/gemini/agy.test.mjs` (401) and `tools/gemini-audit.mjs` (390). Split each by what it covers when
  next touched. [1 Dec 2026, overnight audit rotation]

- The pre-push check (`tools/gates/push-check.mjs`) starts every check at once (one Vitest run per changed package; `pnpm gate` runs them one at a time since measuring
  that faster: 90-146 s against 143-188 s), so time-limited tests may fail a push on a busy PC; a branch of several hundred changed files would pass Windows' command-line limit; and with several
  refs in one push only the last is checked (`tools/git-hooks/pre-push`). [8 Dec 2026, reviewer on system review #4]
- `pnpm gate` lints changed `tools/` scripts, but `pnpm verify` (CI, nightly) still does not lint `tools/`: four files
  carry older findings (`tools/gemini/rails.test.mjs`, `tools/hooks/bash-guard.mjs` (7), `tools/hooks/gate.mjs`,
  `tools/unmatched-receipts.test.mjs`). Fix them (hooks are owner-asked edits), then lint all of `tools/` under
  `--all`. [9 Dec 2026, gate improvements]
- The `test-count` job in `.github/workflows/ci.yml` (#956): the held-events fingerprint stops a PATH trick, but an
  install script with passwordless sudo could still replace `/usr/bin/sha256sum` or rewrite
  `tools/gates/test-count.mjs` on disk before the compare step runs; the comment at ci.yml lines ~136-139 claims a bit
  more than that. Run the compare from a checkout the install can't write, or verify the script's hash too.
  [9 Dec 2026, agy on #956]
- The fingerprint test in `tools/gates/workflows.test.mjs` (#956) does not check that `EVENTS_SHA256` comes from
  `steps.held.outputs`, nor that the compare uses `/usr/bin/sha256sum`. [9 Dec 2026, agy on #956]
- The `db` job's port reservation (#956) only keeps new temporary ports out of 44320-44329; a port a runner already
  holds can still collide, so the flake may be rarer, not gone. Add one retry of `supabase start` if it recurs.
  [9 Dec 2026, agy on #956]
- The `e2e` job's "Install Chromium" step (`.github/workflows/ci.yml`, 6-minute limit from #956) timed out on
  #980, #982, #983 and #988 on 9 Dec 2026 and failed a shard each time; a rerun passed. The browser is cached, so
  the time likely goes to `--with-deps` installing system libraries from apt. Retry the step once on time-out, or
  install the libraries in a step that does not share the limit. [9 Dec 2026, orchestrator day run] It recurred on
  10 Dec 2026 in e2e (4) on #1026, #1037, #1047 and #1049, this time as apt's "no installation candidate" for a font
  package; a rerun passed. A retry in that step needs the owner, because it is a workflow file. [10 Dec 2026,
  orchestrator day run]
- main's `db` job (run 48559802496, 10 Dec 2026) failed on a Docker registry "Rate exceeded" error and a port binding:
  an infrastructure fault that passed on the next run. [10 Dec 2026, orchestrator day run]
- The `e2e` job's Actions cache (#956) is the first in this repo, and a pull request can write a cache for its own
  scope. Add a comment in ci.yml against caching any gate input that way. [9 Dec 2026, agy on #956]
- The game screen has no heading at all (no h1), which a screen reader's heading list shows empty; a hidden title
  would be new text for the owner to word. [10 Dec 2026, #1041]
- `packages/app/e2e/focusWatch.ts` proves focus never waits on the page, but not that each focused control shows its
  focus ring and has a name; extend the watcher to record both and assert them in `keyboard.e2e.ts`. [10 Dec 2026, #1041]
- No unit test pins that the home menu, and focus on the pressed entry, stay up while a screen not yet fetched loads
  (`startTransition` in `packages/app/src/App.tsx`, Home's `onPick`); every App test preloads the screens first. Render
  App before `preloadScreens`, press an entry, check the menu, then load and check the screen. [10 Dec 2026, reviewer
  on #1041]
- No leak test plays a game resumed with Continue game (#1009): `packages/app/src/vsAi/session.seedPath.leaks.test.ts`
  follows the seed through a new AI game only; add a resumed game to it. [11 Dec 2026, reviewer on #1060]
- The "event first or points first" question is asked even when the tech race is closed to the side (it already tried this turn,
  or holds Quantum Computing), where the order changes nothing; the UI cannot tell (hard rule 2), so the engine would have
  to skip the question. `packages/engine/src/play.ts:69`. [11 Dec 2026, #1083]
- With the card in play open and "Intervene" tapped, the thin banner still says only "spend all N points on one action": no hint
  tells where the countries are, on the map or in the List (the hint shows only when no card in play is shown).
  `packages/app/src/promptChoices.tsx` (CountryHint). [11 Dec 2026, #1093]
- The replay screen's step controls (`.replay-controls`, drawn in `.game-bottom` above the hand strip) are not among the
  covers that put a zoomed-in plaque aside, and no e2e covers plaques on the replay screen.
  `packages/app/src/game/map/coverPlaques.ts` (SCREEN_COVERS). [11 Dec 2026, reviewer on #1034]
- `watchCovers` finds the strips it watches for size changes once, when it starts; one that appears later is not watched
  (the view's next move still re-checks). `packages/app/src/game/map/coverPlaques.ts`. [11 Dec 2026, reviewer on #1034]
- On a large screen (1200 px and up) the words under the hand strip's Discard and Removed buttons touch the buttons' edges
  and each other (`packages/app/src/game/piles.css`, `.game .strip-pile` has `padding: 0`; #1126's title says "pile words
  get room", but it dropped the padding it tried). Padding them costs 16 px of
  strip width, which `largeScreen.e2e.ts` (8 px spare for card names at 1280x800) does not allow; give the strip room
  first, then pad. [11 Dec 2026, #1034 sweep]
- `footRoom` (map/footRoom.ts, the zoom's room above the lasting chips and the card in play's tab) has no unit test, and no e2e
  shows the chips and the folded tab together on a large screen. [11 Dec 2026, reviewer on #1038]
- `replayEras.e2e.ts` on the 1280x800 project reported "Turn your phone sideways to play" cut by 2 px (newsDesk, dashboard) on
  main too, before #1038; check whether CI sees it. [11 Dec 2026, #1038]
- Test mode's Home skips the confirm that the game menu's Home asks for (`packages/app/src/testMode/`). [13 Dec 2026, W27 sweep]
- The playing screen's card in play (`packages/app/src/game/playedCard.tsx:163`) has `role="dialog"`; check that it behaves as one (a name, focus, Escape) or give it a role that fits. [13 Dec 2026, W27 sweep]
- The capped total (`scoring.maxMove`, #1096) may count a Quantum Computing push when a region's score ends the game exactly at the cap; check the edge in `packages/engine/src/scoring.ts` and the walk. [13 Dec 2026, W27 sweep]
- `packages/app/src/vsAi/session.ts` (`save`): `saved.then(...)` has no rejection handler, so a rejected save is an unhandled rejection and `saveRefused` is never set. [13 Dec 2026, W27 sweep]
- The `OnlineSetup` screen's prop path (the values it receives from its parent) is untested; only the default path is. [13 Dec 2026, W27 sweep]
- The watch screen shows no notice when its connection is lost; a spectator sees a frozen game. [13 Dec 2026, W27 sweep]
- The invite trigger's revoke (an invite withdrawn before it is taken) is untested in `packages/server`'s SQL tests. [13 Dec 2026, W27 sweep]
- Nothing tests that a game against the AI and the tutorial lack Resign in the game menu. [13 Dec 2026, W27 sweep]
- The Mailpit stack test needs the hook secret of the functions the stack serves, and does not say so when it is
  missing. [13 Dec 2026, W27 sweep]
- Sign-in and token requests (`transport/emailAuth.ts`, `AuthEndpoint.fetch`) still have no time-out; wrap them with `withTimeout` as the game and lobby requests now are. [12 Dec 2026, reviewer on #1163]
- Nothing tests `keepWaiting` (`packages/server/src/queueAlerts.ts`, used by `submit.ts`; from #1170). [13 Dec 2026, W27 sweep]
- A build check that `main.js` holds no inlined picture (#1150): a picture under the inline limit would grow the first download. [13 Dec 2026, W27 sweep]
- The e2e helpers in `packages/app/e2e/answer.ts` no longer stop early on answer codes without a prefix. [13 Dec 2026, W27 sweep]
- `RankedScreen.dom` "opens the game against the AI from the ranked screen" fails locally on this PC but passes in CI. [13 Dec 2026, W27 sweep]
- The `homeBoxCentre` e2e at 2560x1440 timed out once on `mouse.wheel`; it passed on a rerun. [13 Dec 2026, W27 sweep]
- Medium scores a realignment (`packages/ai/src/medium.ts`, `scoredAnswers`) on one guessed draw, as it scored an
  intervention before #1164, so its pick between realigning and intervening can still turn on the guess; weigh the
  draws as `drawnValue` does. A card in play that draws a Contingency number after the action does the same.
  [12 Dec 2026, #1164 test]
- Medium as SAE played `e1-lio-006` (its event spends LIO 3 points, then raises Escalation) for points, event after,
  then intervened (Escalation 3 to 4); in the event LIO intervened in a battleground and the card's raise put SAE in
  crisis (tiers-sae-3, six-region game 2, on #1162). Main's Medium picks the same at each step; check whether
  `safetyScore` (`packages/ai/src/safety.ts`) counts the rival's spend inside such an event. [12 Dec 2026, #1172 tiers test]
- No test in `tools/hooks/settings.test.mjs` names the Notion rules of `.claude/settings.json`: the narrow allows (#1115)
  and the four delete rules under `deny` (#1212). [15 Dec 2026, agy on both]
- `.claude/skills/night-shift/SKILL.md`, section 0 step 2, files a design pick from the inbox as a `blocked` issue
  without the `Blocked: Design question:` comment that lets the owner's answer reopen it (`tools/sprint/rules.mjs`,
  `ownerAnswer`); `docs/day-shift.md` now says to add it, posted as the bot, so say the same there. [15 Dec 2026, agy on #1113]
- CI's `db` job can still fail to start the stack with "failed to bind host port 0.0.0.0:44324 ... address already in
  use": reserving 44320-44329 (`.github/workflows/ci.yml`) does not free a port the runner took before that step.
  Reserve them as the job's first step, or free the port's holder before the start. [15 Dec 2026, #1213's `db` job]
- `packages/app/e2e/keyboard.e2e.ts` ("play it to Game over") was flaky in CI at both sizes in one run: "Tab never
  reached the "Continue" button" of the lead cards panel (`answerByKeyboard`), passing on the retry. Not reproduced in
  84 local games, 16 of them with the CPU slowed 6x; the games have no fixed seed. Unproven idea: the panel clears
  itself at the next decision while the test still tabs. Next time, read the run's `error-context.md`. [15 Dec 2026,
  #1213's `e2e (4)`]
- `packages/app/e2e/regionLabels.e2e.ts:185` was flaky on the phone size: the waiting decision's answer card lay over
  the map's "Whole map" button, so the click waited 30 s. Check whether a player on a phone can be blocked the same way,
  then fix the layout or end the test's loop on no open decision. [15 Dec 2026, main's run of #1210]
