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
  whose own test says "never" and holds only for its four games, on seeds that avoid the hopeless attempt.
  `attemptValue` itself is called only by that test. [24 Dec 2026, #1256; 25 Dec 2026, #1303]
- Medium's and Hard's look at what a card's event does (#1273) has known gaps on a side's last play of the turn: it
  doesn't count a loss still to come, gives no credit for an intervention that wins a few answers later, and can rank a
  likely win now above a sure win later. Crises are also priced unevenly: a side's own draw is charged twice, and a
  crisis that the rival may choose is charged 1.5 times. [24 Dec 2026, #1273]
- Tests missing for that look (#1273): a tech race attempt over every number, a reaction valued with its own card's
  rule change, the rival's possible crisis, a prepared answer that the rules refuse, and a realignment or tech race
  attempt on the last play. [24 Dec 2026, #1273]
- Balance numbers measured before a81aaaf5 (#1273) can't be compared with newer ones, as both AI levels play
  differently since. Say which side of it a run is on. [24 Dec 2026, #1273]
- The rules fingerprint in the ruleset id (`packages/engine/src/engineVersion.ts`) caught 21 of 23 deliberate rule
  changes; it could cover more, such as crisis status and abilities. [24 Dec 2026, audit of #1276]
- No test covers 3 plays a turn in `winToCome` (`packages/ai/src/eventLook.ts:242`), nor in `canKeep`
  (`packages/ai/src/medium.ts:140`; `leadCard.test.ts:111` has 1 play). [24 Dec 2026, #1290]
- `packages/engine/src/drawOutlook.test.ts` (lines 53, 102 and 107) names its case "Kyoto Protocol", but the card
  overhaul changed that card, so the case is only a shape of steps now; give it a neutral name. [24 Dec 2026, #1288]
- The check of card wording (`packages/content/src/test/branches.ts`) doesn't read a draw's result, a lasting marker
  or a trigger's timing, nor whether "its rival" stands for a yes or a no (`isRole`, line 87), and it passes an unneeded
  "When LIO plays this:" before a score move that has its own "(1 when SAE plays this)"
  (`scoreWords.ts:35`). [25 Dec 2026, card overhaul]
- `createGame` throws, where it promises an error, on a badly shaped step (a `null` step, an `if` with no `then`, a
  `forEach` with no `do`): the walk in `packages/engine/src/stepChecks.ts` reads a step's `op` (`badStep`, line 77) and
  its inner steps (`innerSteps`, line 15) before anything checks its shape. [25 Dec 2026, card overhaul]
- Medium counts a turn-end reaction's score move as part of the answer it is weighing: `leanAfter`
  (`packages/ai/src/worth.ts:38`) stops only at the Credibility gap and the region scoring, which come later.
  [25 Dec 2026, card overhaul]
- `escalationOfSteps` (`packages/ai/src/unseen.ts:55`) has no check that it knows every step holding other steps, and
  Medium's early exit (#1303) relies on it. [25 Dec 2026, #1303]
- `copyPart` (`packages/engine/src/copy.ts:37`) shares both `steps` and `do` on stack frames and on triggers, where the
  comment above `copyState` names one of each. [25 Dec 2026, #1303]
- A card may name only countries and regions of the six-region map (`packages/content/schema/mapIds.ts`); a future mod
  with its own map needs its ids passed into the schema. [25 Dec 2026, card overhaul]
- The older art prompts in `assets/prompts/era-1.md`, `era-2.md`, `era-3.md` and `future.md` still ask for 3:2;
  rewrite them to `docs/design/card-art-style-guide.md`. [25 Dec 2026, #1332]
- Before their pictures go in the game, the owner sees those of Srebrenica and Dayton, Embassy Bombings and Mumbai
  Attacks (the mass-killing cards, `docs/design/card-art-style-guide.md`). [25 Dec 2026, #1332]

## App, host and server

- The summary of the rival's move can also miss or misname things (`movePlayer/moveSummary.ts`, `recapStretches.ts`):
  a discard by the second lead card goes under the first's name; online, one frame running past an era's event into the
  lead cards may lose the rival's placements [25 Dec 2026, card overhaul; read, not reproduced]; and online, one poll
  that brings the player's last action, a turn-end reaction of the rival's that fired in the poll before and an era's
  scoring loses that reaction's placement (`ONLINE_UNTOLD`, `recapEveryMove.test.ts`). [25 Dec 2026, #1106, a test]
- In Test mode's hot-seat, a side switched to is told only the last step of the other side's play: it has been sent none
  of the frames before (`setViewer`, `packages/app/src/testMode/session.ts`). [25 Dec 2026, #1106, review]
- Test Ban Treaty's answer lines never say "(worth N now)" for its point spent at once when a modifier is in force:
  `SPEND` (`packages/app/src/answerLines.ts:29`) takes "placing influence" to mean a turn-end spend. China Joins the
  WTO, Article 5 Invoked and Litvinenko Poisoning have such spends too. [25 Dec 2026, card overhaul]
- The score track's explanation names only the eras' scoring as what moves the marker, not cards
  (`explainScore`, `packages/app/src/game/explainText.ts:16`). [25 Dec 2026, card overhaul]
- Rarely, when a frame holds both an era's scoring and the next turn's card move of the score, and the scoring moved
  nothing, the scoring walk's marker already shows the card's move (`placeAt`, `packages/app/src/game/ScoringWalk.tsx:188`).
  [25 Dec 2026, card overhaul]
- A plaque with 10 or more for both sides beside a red crisis mark runs a few px past its edge
  (`packages/app/e2e/plaqueRows.e2e.ts:19` leaves that case out). [25 Dec 2026, #1305]
- The mouse wheel over a lasting chip doesn't zoom the map: the chips (`packages/app/src/game/lastingChips.tsx`) lie
  outside the element that listens (`map/mapControl.ts:251`). [25 Dec 2026, #1305]
- One late tutorial tip (turn 3, card folded, a map full of glowing countries) has no free spot on a phone, so the coach
  sits over some of them; phones narrower than 844 px were not sized for. [25 Dec 2026, #1306]
- The tutorial's reading of a card's points (`packages/host/src/tutorial/livePoints.ts`) ignores a spend's limits, and
  `walk` (line 37) throws on newer steps such as `addInfluence`, and on newer conditions, so no line can quote such a
  card's event points. [25 Dec 2026, card overhaul]
- Three rare gaps are left in the summary of the rival's move (`moveActor.ts`, `ownPlayAfter`): a lead card's line names
  no card; when the rival's lead card runs straight into the player's and that one acts for the rival too, the two are
  summed together; and a lead card of the rival's that asks nobody anything, straight after the player's last action,
  gets no line. An engine event would close them, at the price of re-recorded goldens. [23 Dec 2026, architect]
- On a phone, a yes/no's card whose answers have their own lines lies over the map tools' "Whole map" while the lasting
  chips' row is up, so the button can't be tapped until the question is answered. It is so on main as well (seed 6's
  Easy game, "Fund the reformers?"). Without the chips' row, the same tall card hides most of the rival's move summary.
  `closedRegion` in `e2e/states/era1Route.ts` steps round it; drop that when fixed. An open card also covers the recap
  on a phone. The architect's fix for that: on a sideways phone at least 840 px wide with no tutorial coach,
  `.game .game-played` always keeps `left: calc(var(--game-tools-block) + 4 * var(--ui-px))` and a matching
  max-width (the widest faces left out). It moves a placement the owner approved, so **ask the owner before building
  it**. [23 Dec 2026, #1252; 25 Dec 2026, card overhaul]
- At about 1200x560, with a folded card, answers and a pinned log, the row of lasting chips touches Brazil (optional).
  [25 Dec 2026, #1315]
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
- A folded tab or lasting chip that appears after a region zoom, or a wider card name put in play after it, does not
  move the map, so a neighbouring country can lie under it until the next zoom (`packages/app/src/game/map/clearFoot.ts`
  runs at the zoom only). [25 Dec 2026, #1106]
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
  "4+ needs a draw of 4 or more" shows when no target is marked 4+ (`packages/app/src/promptChoices.tsx:105`); the gift code box is an unstyled
  white field (`packages/app/src/purchases/PurchaseControls.tsx`); at Fast, the rival's opening bid shows for one beat.
  [24 Dec 2026, playtest round 6]
- The Full Game offer (`FullGameOffer.tsx`) says the game is owned once it is, but its screen stays open, and between
  paying and the purchase arriving its buy button can be pressed again. [23 Dec 2026, playtest round 4]
- `migrations/graphql.test.ts` only proves "no data" while the pg_graphql extension is off (as on the stack today); if the extension is ever enabled, add a function (RPC) field to its query and mutation and make it fail while the extension is unexpectedly on. [11 Dec 2026, #1057]
- On a desktop, a card with a 3:4 picture is taller for 79 of the 96 cards when opened from the hand, by up to 71 px
  (`packages/app/src/game/cardFace.css`). Fix it before the first pictures ship. [24 Dec 2026, #1269]
- Two faces of the same card on screen at once share the open state of History and Full rules (they share a
  `name`, `packages/app/src/game/cardFace.tsx`). [24 Dec 2026, #1269]
- A future `builtin` card would get no Escalation or Lasting badge, because those two are read from the declarative steps
  (`packages/host/src/cardDetails.ts`). No such card exists today. [24 Dec 2026, #1269]
- The "update required" check that `docs/architecture.md` describes (each build asks the server on start whether its
  ruleset is still supported) isn't built. [24 Dec 2026, #1283]
- A finished match with no stored replay can't have one rebuilt once the ruleset id has changed. [24 Dec 2026, #1283]
- "Releasing a rules change" in `docs/workflow.md` has no written commands for deploying the migrations and the
  functions, as there is no hosted project yet. Write them when there is one, and check then that a new match gets the
  new ruleset id. [24 Dec 2026, reviewer on #1283]
- `packages/server/scripts/end-old-matches.mjs` reads the address and the key separately, each with a fallback name, so
  it can pair one project's address with another's key when only one `SUPABASE_*` variable is set. It prints the project
  first; refuse a mixed pair. [24 Dec 2026, audit of #1283]
- When an era starts with an event, `beforeEvent` (`packages/app/src/game/scoringWalk.ts:78`) holds back only influence,
  Escalation and the score until the event shows; anything else the event changes shows as the scoring walk opens. The one
  event planned so far may need more held back: check it when its card data lands. [24 Dec 2026, #1292]
- In Test mode, switching sides while an era's event panel is open keeps the first side's screen under the panel, and
  switching may keep the other side's summary of the last move (`moveNotes.ts:54`; read, not tried).
  [24 Dec 2026, #1292; 25 Dec 2026, #1301]
- `packages/app/src/eventPresentation.ts` is at 350 lines, the limit; split it before the next event kind.
  [24 Dec 2026, #1292]
- With seed 8 the later-eras browser test (`packages/app/e2e/laterEras.e2e.ts`) reported "Close is 66x44" as too small
  a tap target on the desktop (country details), and nobody has looked into it. Card changes have since moved that game.
  [24 Dec 2026, #1288]
- Playtest number 4, waits for the owner: the Full Game offer and the game over screen should name both games the Full
  Game holds. Now the button says "1991 to 2027" and the text "plays on to 2025" (`OFFER_TEXT`,
  `packages/app/src/tutorial/FullGameOffer.tsx`). Not to be built until the owner has decided what is free and what the
  purchase unlocks. [27 Dec 2026, playtest number 4]
- The keyboard's place on the map must look unlike the glow of the countries to pick, in all three era looks, and its box
  must lie on top (`packages/app/src/game/map/markers.css`). [27 Dec 2026, playtest number 1]
- In the tutorial's turn 1, LIO must not lose the Credibility step when the coach allowed only placing on every spend
  (`packages/engine/src/credibilityTurn.ts`, `packages/app/src/tutorial/`). [27 Dec 2026, playtest number 2]
- A finished game against the AI must stay saved until its result has been shown (`packages/app/src/vsAi/session.ts`).
  [27 Dec 2026, playtest number 3]
- The glow and the yellow last-move mark must not cover a neighbouring country's box (`packages/app/src/game/map/markers.css`).
  [27 Dec 2026, playtest number 5]
- Redeem while signed out must open a sign-in page that says why, and keep the typed code
  (`packages/app/src/purchases/PurchaseControls.tsx`). [27 Dec 2026, playtest number 6]
- Placing from the List must keep the scroll position and the keyboard's country (`packages/app/src/game/MapView.tsx`).
  [27 Dec 2026, playtest number 7]
- The List's end must leave room for the lasting chips on a wide screen (`packages/app/src/game/gameScreen.css`).
  [27 Dec 2026, playtest number 8]
- Every game must warn, before a side's last card of a turn, that Credibility is still owed and what falling short costs
  (`packages/app/src/game/regions.tsx`). [27 Dec 2026, playtest number 9]
- The Game over box of a game against the AI must say that the replay is gone once it is left
  (`packages/app/src/game/endPanels.tsx`). [27 Dec 2026, playtest number 10]
- The side choice page must offer the saved game and ask before a new one replaces it
  (`packages/app/src/vsAi/sidePicker.tsx`). [27 Dec 2026, playtest number 11]
- Sign-in must say why an account is needed and what the address is used for (`packages/app/src/online/SignInView.tsx`).
  [27 Dec 2026, playtest number 12]
- "Get the Full Game" while signed out must open a sign-in page about buying, then go on to the payment page
  (`packages/app/src/App.tsx`). [27 Dec 2026, playtest number 13]
- The region bar and the era scoring must say "controls no country", not "not present"
  (`packages/app/src/game/map/RegionLabel.tsx`, `scoringWalk.ts`). [27 Dec 2026, playtest pictures S1]
- The Escalation track must light as many squares as its number (`packages/app/src/game/tracks.tsx`).
  [27 Dec 2026, playtest pictures S2]
- The status strip's turn box must hold its three lines (`packages/app/src/game/statusStrip.css`).
  [27 Dec 2026, playtest pictures S3]
- The chosen options of a new online game and of a ranked search must look chosen
  (`packages/app/src/online/LobbyView.tsx`, `RankedView.tsx`). [27 Dec 2026, playtest pictures S7]
- The summary of the rival's move must not cover map labels or List rows on a large screen
  (`packages/app/src/game/lastingChips.css`). [27 Dec 2026, playtest pictures S10]
- The tutorial's coach must speak of the List's Place buttons while the List is open
  (`packages/content/tutorial/first-game.json`). [27 Dec 2026, playtest pictures S11]
- The scoring card's Worth line must name the point for each battleground held (`packages/app/src/game/scoringCard.tsx`).
  [27 Dec 2026, playtest pictures S12]
- The scoring card's buttons must look like the game's other buttons; confirm first (`packages/app/src/game/scoringWalk.css`).
  [27 Dec 2026, playtest pictures S13]
- Every box in Details must show a heading (`packages/app/src/game/regions.tsx`). [27 Dec 2026, playtest pictures S18]

## Tests and tooling

- The wording checks bind `addToNumber` loosely: `withoutDrawBonus` (`packages/content/src/test/fixedWords.ts:31`) accepts
  any tag name without checking the step's condition, `rulesWording.test.ts:37` reads the step's JSON with a regex that
  depends on key order, and `rulesInOrder.test.ts` does not check which branch the bonus is in. [25 Dec 2026, agy on
  #1320]
- `tools/tsc7.mjs` runs every type check but is no rail (`tools/gemini/rails.mjs`), nor a file whose change makes the
  gate check every package (`tools/gates/gate.mjs`), so an edit that switches type checks off would skip the rail
  audit; move it into `tools/gates/`. [22 Dec 2026, agy's late audit of #1217]
- `tools/git-hooks/pre-push` splits `ref=sha` at the first `=`, so a branch name holding `=` is not checked before a
  push (CI still checks it); split at the last one. [22 Dec 2026, agy's late audit of #1222]
- `tools/hooks/hookspath-ask.mjs` refuses any clone word holding `@` (its `EXPANDS` test), so an ordinary SSH clone
  (`git@github.com:o/r`) is refused, not asked; allow the `user@host:path` form and record it in the edge tests
  (a hooks edit: asks the owner). It also refuses a command that only reads when the word `move` or `copy` is followed
  by `*`, `?` or `[` (`writesGlob`, line 148), such as `ls` of `game/move*`. [18 Dec 2026, reviewer on #1231;
  25 Dec 2026, card overhaul]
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
- Card face fit tests missing (`packages/app/e2e/cardFace.e2e.ts`): History open in the revealed-hand panel, the large
  played card with badges that wrap, and the hand chips' icons in the Discard and Removed sheets and the revealed hand.
  [24 Dec 2026, #1269]
- No test reads the play counter on a drawn game screen in the test game with hands of 6. [24 Dec 2026, #1267]
- `tools/balance/hand.test.mjs` miscounts lead cards if a lead card's event forces a discard before the first play, and
  checks only that a side has at least 3 plays, never more than allowed. [24 Dec 2026, #1267]
- `packages/server/src/ratings.test.ts` and `replayHandler.test.ts` check a match voided by account deletion, not one
  voided by a rules change (`rulesChanged`). [24 Dec 2026, audit of #1283]
- `packages/app/e2e/tutorial.e2e.ts:194` failed once in CI and passed when repeated; the cause wasn't looked for.
  [24 Dec 2026, #1280]
- The balance report's text and its totals leave card moves of the score out of "Track moved per game"
  (`tools/balance/report.mjs:97`, `score-stats.mjs`, `moves`); only each game's numbers hold them.
  [25 Dec 2026, card overhaul]
- Card tests missing: Hainan's and Test Ban Treaty's don't show that their points only place influence, or Hainan's
  region limit, and `e1-neu-009.test.ts` never reaches "never below 1". [25 Dec 2026, card overhaul]
- The random games' `checkCredit` (`tests/fuzz/fixedChecks.ts:50`) passes an `influenceChanged` that names neither a
  card nor who made it, and no failing case covers `scoreChanged` (`eraEvents.test.ts:117`).
  [25 Dec 2026, card overhaul]
- A card change can still break `tests/fuzz/sixRegionBase.test.ts` and `packages/ai/src/firstDeckMap.test.ts`; nothing
  asserts that the tests swapping in the frozen deck (`vi.mock`) really got it; and no seeded browser screen shows a new
  card's wording any more. [25 Dec 2026, #1302]
- `tests/fuzz/sixRegionBase.test.ts` failed once with `bothShort` 0 over its 50 fixed-seed games, then passed 6 of 6 on
  the same commit: unexplained. Print the counts when it fails. [25 Dec 2026, card overhaul]
- `packages/app/e2e/leadCardName.test.ts` reads `docs/design/`, but a documents-only pull request doesn't run it, so
  main can turn red after the merge (#1263); the fix is a workflow change. [25 Dec 2026, card overhaul]
- The gate and the push hook can time out on a busy PC; `VITEST_MAX_WORKERS=2` or `3` helps, and no doc says so.
  [25 Dec 2026, card overhaul]
- `packages/app/e2e/tutorialCoach.e2e.ts:173` allows any extra "Playing for points" box; only the Mexico one needs to be
  allowed. [25 Dec 2026, #1299]
- `packages/app/e2e/tutorialCoachCard.e2e.ts` takes about 1.3 minutes a screen size, on three sizes. [25 Dec 2026, #1306]
- `packages/host/src/tutorial/fill.test.ts` is 365 lines, past the 350 limit; split it.
  [25 Dec 2026, card overhaul]
- In `tools/balance/tiers.test.mjs`, a turn that is both a forced card choice and an excused intervention can excuse
  two crises (`ownCrises` drops the one and still counts the turn as forced), and the replay answers `place` without
  checking that it is legal (`saeGame`). [25 Dec 2026, #1307]
- `e1-neu-010.test.ts` sets its draws by editing the scenario (`withDecks`); the six-region helper's `draws` option
  now does that. [25 Dec 2026, #1307]
- Three score-card paths are only checked from the card files, not played: Colour Revolutions' Ukraine and
  Kyrgyzstan spends (`e2-lio-015.test.ts`), Olympic Summer's one-per-country limit when LIO plays it
  (`e2-sae-003.test.ts`), and Iraq's informant draw when LIO plays it (`e2-sae-001.test.ts`). [25 Dec 2026, #1322,
  agy's notes]
- The size sweep in `packages/app/e2e/decisionCard.e2e.ts:75` measures SAE's card only where the two sides are asked
  different words, so LIO's card is never measured with the "answers in secret" line, nor SAE's own answer lines under
  a shared question (Natanz). [25 Dec 2026, card overhaul]
- A card whose rules text drops the "LIO: " and "SAE: " prefixes and has no `text.sideAnswers` is not refused
  (`BY_SIDE` in `packages/content/schema/sideQuestions.ts`). [25 Dec 2026, card overhaul]
- The two-question test card's SAE Yes line leaves out its "otherwise" outcome
  (`packages/content/src/test/twoQuestionsCard.json`). [25 Dec 2026, card overhaul]
- The log line for future cards joining an era takes the first deck's era title directly (`firstDeckEraTitle`,
  `packages/app/src/eventPresentation.ts:139`), not the names the screen is given. [25 Dec 2026, card overhaul]
- CI's e2e shard 5 once hit its 15-minute limit after a slow font install. [25 Dec 2026, card overhaul]
- `packages/host/src/tutorial/firstGameTips.test.ts:63` compares the tips as sets, so a second repeated tip would pass;
  it could name the one extra `closed-regions`. [25 Dec 2026, card overhaul]
- `SLOWEST_MS = 500` (`packages/ai/src/medium.test.ts:16`) is wall-clock time and failed once on CI (546 ms, run
  51735881411); `thinkWork.test.ts` counts work instead. [25 Dec 2026, card overhaul]
- `SIDE_QUESTIONS`, `SIDE_ANSWERS` and `firstDeckQuestionCards` (`packages/host/src/firstDeck.ts`) read cards only, so
  an era event with a question for each side would need them. [25 Dec 2026, card overhaul]
- After a reload the recap of the rival's move does not repeat the lines shown before it. [25 Dec 2026, card overhaul]
- `.claude/rules/content.md` says a history note is 1 to 3 sentences, and approved notes have 4 (September 11,
  `packages/content/eraEvents/e2-neu-002.json`; a `.claude/` edit). [25 Dec 2026, card overhaul]
- `docs/design/cards/name-swap.md` has not been checked row by row against Era 2's new history notes: `e2-lio-002`
  lacks Russia, the United States and Afghanistan, `e2-lio-008` lacks China, Facebook and Twitter, and `e2-neu-001`
  lacks the United States. [25 Dec 2026, card overhaul]
- The card tests of Chip Chokepoint, COVID-19, Paris Agreement and October 7's 1-point spend (`e3-lio-006`,
  `e3-neu-002`, `e3-neu-003`, `e3-neu-009`) show a place-only spend only by its count, so dropping `placeOnly` is
  caught by the shared wording checks alone. [25 Dec 2026, #1324, agy's notes]
- `packages/ai/src/thinkWork.test.ts` plays 2 games. With 8 (seeds 1 to 8) game 3 fails on main: LIO, turn 4, one
  point, "Place influence" with South Africa Votes and another card in play, tries 4,213 answers (ceiling 4,000),
  3,887 of them placements, none twice. Make that placing cheaper in `packages/ai/src/medium.ts`, then play 8 games
  with a time limit of 30 s a game; keep the ceiling. [25 Dec 2026, #1106]
