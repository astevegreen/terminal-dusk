# Follow-ups

Known work that a session found outside its task. The list carries it forward, so session summaries stop repeating
it. Sessions add to it by day; night runs file follow-up issues instead. Moving an item into an issue deletes it here.

## How to use

- Grep this file before adding: an item already here gets nothing more.
- One item per bullet: what is wrong or missing, and where (`file:line`, an issue or pull request number), then
  the date found and how, in brackets.
- Finish an item: delete its bullet in the same commit.
- A design question goes to the owner as a question, not here.

## agy audit owed

Pull requests that merged on the reviewer, CI and Sonar while agy couldn't answer (verdict `retry`, off the rail
paths: CLAUDE.md, Finishing, step 5; a night run lists them in the "Night shift log" for the day session to copy
here). Whoever next finds agy answering runs `node tools/gemini-audit.mjs pr <n>` for each, opens one fix pull
request for any blockers, and deletes the numbers here.

- (none)

## Rules engine and content

- The Hard AI wins 60% as LIO against Hard as SAE on the six-region map (60-38, 2 draws; `node tools/balance/run.mjs
--scenario six-region --lio-tier hard --sae-tier hard --games 50 --seed hh6r-<1..2>` at b9af85e), while Medium
  against Medium is 47%. Find what Hard does less well as SAE (`packages/ai/src/`), like #628 did for Unified
  command; the run's per-card tables and its tech race attempts (SAE 4, LIO 0 in 100 games) are a start.
  [27 Nov 2026, balance re-measure; owner kept the numbers]
  Decided, no AI change: #694 closed. Over 100 Hard games, LIO beat SAE 65-31-4. Owner, 1 Dec 2026: "I approve all
  the recommendations from the decisions for owner." Reopen only if a later measure shows Hard worse as SAE.
