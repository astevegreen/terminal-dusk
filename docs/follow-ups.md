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

- The card faces say "gets 1 point to use" and "1 extra point each time it spends points this turn", but the Yes/No answer
  lines (`packages/app/src/answerLines.ts`), the log (`packages/app/src/eventPresentation.ts:265`) and the full rules
  text still say "spends 1 point on actions" and "each spend is worth 1 more". Draft the matching words for the owner
  first. [24 Dec 2026, plainer words on every card]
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

- Medium now and then takes a tech race attempt its own deck cannot win, with no rival's card in play, and so wastes
  its points: 3 of 626 menus in Easy's six-region games 1-60 (seeds 21, 29 and 54), and 3 of 595 before the tie rule
  of #1256. The one read closely (seed 69) was SAE's last play of the turn with Escalation at 5. Find what it fears from
  placing instead (`attemptValue`, `packages/ai/src/medium.ts`); the menus come from `techMenus` in `techRace.test.ts`,
  whose own test says "never" and holds only for its four games. [24 Dec 2026, #1256]

## App, host and server

- Three rare gaps are left in the summary of the rival's move (`moveActor.ts`, `ownPlayAfter`): a lead card's line names
  no card; when the rival's lead card runs straight into the player's and that one acts for the rival too, the two are
  summed together; and a lead card of the rival's that asks nobody anything, straight after the player's last action,
  gets no line. An engine event would close them, at the price of re-recorded goldens. [23 Dec 2026, architect]
- On a phone, a yes/no's card whose answers have their own lines lies over the map tools' "Whole map" while the lasting
  chips' row is up, so the button can't be tapped until the question is answered. It is so on main as well (seed 6's
  Easy game, "Fund the reformers?"). Without the chips' row, the same tall card hides most of the rival's move summary. With several
  long chips the summary beside them can also wrap them to a second line, which moves the tools down (by arithmetic).
  `closedRegion` in `e2e/states/era1Route.ts` steps round it; drop that when fixed. [23 Dec 2026, #1252]
- CI's unit tests failed once with "window is not defined" from React's scheduler: a test left React work queued when its
  page was torn down. Never reproduced; the first suspect, the 400-frame test in `lastingNotes.dom.test.tsx`, now waits
  for that work. Delete this if CI stays clean; look for another test that renders outside `act` if it comes back.
  [23 Dec 2026, #1252]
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
- While a revealed hand is on screen, Escape closes it before a tech race, number deck or explain panel open over it
  (`packages/app/src/game/revealPanel.tsx`, `onKey`): give way to those panels as it does to a drawer.
  [24 Dec 2026, tap to explain review]
- Decided, no engine change: a game with no map has no era in its frame (`packages/engine/src/createGame.ts:84-92`
  sets it only with a map), and the app hides the "Era not shown yet" line (status bar and Details panel) instead of
  showing it; the rules and goldens do not change. Owner, 1 Dec 2026: "I approve all the recommendations from the
  decisions for owner." Delete this bullet when the engine ever sets an era without a map. [27 Nov 2026, #669]
- `packages/app/src/online/OnlineScreen.props.test.tsx` checks only the props `OnlineScreen` hands to its flow; nothing
  renders the whole path down to `PlaySetup` inside `SetUpFlow`, which needs a signed-in game rig. [18 Dec 2026, #1219]
- After a payment the home screen says only "Looking for your new purchase…" while the Full Game is still locked and still
  for sale: say that the payment went through and nothing need be paid again (`packages/app/src/purchases/purchaseText.ts`,
  `ARRIVAL`). [23 Dec 2026, playtest round 5]
- A gift code refused with `alreadyOwned` leaves the menu locked: `redeemCode` (`packages/app/src/platform/webPurchases.ts`)
  throws before it reads again what the player owns, where the checkout reads it. [23 Dec 2026, playtest round 5]
- While Era 1's scoring walks, the top bar already says "Era 2: The Shock" when the scoring came with a move still playing
  (seen at turn 3 of 10; `ScoringWalk.tsx`, `ScoringHold`: the `era` prop is probably not held back as the frame is).
  [23 Dec 2026, playtest round 5]
- The draw beside a realigned country ("LIO 5 v SAE 2") is white on near-white (`packages/app/src/game/map/countryFx.css`).
  [23 Dec 2026, playtest round 5]
- The tap guard for notes that appear over the map remembers only the last change of height
  (`packages/app/src/game/map/notesWatch.ts`): two changes within 300 ms can let a stray tap through, or drop a good one.
  [24 Dec 2026, the recap of the rival's move]
- The coach panel: after "End coaching" its closing line stays up until OK is pressed
  (`packages/app/src/tutorial/TutorialCoach.tsx`). [23 Dec 2026, playtest round 5]
- Small wording and layout faults: "SAE lost 0 influence" after a realignment (`packages/app/src/eventPresentation.ts:108`);
  a tech race success "from 0 to -1" for LIO (`:254`); "LIO spent 4 points" before the player chose what on; the played
  card's header shows its printed points, not the points being spent; "Next region" moves as the scoring card's height
  changes; "Are you sure?" on leaving the tutorial doesn't say the game is lost (`packages/app/src/game/homeItem.tsx:17`).
  [23 Dec 2026, playtest round 5]
- A card played for points lists Tech race as a fourth button, which can push Place influence up a row and land where it
  was (`packages/app/src/game/handStrip.css:177` and `:210`); it goes at one tap, so two testers ran one by mistake. Keep
  each action's place fixed. [24 Dec 2026, playtest round 6]
- In the tutorial's turns 2 and 3 nothing shows both lead cards: the Lead cards panel is off whenever there is a coach
  (`withoutOpeningPanel` in `packages/app/src/vsAi/VsAiScreen.tsx`), though the coach explains the picks only in turn 1. A
  tester was "suddenly spending points" from another card. [24 Dec 2026, playtest round 6]
- A country out of reach for placing just dims: its box gives no reason, as it does for one that costs too much or is
  closed (`packages/app/src/game/choiceReasons.ts`). [24 Dec 2026, playtest round 6]
- More small wording and layout faults: Credibility can read "5 of 2" (`credibility` words, `packages/app/src/displayText.ts:153`);
  "4+ needs a draw of 4 or more" shows when no target is marked 4+ (`packages/app/src/promptChoices.tsx:105`); the Full Game
  offer says "plays on to 2025" when "1991 to 2027" was tapped (`FullGameOffer.tsx`); the gift code box is an unstyled
  white field (`packages/app/src/purchases/PurchaseControls.tsx`); at Fast, the rival's opening bid shows for one beat.
  [24 Dec 2026, playtest round 6]
- The Full Game offer (`FullGameOffer.tsx`) says the game is owned once it is, but its screen stays open, and between
  paying and the purchase arriving its buy button can be pressed again. [23 Dec 2026, playtest round 4]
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
