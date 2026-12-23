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

## Rules engine and content

- The score track starts even again (`packages/content/scenarios/six-region-map.json`, track `start: 0`; owner, 19
  Dec 2026: "If LIO is stronger we'll need to balance other aspects of the game to make it fair"). From the middle,
  Hard against Hard LIO won about 71% in Nov (#515). Measure the side split again with `node tools/balance/run.mjs
--scenario six-region --lio-tier hard --sae-tier hard`, and if LIO leads, bring the owner options that change other
  numbers (stabilities, region amounts, opening influence, cards), never the start. Deferred: long run.
  [19 Dec 2026, even start]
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

- The Close button in a Contingency deck's list (`.deck-close`, `packages/app/src/game/contingencyStacks.css`) is the
  browser's plain white button, not the era's. [23 Dec 2026, screenshots for playtest round 3]
- The rival's move gets no summary line when its lead card's event runs straight on from the player's own last action
  (4 of 23 rival moves in three filmed games): with no `cardPlayed` event, `moveSummary.ts` can't tell it from the
  event of a rival card the player played. The same when the rival plays one of the player's cards with its event
  first: the player's spending starts the move. The events still play one at a time. [23 Dec 2026, playtest round 3]
- When the player's own lead card is a rival's card whose event gives the player points, the banner sums up the rival's
  part ("SAE played for 2 points: …") while the player spends theirs (`moveActor.ts`, `ownPlayAfter`): no event marks
  where one lead card ends and the next starts. [23 Dec 2026, reviewer, playtest round 3]
- On a very wide window (such as 2560x1080) the map tools become a side block, so the rival's move summary may lie over
  countries in the map's top right corner (`lastingChips.css`, `.move-notes` from 1200 px). Read in the code, not
  seen. [23 Dec 2026, architect, playtest round 3]
- On a phone, a yes/no's card whose answers have their own lines lies over the map tools' "Whole map" while the lasting
  chips' row is up, so the button can't be tapped until the question is answered. It is so on main as well (seed 6's
  Easy game, "Fund the reformers?"). Without the chips' row, the same tall card hides most of the rival's move summary. With several
  long chips the summary beside them can also wrap them to a second line, which moves the tools down (by arithmetic).
  `closedRegion` in `e2e/states/era1Route.ts` steps round it; drop that when fixed. [23 Dec 2026, #1252]
- CI's unit tests failed once with "window is not defined" from React's scheduler: a test leaves React work queued when
  its page is torn down. Not reproduced in two full local runs. First suspect: the 400-frame test in
  `lastingNotes.dom.test.tsx`, which renders and unmounts outside `act`. [23 Dec 2026, #1252]
- On a phone screen about 340 px tall (a browser with its bars showing), the summary of the rival's move under the map
  tools can lose its last lines, about 24 px, behind the folded card's tab or the answers when two of the tab, answers
  and chips show (`lastingChips.css`). Sending it to the chips' row there would fix it. By arithmetic, not seen.
  [23 Dec 2026, reviewer, #1252]
- When the lasting chips' row on a phone goes or comes (or the summary that shares it under a yes/no), the map changes
  height at once, so a quick second tap at Instant speed can land on a neighbouring country. A short guard on country
  picks after a height change, like `NOTES_TAP_GUARD_MS` for the notes, would close it. Read in the code, not seen.
  [23 Dec 2026, reviewer, playtest round 3]
- AI testers see a picture of a move's beats only when one is held a second or more
  (`packages/app/e2e/playtest/watching.ts`): the rival's quick beats (0.7 s) go by unseen, where a player would read
  them. Show the tester the lines that played since their last look. [23 Dec 2026, playtest round 3]
- Online, while an answer is being sent (`snapshot.answering`, `packages/app/src/online/OnlineGameView.tsx:121`) its
  question and buttons are gone and nothing says so: `waitingText` (`packages/app/src/game/turnCues.ts`) is null, as the
  player still counts as the side to move, so the thin banner shows the last log line, then nothing. Say there that the
  move is being sent. Both AI testers online noted it; one thought it was stuck and quit. [22 Dec 2026, playtest rounds,
  #1238]
- The question "the rival's event happens before or after your points?…" (`packages/app/src/cardPrompts.tsx`) wraps to
  a second line at 1280x800 in Linux's fonts and pushes the map down 16 px, while the thin banner is meant to stay on
  one line (`packages/app/src/actionPrompts.tsx:11`). Shorten it. [22 Dec 2026, #1248]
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
- `packages/app/src/online/OnlineScreen.props.test.tsx` checks only the props `OnlineScreen` hands to its flow; nothing
  renders the whole path down to `PlaySetup` inside `SetUpFlow`, which needs a signed-in game rig. [18 Dec 2026, #1219]
- On a wide screen, country boxes in East Asia and Europe are small and close together: a tester missed Taiwan twice,
  and three said the per-country numbers are tiny and carry no label (`packages/app/src/game/map/Marker.tsx:9`).
  [19 Dec 2026, playtest round 2, F3]
- The rival's moves go by as one summary line each (`packages/app/src/game/movePlayer/moveSummary.ts:67`): three
  testers didn't see SAE wipe out Pakistan or take Syria back, though the log had the full line. [19 Dec 2026,
  playtest round 2, F5]
- A country the rival controls costs 2 points per influence, but the map shows that only after the tap; a tester
  found out from a pop-up after clicking Cuba. [19 Dec 2026, playtest round 2, F11]
- The Full Game offer a locked entry opened keeps its buy button after the player has paid: `FullGameOffer` always draws
  `BuyButton` (`packages/app/src/tutorial/FullGameOffer.tsx:25`), whatever `desk.owned` or a pending purchase says, and
  its screen stays open once the game is owned. The account screen hides its own. [23 Dec 2026, playtest round 4]
- `migrations/graphql.test.ts` only proves "no data" while the pg_graphql extension is off (as on the stack today); if the extension is ever enabled, add a function (RPC) field to its query and mutation and make it fail while the extension is unexpectedly on. [11 Dec 2026, #1057]

## Tests and tooling

- `tools/tsc7.mjs` runs every type check but is no rail (`tools/gemini/rails.mjs`), nor a file whose change makes the
  gate check every package (`tools/gates/gate.mjs`), so an edit that switches type checks off would skip the rail
  audit; move it into `tools/gates/`. [22 Dec 2026, agy's late audit of #1217]
- `tools/git-hooks/pre-push` splits `ref=sha` at the first `=`, so a branch name holding `=` is not checked before a
  push (CI still checks it); split at the last one. [22 Dec 2026, agy's late audit of #1222]
- `tools/hooks/hookspath-ask.mjs` refuses any clone word holding `@` (its `EXPANDS` test), so an ordinary SSH clone
  (`git@github.com:o/r`) is refused, not asked; allow the `user@host:path` form and record it in the edge tests
  (a hooks edit: asks the owner). [18 Dec 2026, reviewer on #1231]
- `packages/app/src/game/scoringWalk.dom.test.tsx` is 394 lines, past the 350 limit; split it by behaviour (its cap
  tests already moved to `scoringWalkCap.dom.test.tsx`). [18 Dec 2026, #1232]
- `trackEndCause` in `tools/balance/play.mjs` names "region" when Quantum Computing's step ends the game right after a
  region the era cap fully swallowed (a move only when the worth comes back to the cap, with no scoringCapped event);
  telling them apart needs the region walk's running worth against the cap. Rare. [18 Dec 2026, reviewer on #1232]

- Re-run the free game's side balance after the Medium AI changes (W3, W6): at `da4a4844` LIO won 21.5% Medium v
  Medium and 25.7% Easy v Easy over 1,000 games each (`docs/proposals/intervention-review.md`, "Side balance"), and
  no balance run has measured the free game before. **Deferred: long run** (owner, 15 Dec 2026). [12 Dec 2026, #1105 runs]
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
  (`tools/gemini-audit.mjs`, `pinnedIssue`) stay undone in a cloud session, which is told so; the CCR routes the 403 names could
  do them. [27 Nov 2026, #665]
- In a cloud session the Gemini API fallback (#529) reviews an ordinary `pr <n>`, but three audits still can't
  run there: the rail audit (`tools/gemini/pr-plan.mjs`, `askOnce`), a diff too long to send whole and spec and repo
  audits (`tools/gemini/gemini-api.mjs`, `apiPrompt` and `apiFor`). Each is a choice the code comments explain; a PR
  touching a rail waits for a local run (`retry`), and a high-risk one gets a second reviewer. [7 Nov 2026, reviewer
  on #538]