- `docs/design/map-and-points.md` ("Map numbers", Open) still says the scenario data has not been changed to the
  21 Nov rules; the scenario is `packages/content/scenarios/base-game.json` since #575. Fix it at the next Notion
  promotion. [21 Nov 2026, #575]
- Resigning or timing out leaves card effects in force in the final state; since #910 a win at the end of the score
  track ends them, so the end states differ (`packages/engine`). [5 Dec 2026, builder's note on #926]
- The Medium AI plays a card at Escalation 4 whose event lets the rival spend points before the card's own +1; the
  rival's battleground intervention in between takes it to 5, so the +1 is Medium's crisis. Its safety check sees
  only 4 + 1 (`packages/ai/src/safety.ts`, safetyScore). About 30 of 52 crises in 100 Medium-vs-Medium six-region
  games (seed `e3`) after the E3 fix. [9 Dec 2026, E3 measurement]
- Medium's forced-crisis check after an opening pick leaves out the rival's opening intervention that may resolve
  first (+1), which safetyScore counts for the pick's own event: at 3, keeping two rival +1 cards can still force one
  (`packages/ai/src/safety.ts`, forcedAfter). [9 Dec 2026, reviewer on E3]
- When a crisis ends the game at the end of the score track, the balance tool still names the last region scored as
  the deciding one (`tools/balance/`). [5 Dec 2026, builder's note on #926]
- `packages/content/src/playerText.test.ts` compares a card's point amounts as a set, so a second spend of the same
  size isn't checked, and its spender check skips cards where both sides choose. [5 Dec 2026, reviewer on #932]
- SARS (`packages/content/cards/era-2/e2-neu-003.json`) labels its secret answers "Report:" / "Hide:", where a choice
  for both sides names each side's answer as Test Ban Treaty does ("Both ratify:"). [5 Dec 2026, reviewer on #934]
- e1-neu-004's yes/no answer blurbs (`packages/content/cards/era-1/e1-neu-004.json`) still say "treaty in force" /
  "treaty stalled", though no label records them since #919. [5 Dec 2026, reviewer on #930]
- The game log (`packages/app/src/eventPresentation.ts`) words an Ops swing its own way ("ops values for both sides
  -1, minimum 1"), not the cards' "worth 1
  less / 1 more" (#921). [5 Dec 2026, builder's note on #925]

## App, host and server

- Neighbour lines stay bright for every country the latest move touched (`packages/app/src/game/map/DrawnMap.tsx:160`
  lights `touched`), not only for one pointed at, tapped or offered in a decision as #880 asks. [4 Dec 2026, agy's
  note on #899]
- The home box centres itself by `calc(46 * var(--ui-px))` and `calc(24 * var(--ui-px))`
  (`packages/app/src/game/map/homeBoxes.css:18`), while `placeOf` (`Marker.tsx:71`) subtracts the unscaled layout
  pixels (`MARKER.w / 2`, `MARKER.h / 2`): where `--ui-px` is not 1px (a big screen) the box may sit off its link's
  end. [4 Dec 2026, agy's note on #899]
- `packages/app/src/game/map/linkLight.ts:16-24` clears a country's lit neighbour lines only on `pointerout`: a
  `pointercancel`, or pointer capture during a drag, can leave them lit until hovered and left again. [4 Dec 2026,
  agy's note on #899]
- A sharp-map tile that fails while `navigator.onLine` is still true is never tried again: `tilesToHold` keeps it held
  and `show()` sets a tile's `src` only once (`packages/app/src/game/map/SharpTiles.tsx`), and the `online` listener
  runs only after the browser went offline. The tile stays soft until a reload. [4 Dec 2026, agy's note on #900]
- The points countdown's `spendAfter` (`packages/app/src/game/movePlayer/countryBeat.ts:149`) does not check the
  event's side, and `moveQueue.ts` does not clear the spend when a move ends or the side changes, as it does the trail.
  No card does it today; a future card step that places influence without a `pointsSpent` first would resume the
  previous move's countdown. [4 Dec 2026, agy's note on #903]
- After the Escalation crisis banner's button is tapped (`packages/app/src/game/movePlayer/crisisBanner.tsx:17` gives
  it the focus), the button goes and the keyboard's place falls to the page; a closed scoring walk hands the focus on
  (`movePlayer/MovePlayer.tsx:168`), the banner does not. [4 Dec 2026, builder's note on #904]
- A forced discard credits the wrong side in the move player: `cardsDiscarded` names the hand's owner
  (`packages/engine/src/discard.ts:31`), which on a random or player-chosen discard is the victim, but `actedBy`
  (`packages/app/src/game/movePlayer/moveActor.ts`, not in `NOT_THE_ACTOR` at :11) reads it as the actor. A move that
  ends on one hides its summary from the victim and starts a log group under the victim's side; the event alone cannot
  tell an owner's own discard from a forced one. (The online log's `isMoveOf` has the same blind spot, below.)
  [4 Dec 2026, agy's note on #906]
- `packages/app/src/game/movePlayer/moveNotes.ts:28`: `useLogOutline`'s comment says "`reset` lists what ends it", but
  there is no `reset`; it counts the outline only while `shown` and `beat` match. [4 Dec 2026, #906]
- On an intervention the Contingency draw card (`packages/app/src/game/contingencyDraw.tsx`, #907) and the country's
  "Draw N" chip (`countryFx`, #903) show the same draw one after the other; one presentation could serve both.
  [4 Dec 2026, builder's note on #907]
- In a game without a map (`.game.game-no-map`, `packages/app/src/game/gameScreen.css:249-266`) the Contingency draw
  card spans `grid-row: map-start / map-end` (`contingencyDraw.css:7`), which there is the one-line `map` row, not the
  open area above the strip. [4 Dec 2026, agy's note on #907]
- The hand strip at 1280x800 has about 6 px to spare in a wide fallback font since the Contingency stacks (#907; the
  names check at `packages/app/e2e/largeScreen.e2e.ts:148`): the next strip item needs its width from somewhere, or
  the strip a second row. [4 Dec 2026, CI on Linux on #907]
- Name the played card in the rival's move summary and as the head of each log group, once #890 adds the engine's
  played-card event: one more case in `moveSummary` (`packages/app/src/game/movePlayer/moveSummary.ts`), and that
  event starting a new group in `groupHeads` (`packages/app/src/game/gameLog.tsx`; until then a group is a run of
  lines by one side, headed by its name). [4 Dec 2026, #892, Decision (architect)]
- `LABEL` (`packages/app/src/game/map/layout.ts`, 108x34) plans every region label at one size, under the real
  labels at 844x390 (two-line names 108x37.4, one-line about 74x23). At the real two-line height,
  `labelPlaces.test.ts` finds labels over countries (Kazakhstan, Rwanda, Taiwan, the UK) and no nearby place clears
  them. Give each region its own size (one line or two), then re-check the places. If none clears at the real
  size, countries would have to move: a layout question for the owner. `regionLabels.e2e.ts` checks the real boxes
  and passes. [4 Dec 2026, #905, Decision (architect)]
- Tech race step powers: the engine exports a pure helper giving each track step's power (networks = 1, ai = 2,
  extraPlay = escalateAt, quantum = last), and `packages/app/src/game/techRace.ts` looks up `STEP_POWER` by that
  power, not by the step's name, as a type-checked complete table, so a renamed step still shows the power the
  engine applies (from #902/#882). [3 Dec 2026, #882]
- `packages/app/src/game/map/world/worldArt.json` is 546 KB since its points are kept to tenths of a unit; relative
  path commands would shrink it. [3 Dec 2026, #878]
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
- When a scoring frame finishes its beats while a newer frame waits behind it, the move player hands `ScoringHold`
  the held frame with no decision (`packages/app/src/game/movePlayer/MovePlayer.tsx` `withHeld(children,
shownHeld)`), so a menu or drawer open then is not closed as the scoring card appears (`ScoringWalk.tsx`,
  `panelsFor`). Check with a test that queues a frame behind a scoring frame; if it holds, pass the scoring frame's
  decision through. [3 Dec 2026, agy's note on #895, not reproduced]
- The move player takes any click on the page as "skip" (`MovePlayer.tsx`, `document.addEventListener("click",
onTap, true)`), before `mapControl.ts` can swallow the click that ends a map drag or pinch, so dragging the map while
  a move plays may skip the move instead of only moving the map. Check in a test; if it holds, ignore the click that
  ends a gesture. [3 Dec 2026, agy's note on #895, not reproduced]
- A country or region the tutorial coach explains gets no ring while the map is zoomed or dragged away from it
  (`packages/app/src/tutorial/coachLayout.ts` `targetBox`): once the map offers a way to bring a place into view
  (`packages/app/src/game/map/mapControl.ts`), use it as the step shows. [30 Nov 2026, #781]
- The online log marks a late side's `pointsSpent` and `cardsDiscarded` by the event's side alone
  (`packages/app/src/online/gameText.ts` `isMoveOf`), and a card's event can give both without an answer. If a card
  ever gives them inside that side's own stand-in run (rival-granted points, a random discard), the line reads
  "Played for X" although the stand-in chose nothing; no content card is known to discard that way today. [26 Nov
  2026, reviewer and agy on #633]
- `docs/design/core-loop.md` has a new "Missed deadlines" section (#611) with no Notion promotion entry in its header:
  record it at the next promotion. [22 Nov 2026, agy on #611]
- Decided, no engine change: a game with no map has no era in its frame (`packages/engine/src/createGame.ts:84-92`
  sets it only with a map), and the app hides the "Era not shown yet" line (status bar and Details panel) instead of
  showing it; the rules and goldens do not change. Owner, 1 Dec 2026: "I approve all the recommendations from the
  decisions for owner." Delete this bullet when the engine ever sets an era without a map. [27 Nov 2026, #669]
- A player with an active match the server can't end (a ruleset it no longer has, or a resignation that fails its
  re-check after a card change) can't delete their account: every try gives 409 `matchesNotEnded`
  (`packages/server/src/deleteAccountHandler.ts` `clear`), after their other games were already resigned. Nothing but a
  person can clear such a match. [2 Dec 2026, reviewer on #744]
- The approved home menu (`docs/design/screen-layout.md`, Home menu row) shows Continue game, Replays and Settings,
  but none of those screens exists, so the menu (`packages/app/src/home/HomeScreen.tsx`, #769) holds today's
  entries. Each is a new screen and needs its own task. [29 Nov 2026, reviewer on the Phase 3 issues]

- The region header (`packages/app/src/game/map/RegionHeader.tsx`, `regionHeader.css`) changes the region it shows by
  flipping which words are visible, which a screen reader may not announce although the box is `aria-live`: have
  `showInHeader` also write the shown words into a visually hidden live line, and try it with a screen reader.
  [30 Nov 2026, agy on #797]
- On the phone's whole map (844x390) the badges in Europe and the Middle East touch or overlap a little
  (`packages/app/src/game/map/markers.css`): a tap goes to the nearer centre, but they are hard to tell apart. Look
  again once #773's region labels and #770's banner settle the map area's size. [30 Nov 2026, #772 screenshots]
- On the desktop's whole map (1280x800) the Italy, Greece and Crimea plaques sit on the line between Europe and the
  Middle East, and Japan's plaque touches the screen's right edge. The countries' places are in
  `packages/app/src/game/map/sixRegionLayout.ts`, and the clamp that keeps the drawing over the screen
  (`clampView`, `packages/app/src/game/map/fitTransform.ts`) can push Whole map's plaque margin off an edge. Look again
  with #773's region labels. [30 Nov 2026, #772 orchestrator check]
- A refused answer shows the engine's code to the player, "Refused: illegalAnswer"
  (`packages/app/src/game/thinBanner.tsx:102`, and Test mode's bar at `packages/app/src/testMode/TestModeScreen.tsx:75`):
  give each refusal code a plain sentence in the banner, such as "That costs 2 points; you have 1". [2 Dec 2026, #785
  refused-action screenshot]
- An era's scoring walk is skipped if its scoring frame and a newer frame reach React in one batched render: the
  hold (`packages/app/src/game/ScoringWalk.tsx:43`) only ever sees the newer frame, so it never finds that era's
  scoring events. The fix is upstream: the frame store keeps the events of frames that were never drawn and hands
  them to the hold. The test the reviewer asked for, two frames rendered in one `act`, isn't written yet.
  [1 Dec 2026, reviewer on #818]

- A watcher stepped back across an era start sees the older era's game screen inside a page in the newest era's theme
  (`packages/app/src/online/watch/WatchView.tsx`, `themeOfPage` reads the newest frame), so the newer theme's rules
  reach into the game: have `LiveWatch` report the theme it shows (`packages/app/src/game/pageTheme.ts`). [2 Dec 2026,
  #785 architect decision]
- While an era's scoring walks, text the pages build outside the held game screen still follows the next decision: the
  online menu's turn and deadline lines and the Details deadline (`packages/app/src/online/OnlineGameView.tsx:109`), the
  watch menu's "Waiting for …" (`packages/app/src/online/watch/WatchView.tsx:104`) and the tutorial's coach and ring
  (`packages/app/src/vsAi/VsAiScreen.tsx:194`). None can answer it. [2 Dec 2026, reviewer on #785's held answers]
- The app's own "card played" sound cue (`packages/app/src/audio/cues.ts`) is unused since #890: remove or reuse it.
  [5 Dec 2026, builder's note on #937]
- On a phone, opening "Restore or redeem a gift code" in the game-over Full Game offer makes the panel taller than the
  screen, and its top and the result scroll out of view (`packages/app/src/tutorial/FullGameOffer.tsx`).
  [5 Dec 2026, agy's note on #929]
- Until the ownership check returns, an owner briefly sees the free player's two "Full Game" tags on the home screen
  (`packages/app/src/home/HomeScreen.tsx`; as they briefly get the free game, #686). [5 Dec 2026, reviewer on #928]
- A click on a country while your own move's events play can still do nothing: no decision is on screen during those
  beats (`packages/app/src/game/movePlayer/MovePlayer.tsx`). [5 Dec 2026, builder's note on #927]
- On the drawn map a dimmed country's button keeps `tabIndex=-1`, so a keyboard-only player reaches its reason
  through the List view, not by tabbing; `RivalDiscard` uses native `disabled` with no reason line (no rule refuses a
  discard yet). [5 Dec 2026, agy's notes on #931]
- A lasting chip set during a move drops out until the move ends when a later beat follows (Maastricht Treaty, then a
  LIO spend): hold it as `useBeatEvent`'s `held` does (`packages/app/src/game/lastingChips.tsx`). [5 Dec 2026,
  agy's note on #939]
- Full rules can stay open on the next card: a second card that replaces an open one without the face closing first
  (from the log, say) can open already showing its full rules (`packages/app/src/game/cardFace.tsx`); tie the
  control to the card, with a test. [5 Dec 2026, agy's note on #944]

## Tests and tooling

- `.github/workflows/ci.yml`, fuzz job: `git diff ... | grep -qx 'tools/gates/fuzz-games\.mjs'` is a pipe under
  pipefail, so grep quitting early can fail the writer and read as "the sizing script is unchanged" (2,000 games).
  Use the here-string form the test-count and changes jobs use. `changedSince` (`tools/gates/fuzz-games.mjs:30`) also
  lists a renamed file only under its new name, so moving a core file out of the core plays 2,000 games; use
  `--no-renames` as `tools/gates/docs-only.mjs` does. [4 Dec 2026, pipeline speedups review]
- `tools/gemini-audit.mjs` has no mode to audit several merged pull requests in one agy call, so the "agy audit owed"
  list is worked through with one `pr <n>` call each. An `owed <n...>` mode would spend one call. [4 Dec 2026,
  pipeline speedups item E]
- `tools/gates/e2e-durations.json` is recorded by hand (`node tools/gates/e2e-shards.mjs --record <dir>...` from CI
  job logs); re-record when a shard drifts past a minute from the others. [4 Dec 2026, pipeline speedups item B]

- `packages/app/src/game/popoverDismiss.ts`: no test closes the Contingency deck list (`"decks"`) by a tap outside it,
  by opening something else (`onOtherOpen`), or switches stacks while it is open; only Escape, Close and its own
  button are tested (`movePlayer/contingencyDecks.dom.test.tsx`, `e2e/contingencyDecks.e2e.ts`). [4 Dec 2026, agy's
  note on #907]
- `packages/app/e2e/contrastList.ts:109-110`: the two home-box `mark()` calls pass no backing stacks, so they check
  nothing (the home box frame's contrast is checked in `overTheMap.ts:93-94`). Give them their stacks or remove
  them. [4 Dec 2026, agy's note on #899]
- `packages/app/src/tutorial/coachTarget.ts:20`: the coach's `.dm-region` selector has no test on a map with a
  picture (`layout.art`); reverting it fails nothing. [4 Dec 2026, agy's note on #899]
- `packages/app/e2e/sharpZoom.e2e.ts:55-56` counts tiles whose boxes cross the view (`sharpness` in `deepZoom.ts`), not
  `img.dm-sharp[src]`, and `:80-82` reads `[src]` as soon as "Whole map" leaves a tile on screen, without waiting for
  the observers: a regression that fetched all 8 tiles would pass in a real browser (`SharpTiles.dom.test.tsx` covers
  it with stubbed observers). [4 Dec 2026, agy's note on #900]
- `packages/app/e2e/techTrack.e2e.ts:60-76`: the longest-wording test checks width and page scroll, not that the
  track's bottom stays inside the 52 px large-screen strip (as `:39-43` does). [4 Dec 2026, agy's note on #902]
- `packages/app/src/game/map/Marker.tsx:134`: no DOM or browser test checks `data-sweep` / `data-from` on a rendered
  marker, nor a `realigned` beat through `MovePlayer` to `Marker`. [4 Dec 2026, agy's note on #903]
- `packages/app/src/game/map/countryFx.css:90-109`: no test renders a badge-form marker (`data-form="badge"`)
  mid-beat. [4 Dec 2026, agy's note on #903]
- `packages/app/src/game/movePlayer/countryBeatGame.test.ts:53`: the whole-game fold test checks only that some
  influence was placed, not that an intervention or a realignment happened. [4 Dec 2026, agy's note on #903]
- `packages/app/e2e/bigScreenStates.e2e.ts:30-48`: `COMPARED` checks only the height of the lifted card, the decision
  card, the scoring card and the scoring total; an unscaled width that wraps text taller can pass the height range
  (`uiScale.test.ts` guards their stylesheets' px values). [4 Dec 2026, agy's note on #893]
- CI: an e2e shard is cancelled when its "Install Chromium" step is slow and the job reaches its 15-minute limit; a
  rerun passes. Cache the browser, or give the step its own limit (`.github/workflows/`, by day only). [4 Dec 2026,
  CI on #901]
- The local Supabase stack no longer starts on Windows from a folder as long as `C:/Antigravity/td-673`
  (`ENAMETOOLONG`, CLI 3.2.0 and 3.5.0 alike). The likely cause: the CLI mounts each file the functions import one by
  one, about 284 files and 36,300 characters there by estimate, past Windows' 32,767; from `C:/t` (about 26,700) it
  starts. Every new imported file uses up room, so bundle each function into one file before serving, or run the stack
  from WSL. [2 Dec 2026, #673]
- `supabase functions serve` restarted in the middle of a browser run on Windows: its watcher reported 190 files
  changed whose contents had not (only their last-access times had, when Vite read them). Reading every file just
  before `functions serve` and the browser game avoided it, reading them 14 minutes before did not; have the browser
  gate do that, or switch off the watcher. [2 Dec 2026, #673]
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
  agent posted as the owner can read as the owner's answer (`tools/sprint/rules.mjs:207` `ownerAnswer`): check blocked
  issues then, or mark agent comments so the queue stops relying on the author (7 Nov 2026, review of #540).
- `tools/gates/test-count.mjs:153-159` `heldByOwner` trusts a `held` label added by astevegreen, which agents now add
  too while gh is signed in as the owner, so a PR an agent held may drop tests (7 Nov 2026, review of #540).
- ci.yml's test-count job writes `$RUNNER_TEMP/pr-events.ndjson` (the `held` label history) before the pull
  request's own `pnpm install` runs, so an install script from the pull request could rewrite it before
  `tools/gates/test-count.mjs` reads it (#587 only covers the tests the script runs). Fetch the events after the
  install, or keep them where the pull request's code can't write. [21 Nov 2026, agy on #589]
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
- With no REST route, `gh pr ready`, `gh pr merge --auto` (`tools/sprint/moves.mjs:174`) and `gh issue pin`
  (`tools/gemini-audit.mjs:152`) stay undone in a cloud session, which is told so; the CCR routes the 403 names could
  do them. [27 Nov 2026, #665]
- In a cloud session the Gemini API fallback (#529) reviews an ordinary `pr <n>`, but three audits still end in
  verdict `retry` there: the rail audit (`tools/gemini-audit.mjs:215-219`), a diff too long to send whole
  (`tools/gemini/gemini-api.mjs:60`), and spec and repo audits (`gemini-api.mjs:66`). Each is a choice the code comments explain;
  a PR touching a rail waits for a local run. [7 Nov 2026, reviewer on #538]
- A cloud session's GitHub writes go through `gh api` (GraphQL answers 403 there), and `tools/hooks/bash-guard.mjs:267`
  asks the owner about every `gh api` write, so orchestrator C prompts for each PR comment: let a short list of
  writes to this repository through, such as issue and PR comments. This changes a hook, so it needs the owner's yes
  and a rail audit. [27 Nov 2026, owner asked why C prompts so often]
- `checkGit` in `tools/hooks/bash-guard.mjs:139-147` never looks at `--delete`, `-d` or a `:branch` refspec, so the
  `git push … task/*`, `design/*` and `claude/*` allow rules in `.claude/settings.json` also let a session delete
  another remote branch unasked: have bash-guard ask about push deletions. [27 Nov 2026, reviewer on #720]
- `pnpm gate` lints packages only, so `tools/` can collect lint errors unseen (a `no-useless-escape` sat in
  `tools/hooks/handoff-nudge.test.mjs`): decide whether the gate lints changed tool files. [28 Nov 2026, temp-folder
  clean-up]
- `pnpm gate` checks only the changed packages, not the code that imports them, so a change to a server type can
  pass locally and fail CI's type check in `tests/` (`tests/fuzz/phase6Gate.test.ts` imports
  `packages/server/src/submit.ts`; #860 added a required `SubmitDeps.archives` and CI's fuzz and golden-suite runs
  failed). Have the gate also type-check `tests/` when a package it imports changes. [2 Dec 2026, #860]
- Past 350 lines on main (15a0de3), outside `tools/sprint`, `tools/hooks` and `tools/gates`: `tools/gemini/agy.mjs`
  (402), `tools/gemini/agy.test.mjs` (401) and `tools/gemini-audit.mjs` (400). Split each by what it covers when
  next touched. [1 Dec 2026, overnight audit rotation]

- CI's `db` job can fail before any test runs with "failed to bind host port 0.0.0.0:44324/tcp: address already in
  use": the local stack's ports (`packages/server/supabase/config.toml`, 443xx since #389) lie inside Linux's
  temporary port range, so a runner may already hold one. Reserve them in the job (`.github/workflows/ci.yml`) or
  retry the start; a workflow change needs a day session. [30 Nov 2026, run 46473848866 on #794]

- The opening-picks panel (#779) shows only when a frame has both opening cards in `inPlay`; when the rival's card
  resolves first with no human decision no frame does, so it is skipped that turn. Fix: a public engine event
  `openingRevealed` (cards in resolve order and who picked, pushed in `revealOpening`, `packages/engine/src/turn.ts`),
  its log line and sound entry, re-recorded goldens, and `openingPicks` reading it from `frame.events`. See the
  architect's decision on #779. [30 Nov 2026, #779]
- An online replay does not mark the steps the host played for a late side: `ReplayFrame`
  (`packages/host/src/types.ts:127-128`) has no `standIn`, and `hostArchive` rebuilds frames from the answer log, so
  a replay's log never shows "Played for LIO (deadline passed):". The stored `match_event.stand_in` rows or the log's
  answers would have to carry it into the frames. [2 Dec 2026, #811 Part A]
- At 844x390 the region header (`packages/app/src/game/map/RegionHeader.tsx`) sits over the top edge of the game over
  panel (`packages/app/src/game/endPanels.css`, z-index 2), hiding the panel's first line behind its arrows. Keep
  the panel below the header or hide the header while the panel shows. [1 Dec 2026, #779 merge check, shot at 844x390]
- The big-screen scale (`--ui-px`, `--type-base`) is set on `:root` (`packages/app/src/game/typeScale.css`), but only
  the game's and the replay's stylesheets scale their lengths with it (`e2e/uiScale.test.ts`). The home menu
  (`src/home/home.css`) and the tutorial (`src/tutorial/tutorial.css`) read `--type-*` too, so above 1280x800 their
  text grows (to 2.7 times at 3840x2160) inside boxes that do not. Look at both at 2560x1440 and 3840x2160 and scale
  them, or keep their text unscaled. [4 Dec 2026, agy's note on #893]
- Zoomed in, the room the map keeps above the card in play's folded tab is a plain 8 px (`packages/app/src/game/
playedCard.tsx` `ABOVE_TAB`), while the details box's gap is scaled by `--ui-px` (`detailsPlace.ts`): on a big
  screen the tab's clearance does not grow with the furniture. [4 Dec 2026, agy's note on #893]
- `cross-spawn` 7.0.6 (dev only, through eslint) has a critical advisory, GHSA-ghv9-86vm-4v8m, fixed in 7.1.0.
  `minimumReleaseAge` (`pnpm-workspace.yaml`) refuses 7.1.0 until 5 Dec 2026 18:49 UTC and 7.1.2 until 6 Dec 03:57
  UTC, so Dependabot's security update fails with `security_update_not_possible`. From 6 Dec run
  `pnpm update -r --no-save --lockfile-only cross-spawn`, then `pnpm audit`. [3 Dec 2026 UTC, Dependabot run
  47010220286]
- The gate's test stage fails on the owner's PC on time limits, in different tests from run to run: 5-second time-outs
  in engine, host and app tests, and the 500 ms limit in `packages/ai/src/medium.test.ts:96` (844 ms on main at
  cdec8bb). The same tests pass alone, and CI passes. Find what stalls the PC, or whether `tools/gates/gate.mjs`
  starts too many test workers at once (one Vitest run per package, all together). [3 Dec 2026 UTC, #875]
  On 8 Dec the "finishes fast" heredoc tests of `tools/hooks/bash-guard.test.mjs` failed the same way, and
  `pnpm verify` took 16.5 minutes, so the pre-push check runs only what changed (`tools/gates/push-check.mjs`).
- The pre-push check (`tools/gates/push-check.mjs`) starts every check at once, so time-limited tests may fail a push
  on a busy PC; a branch of several hundred changed files would pass Windows' command-line limit; and with several
  refs in one push only the last is checked (`tools/git-hooks/pre-push`). [8 Dec 2026, reviewer on system review #4]
- The card-face fit test (`packages/app/e2e/cardFace.e2e.ts`) measures every card with Full rules open but only the
  longest and the first in hand closed: measure every card closed too. [5 Dec 2026, agy's note on #944]
- The decision card, reveal panel and end panels share the card-face code (`packages/app/src/game/cardFace.tsx`),
  but no test shows the player text there. [5 Dec 2026, reviewer on #944]
- `packages/app/e2e/detailsPlaceTab.e2e.ts` timed out once in CI on #937, then passed on retry and rerun (locally,
  `lastingNotes.dom.test.tsx` joined the PC time-outs above on #944). [5 Dec 2026, CI on #937]
- A new worktree's first `pnpm gate` can fail on a package missing from its install until `pnpm install
--frozen-lockfile`. [5 Dec 2026, builder's note on #939]

## Docs

- `tools/balance/README.md` still says there is no victory rule (lines 8, 24 and 133); map games end at 20 points.
  [5 Dec 2026, builder's note on #938]
