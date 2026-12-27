# The map, influence, points and escalation: owner decisions (W7)

Decided by the owner on 20 October 2026, in answer to the W7 proposal pack (`docs/proposals/w7/`, pull request
151). Where the owner said "apply the same rules as the reference game", this file spells the rules out in this
game's own words. The reference game is named by the owner only as the model for topic 3; none of its names, art or
text are used here. Updated on 22 October 2026 with the owner's answers from the escalation design dialogue: the
Escalation section, the Intervene action (formerly the coup) and the fourth action. Updated on 28 October 2026
with the owner's scoring answers (Scoring section, and battlegrounds by era in the Map section), and later that day
with the six-region map's numbers (Map section's "Map numbers", R24, #458). The tech race, decided the same day,
has its own file, `docs/design/tech-race.md`; this file points to it. Updated on 21 November 2026 with the owner's
answers on the map's reach, Kosovo and the Palestinian territories, and the 2025-2027 scenario's final scoring
(owner, in chat: "Take all recommendations").

Built, with the six-region map and the scoring below.

## Map (proposal topic 1)

- **Six regions.** One map for the whole game, 1991 to 2025. Its countries, regions and borders do not change
  between eras.
- **Battlegrounds change by era** (owner, 28 Oct: "battlegrounds change between eras"; "each era has its own
  list"). Each era has its own list of battleground countries, set in the scenario. An era's list counts for its
  interventions, Escalation and scoring; when the next era enters, its list takes over. The lists are in "Map
  numbers" below.
- **Home box.** Russia and China are both part of the SAE home box; the United States is the LIO home box. Home
  boxes are not countries for placing or control. Countries next to a home box count as next to that side's
  influence. Russia's and China's borders decide which countries touch the SAE box (owner, 28 Oct, chosen in chat: H1): every
  country on the board that borders Russia or China by land or a short sea crossing touches it.
- **Hong Kong** is part of China.
- **Taiwan** starts LIO-aligned, not LIO-controlled (owner, 29 Oct: X15 option 1, #472).
- **Crimea** starts as the history of 1991 says (owner), and is its own box on the map, not part of Ukraine
  (owner, 28 Oct).
- **Region contents** (owner, 28 Oct, chosen in chat: option 2): the countries, regions and links of
  `docs/proposals/map-content/option-2.md`, 41 countries plus Crimea. The data is
  `packages/content/scenarios/six-region-map.json` (#422), with Crimea's stability 2 like Ukraine's (owner, 28 Oct).
- **No box for Kosovo or the Palestinian territories** (owner, 21 Nov 2026: "no"). The map keeps option 2's
  countries, which give neither one a box.
- **Every country is reachable from both home boxes, and long sea links are acceptable** (owner, 21 Nov 2026:
  "yes"), as option 2's tables assume; its Reach section shows the result.

### Map numbers

Decided by the owner on 28 October 2026, in chat, answering the questions of `docs/proposals/map-numbers/README.md`
(X12, #438; smoke runs X13, #446). The numbers are option A of that proposal
(`docs/proposals/map-numbers/option-a-history.md`), except where the track starts. They are in
`packages/content/scenarios/six-region-map.json` (R24, #458).

- **Stabilities** (owner: "A, tune later"). Option A's: the placeholders of map-content option 2 with seven
  changes (Greece 3, Belarus 3, Georgia 1, Kazakhstan 3, Iraq 1, Iran 3, North Korea 4), 106 in all. A balance pass
  sets the final numbers; until then these stand. Its long runs are deferred (`docs/workflow.md`, "Long test runs wait until the rules are locked in").
- **Battlegrounds by era** (owner: "A, move with history"). Option A's lists: Era 1 has 19, Era 2 has 20, Era 3
  has 19. Both future-card entries of the 2025-2027 scenario (turns 10 and 11) keep Era 3's list.

| Region                          | Era 1 (1991-2001)                 | Era 2 (2001-2008)                         | Era 3 (2008-2025) and the future era |
| ------------------------------- | --------------------------------- | ----------------------------------------- | ------------------------------------ |
| Eastern Europe and Central Asia | Ukraine, Georgia, Kazakhstan      | Ukraine, Georgia, Kyrgyzstan              | Ukraine, Crimea, Belarus, Kazakhstan |
| East and South Asia             | Japan, North Korea, Taiwan, India | North Korea, India, Pakistan, Afghanistan | Japan, Taiwan, India                 |
| Europe                          | Germany, Poland, Serbia           | Germany, France, Poland                   | Germany, Poland, Greece              |
| Middle East and North Africa    | Iraq, Iran, Israel                | Iraq, Iran, Lebanon, Saudi Arabia         | Turkey, Libya, Syria, Iran           |
| Sub-Saharan Africa              | Rwanda, Nigeria, South Africa     | Nigeria, Somalia, South Africa            | Nigeria, South Africa                |
| The Americas                    | Mexico, Cuba, Brazil              | Mexico, Venezuela, Brazil                 | Mexico, Venezuela, Brazil            |

- **Region amounts** (owner: "Weighted"). Option A's, weighted by region: present / ahead / every battleground
  is 2 / 5 / 8 in Eastern Europe and Central Asia, East and South Asia and Europe (the three that can close), 2 / 4 /
  6 in the Middle East and North Africa, 1 / 3 / 4 in Sub-Saharan Africa and 1 / 3 / 5 in the Americas.
- **Score track** (owner: "20, middle"). 20 steps from the middle to each side's end, and the track **starts in the
  middle**, both sides even (owner, 19 Dec 2026: "Let's have SAE and LIO start evenly because that's how the game
  should start. If LIO is stronger we'll need to balance other aspects of the game to make it fair"). From 21 Nov to
  19 Dec 2026 it started 7 steps towards SAE (#515), because with Hard AI on both sides LIO won about 71% of games
  from the middle (`docs/proposals/map-balance.md`); side balance is now to be found in other numbers, not the start.
  At 7, after the abilities and the AI's Unified command play (owner, 27 Nov 2026), Medium against Medium gave LIO
  47% and Hard against Hard LIO 60%. Until 19 Dec 2026 the bid's note and the tutorial's first hint told the player
  why it started at 7 (#1102); with an even start both lines are gone.
- **Taiwan and Crimea at the start** (owner: "LIO 3 / SAE 1", then Taiwan lowered by the X15 balance pass). Taiwan
  LIO 2, aligned but short of control at stability 3 (owner, 29 Oct: option 1 of `docs/proposals/map-balance.md`,
  #472; LIO 3 won about 63% of Medium-vs-Medium games, LIO 2 about 54%); Crimea SAE 1, a foothold without control at stability 2. Every other country starts empty until the opening:
  before turn 1, each side places 7 influence in its own opening countries (owner, 11 Dec 2026;
  docs/design/core-loop.md, "Before turn 1: the opening").
- Open: the balance pass on the stabilities (above). The rules decided on 21 Nov 2026 (owner) are in the scenario
  data since #575: `packages/content/scenarios/base-game.json` has 10 turns, 2 plays per turn
  (`docs/design/core-loop.md`), and Era 2 entering on turn 4 and Era 3 on turn 6, so 3 / 2 / 5 turns per era
  (`docs/design/eras.md`). Its hand size, 8, is the first deck's number and has no decision of its own.

## Influence (proposal topic 2, option A)

- A side **controls** a country when its influence there is at least the country's stability **and** at least the
  rival's influence plus the stability.
- **Placing:** 1 point places 1 influence in a country where the side already has influence, or next to one, or
  next to its home box. Placing in a country the rival controls costs 2 points per influence.
- **Reach and leftovers when placing** (owner, 26 Oct, #315 option a): which countries a side may place in is
  fixed when the play starts, so influence placed earlier in the same play does not open up its neighbours. Every
  point must be spent while a legal placement is left; a side may not stop early.
- **Removing:** only through interventions, realignments and card events.
- Influence is a whole number of 0 or more. Every removal stops at 0.

## Points and actions (proposal topic 3, "same rules as the reference game")

What the reference rules mean for this game, as far as they reach:

1. **A card played for its action points** gives its Ops number as points to spend on the action menu. This is
   the existing "play for points" choice. All of a play's points go to one action; they cannot be split between
   actions (owner, 26 Oct, #316). Ops modifiers (`opsValue`) apply.
2. **The action menu** is the proposal's option M1: **place influence**, **intervene**, **realign**, plus the
   fourth action (point 3).
   - **Place influence:** as in the Influence section.
   - **Intervene** (the reference game's coup, renamed; owner, 22 Oct): choose a country where the rival has
     influence. The acting side draws one card from its Contingency deck (1 to 6; no dice). Result = draw + points
     spent - 2 x the country's stability. If the result is above 0, remove that much rival influence (stopping at 0)
     and, for what is left over, add the same amount of the acting side's own influence. An intervention in a
     battleground raises Escalation (see below). An intervention does not need adjacency. The formula is confirmed
     as written (owner, 26 Oct, #316 option a).
   - **Why the new name.** Coups still happened in 1991-2025, but they were no longer the main way great powers
     flipped a country. "Intervene" covers the period's ways: backed uprisings, armed interventions, contractors
     propping up juntas, grey-zone takeovers. The rule is unchanged; each card tells its own story.
   - **Realign:** choose a country where the rival has influence. Each side draws one Contingency card. The acting
     side adds 1 for each adjacent country it controls and 1 if it has more influence in the target; the rival adds
     the same by the same tests. Higher total wins, and the difference removes that much of the loser's influence
     (stopping at 0). A tie changes nothing. A realignment does not need adjacency. A side whose home box touches
     the target also adds 1. Each point buys one attempt, and each attempt may target a different country. The
     formula, cost and home-box bonus are confirmed (owner, 26 Oct, #317, "approved as recommended").
     Realigning is never forced: it is always a menu choice the side can decline, even when placing is impossible,
     and a side that realigns may stop early instead of using every attempt (owner, 26 Oct, #317 review). Points
     declined this way are not spent.
3. **The fourth action is the tech race** (owner, 22 Oct: "let's go with (a) The track is the fourth action"). It
   takes the place of the reference game's extra track action: a side spends a card's points to move up the tech
   race track. The track (one shared marker, its steps, costs and powers) is decided in `docs/design/tech-race.md`
   (owner, 28 Oct). Until it is built, the menu is place, intervene, realign.
4. **Rival cards and neutral cards** keep the rules already in `core-loop.md` ("Playing a card"): a rival card
   played for points still runs its event, before or after, at the player's choice; a neutral card played for
   points has no event.

### Event points (proposal topic 3, Part 1, option A; owner, 20 Oct: "A")

- A design line such as "LIO 2" (the `spendPoints` step) means: that side **spends 2 points on the action menu**
  (place, intervene, realign), as if it had played an Ops 2 card for points. "Both get 1" means each side spends 1
  point, in turn. The side answers a pending Decision; the points are not stored anywhere.
- Owner questions 7, 19, 28, 44, 45 and 46 are no longer waiting on this topic. Their answers still need checking
  against real placements, and the rules text of every card is reworded in one pass (question 7).
- **A turn-end payment only places influence** ("pay again at turn end"; owner, 28 Oct: "Yes, build it", the
  Turn-end-place reading, #426). Points a card spends once the turn's last play has finished go straight to
  placing: no intervention and no realignment, whatever the amount (an Ops swing still in force can make it 2).
  With no placement affordable they are lost. An intervention in a battleground raises Escalation however it turns
  out, so this removes a cheap push on the track just before it falls. Spends during the turn are unchanged.
- Event points may not be spent on the tech race; only a card played for its points can make an attempt (owner,
  28 Oct: "No, cards only"; `docs/design/tech-race.md`).

## Escalation (proposal topic 4, option B)

Called "tension" until the owner's 22 October dialogue, which settled everything below except the parts that wait
on scoring's numbers and the map; its tech race links are below.

- **Name.** The track is called **Escalation** on screen (owner, 22 Oct), after Herman Kahn's escalation ladder
  (_On Escalation_, 1965).
- **Track.** One shared track from 0 to 6, starting at 2. A whole number that stops at its ends. Public state.
- **Levels** (owner, 22 Oct). The calm levels take their names from Michael Lund's curve of conflict (1996), the
  tense ones from Kahn's ladder, and "Brink" from Thomas Schelling's brinkmanship. Levels 3, 4 and 5 are the
  **thresholds**:

  | Level | Name           | Closed to interventions and realignments |
  | ----- | -------------- | ---------------------------------------- |
  | 0     | Durable Peace  | none                                     |
  | 1     | Stable Peace   | none                                     |
  | 2     | Unstable Peace | none (the starting level)                |
  | 3     | Confrontation  | one region                               |
  | 4     | Show of Force  | two regions                              |
  | 5     | Brink          | three regions                            |
  | 6     | Crisis         | a crisis happens (below)                 |

- **Rises** by 1 for each intervention in a battleground (owner, 22 Oct: interventions elsewhere do not raise it)
  and through card events (below).
- **Falls** by 1 at the end of each turn (owner, 22 Oct; was "at each era's start") and through card events.
- **Thresholds close regions** (owner, 22 Oct). At 3 one region is closed to interventions and realignments, at 4 a
  second, at 5 a third; a region closed at 3 stays closed at 4 and 5. Below 3 nothing is closed. Placing influence
  is never blocked. Order (owner, 28 Oct, chosen in chat: C1): Eastern Europe and Central Asia closes at 3, East and South Asia at 4,
  Europe at 5.
- **Crisis at 6** (owner, 22 Oct). Whoever caused it draws one card from its own Contingency deck and loses that
  many points of score. Escalation then drops back to 3 and play goes on.
  - **Who caused it:** the side whose intervention pushed Escalation to 6; for a card event, the player who played
    the card, even when it is the rival's card (owner, 22 Oct: "The player who played it"). A lead card counts
    as played by the side that picked it.
  - **The draw** is an ordinary draw (`contingency-deck.md`): the card is used up, counts toward the reshuffle,
    and everyone sees it. So a side can read its deck to judge what a crisis would cost it now. A high draw costs
    more score and also leaves that side's later draws in the cycle lower; a low draw costs little and leaves them
    higher.
  - The score itself is the scoring topic. Open: whether card modifiers can change a crisis draw, once modifiers
    exist.
- **Credibility** (owner, 22 Oct). Each turn each side must spend points on interventions: this upholds its
  **Credibility**. The requirement is highest when Escalation is low and falls as it rises: a calm world expects
  a great power to act, and a world at the brink excuses restraint. A side that falls short has a **credibility
  gap**, and the rival scores. The name comes from the deterrence literature (Schelling on commitment and
  credibility; the debate on a "reputation for resolve").
  - **The shape** (owner, 11 Dec 2026, in chat: "1", option 1 of `docs/proposals/credibility.md`; #1068). The
    requirement is a table by Escalation band: each band starts at an Escalation level and sets the intervention
    points each side must spend that turn, highest in the lowest band and no higher in each band above it. It is
    counted at the end of each turn. Only the points spent on interventions count: a card played for its event,
    placing influence, realigning and tech race attempts add nothing. A side short of the requirement has a
    credibility gap, and the score track moves a fixed amount towards its rival. The log shows each gap.
  - **Built this way, confirmed with the numbers** (#1068; the owner's pick of table B on 11 Dec 2026 confirms them,
    and he raised no change): the count is made at the turn's end, before Escalation falls by 1; when both sides are
    short, the track moves by the difference, as a region's score does; and an intervention paid for by a card
    event's points still counts, since it is an intervention.
  - **When nothing is owed** (owner, 12 Dec 2026, in chat: "I approve all your recommendations", options 1B-4B of
    `docs/proposals/intervention-review.md`; #1105, built in #1140):
    - **The turn's highest Escalation.** The requirement is read at the highest Escalation the turn reached, not
      where it stands at the turn's end. With the shipped numbers a turn that touched 5 owes nothing, even if a
      crisis dropped Escalation to 3 or a card lowered it before the end. A turn that only fell is read at the level
      it started from.
    - **No target all turn.** A side that had no legal intervention target (a country where the rival has
      influence, in a region Escalation has not closed) at any of its answers that turn owes nothing. A target at
      even one of its answers that turn means it is counted as usual.
    - **Coached past it** (27 Dec 2026 playtest). In the tutorial's turn 1, a target open only at answers where the
      coach left no intervention to choose does not count: following the coach never costs a step. Once the coach
      allows an intervention, or the learner ends the coaching and then chooses, the turn is counted as usual.
    - **A turn the game played for a side.** Under "the game plays for a late player" (`core-loop.md`, "Missed
      deadlines"), a side the game answered for in a turn owes nothing that turn. The opening before turn 1 is not
      part of that: a side played for only in the opening is counted for turn 1 as usual.
    - Nothing is shown when a side is excused: no gap, and the track does not move.
  - **The warning** (27 Dec 2026 playtest). Before a side's last card of a turn, while it is still short and could
    lose the step, the thin banner says how many points are missing and what falling short costs. A side that has an
    extra play to come (`tech-race.md`) is told that both are its last. When no
    country is open any more, it says that the step will be lost as things stand, instead of asking for an
    intervention. It never calls the step lost because a card's points are too few: its event, or a later play, may
    still give more.
  - **The numbers** (owner, 11 Dec 2026, in chat: "Approve", after playtest (c); #1099): at Escalation 0-4 a side
    must spend 2 intervention points a turn, and at 5-6 none; a credibility gap moves the track 1 towards the rival.
    They replace table B (owner, 11 Dec 2026: "Table B"; #1071: 3 at 0-2, 2 at 3-4, none at 5-6), whose 3 points in
    a calm world felt like a chore in playtest (c) (`docs/playtests/2026-12-11-fun.md`). They are scenario data
    (`map.credibility`), and the six-region map scenario carries them, so Credibility is on in every shipped scenario
    that plays on that map. Medium and Hard weigh Credibility since #1151; the re-test is deferred (`docs/follow-ups.md`).
    The runs behind both picks are in `docs/proposals/credibility.md`, "Numbers".
- **Cards that move it** (owner, 22 Oct). Twenty-one cards move Escalation by 1, on top of what each already does.
  Their design lines are rewritten in the card rewording pass (question 7). The new Era 1 cards (#1106) joined them.
  - **Raise:** Desert Storm Coalition, Second Chechen War, Taiwan Strait Crisis, Embassy
    Bombings (Era 1); Invasion of Iraq, North Korean Nuclear Test (Era 2); Full-Scale Invasion (Era 3).
  - **Lower:** Budapest Memorandum, Oslo Accords, Test Ban Treaty, Srebrenica and
    Dayton (Era 1); Article 5 Invoked, Cedar Revolution,
    India-US Nuclear Deal, PEPFAR, Mumbai Attacks (Era 2); Paris Agreement, October 7 and Gaza, Iran Nuclear Deal (Era 3). September 11,
    the event that starts Era 2 and no card, lowers it too.
  - **Either way:** Korean Nuclear Crisis (Era 1) lowers it if LIO makes the deal and raises it if not. ABM Treaty
    Withdrawal (Era 2) raises it if LIO plays the card and leaves the treaty, and lowers it if LIO stays.
  - **The arms-control cards** move it as part of their choice, and keep their points: Test Ban Treaty lowers it
    by 1 only if both sides ratify; ABM Treaty Withdrawal raises it by 1 only if LIO leaves its own card's treaty, and
    lowers it by 1 if LIO stays. When SAE plays it and LIO leaves, Escalation doesn't move.
  - **Other choices:** Article 5 Invoked lowers it only if SAE offers its help, Budapest Memorandum lowers it only if
    SAE honours the assurances, Oslo Accords only if
    SAE does not back the spoilers, PEPFAR only if SAE joins the effort, Mumbai Attacks only if both sides send an
    envoy, Paris Agreement only if LIO stays in, and October 7 and Gaza only if both sides press for a ceasefire.
- **Tech race links** (owner, 28 Oct; `docs/design/tech-race.md`): entering the Hypersonics step raises
  Escalation by 1, and a crisis it causes is the advancing side's. Tech race attempts do not count toward
  Credibility, and Escalation's thresholds never close the tech race.

## Scoring (proposal topic 5)

Decided by the owner on 28 October 2026, choosing between the options in `docs/proposals/w7/5-scoring.md`
(option B, every region scores at each era's end, with no scoring cards).

- **The words for no level** (27 Dec 2026 playtest). A side with no level in a region "controls no country" there, in the
  region bar, in Details and on the scoring card: it may still have influence. The card's Worth line also names the 1
  point for each battleground held.
- **When** (owner: "every era's end"). At the end of each era's last turn every region scores, in a fixed order.
  The order (owner, 28 Oct, chosen in chat: S1) is the closing order's own list: Eastern Europe and Central Asia,
  East and South Asia, Europe, then the three regions that never close, Middle East and North Africa, Sub-Saharan
  Africa, the Americas. The scenario sets it as data. The base game scores three times. There are no scoring cards, so "how scoring cards are played" has no answer
  to give.
- **How a region scores.** A side is **present** in a region if it controls at least one country there, **ahead**
  if it controls more countries and more battlegrounds there than the rival, and **holds every battleground** if
  it controls all of the region's battlegrounds. Each level scores a fixed amount for that region, and a side
  scores only the highest level it reaches (owner: "highest level only"). The region's battlegrounds are those on
  the list of the era that is ending (Map section).
- **A region with no battlegrounds that era** (owner: "countries only") still scores: ahead means controlling
  more countries there, and no side can hold every battleground.
- **Battlegrounds score on their own** (owner: "yes, +1 each"). Each battleground a side controls in a scoring
  region adds 1, beyond counting towards ahead and holding every battleground.
- **One shared score track** from LIO's end to SAE's end. A whole number that stops at its ends. Escalation's
  crisis moves it against the side that caused the crisis, and a credibility gap moves it towards the rival. A card's
  event may move it too: usually 1 step, rarely 2, with no other limit (owner, 24 Dec 2026, #1106).
- **Each region moves the track once** (owner: "net, check per region"). Both sides score a region together, and
  the track moves by the difference towards the side that scored more.
- **One era scoring moves the track at most 10 steps** (owner, 11 Dec 2026: "Approve", #1096; playtest (c),
  `docs/playtests/2026-12-11-fun.md`). The cap is on the scoring's net worth: the regions and the tech race's
  Quantum Computing step add up as they score, and the track stands at most 10 steps either way from where it stood
  when that era's scoring began. A region that would carry it past 10 moves it only to 10; a later region that pulls
  the other way moves it back from there (worth -8, then +6, leaves the track 2 towards LIO). Every region still
  scores, and reaching a side's end still wins at once. Crises, credibility gaps and cards are not era scoring and are not
  capped. The cap is scenario data (`scoring.maxMove`); a scenario without it has no cap. The six-region map's is 10.
- **How the game is won** (owner: "track end, or ahead in 2025"). A side that reaches its end of the track wins
  at once; during era scoring this is checked after each region, so the game stops before the next region scores. Otherwise, after the final era scores at the end of 2025, the side the track leans towards wins.
- **An even track at the end** (owner: "tie-break based on whoever is further ahead on the technology track …
  If that is also a tie, then it's a draw"). The side further ahead on the tech race track wins; if that is
  also even, the game is a draw. "Further ahead" means the side the tech race marker favours; with the marker at
  parity, it is a draw (owner, 28 Oct; `docs/design/tech-race.md`).
- **The tech race scores too.** At each era's end, after all six regions, the side holding the tech race's
  Quantum Computing step moves the track 1 its way (`docs/design/tech-race.md`).
- The six-region map's track (20 steps to each end, starting in the middle) and its amounts per region are in the
  Map section's "Map numbers" (owner, 28 Oct).
- **The 2025-2027 scenario** (eras.md) has its final scoring and win check **at the end of 2027**, the end of its
  extra turn, not at the end of 2025 (owner, 21 Nov 2026: option B). In that scenario, "after the final era scores
  at the end of 2025" above reads "at the end of 2027". Era 3 scores only once there, at the end of 2027, not
  also at the end of 2025 (owner, 21 Nov 2026, in chat; `docs/design/eras.md`).

## Owner's remaining questions

1. Answered 28 Oct: the tech race is option T1 of `docs/proposals/tech-race.md`, one shared marker, reshaped in
   chat into four named steps each way (Networks and Orbit, AI, Hypersonics, Quantum Computing) with rising costs,
   a Contingency draw of 4 or more to succeed and themed powers; its links to Escalation and Credibility are
   above. The rules are in `docs/design/tech-race.md`.
2. Answered 28 Oct: scoring, as above, and its numbers for the six-region map (Map section's "Map numbers").
3. Answered 28 Oct: the six-region map's content is option 2 of `docs/proposals/map-content/`, with H1, Crimea
   as its own box, and closing order C1; the order regions score in is S1 (Scoring section). Its numbers too
   (Map section's "Map numbers"): option A's stabilities and battleground lists, weighted amounts, a 20-step track
   from the middle (7 towards SAE from 21 Nov, #515; the middle again since 19 Dec 2026), Taiwan LIO 3 (LIO 2 since 29 Oct, X15) and Crimea SAE 1; a balance pass sets the final stabilities once the Medium AI
   exists ("A, tune later"). Answered 21 Nov 2026 (owner, in chat: "Take all recommendations"): Kosovo and the
   Palestinian territories get no box (option 2 gives neither one), and every country must be reachable from both
   home boxes, with long sea links acceptable (option 2's tables assume yes; its Reach section shows the result).
   See the Map section.
4. Answered 26 Oct: the intervention and realign formulas stand as written (#316, #317).
5. Credibility's numbers, once scoring's numbers are known. Plays per turn is known since 21 Nov 2026 (2 per
   side, `docs/design/core-loop.md`). Owner, 11 Dec 2026, in chat: the numbers come later, from a balance pass once
   the engine has Credibility (`docs/proposals/credibility.md`, option 1). The shape is decided and built (#1068;
   "Escalation", Credibility). Answered 11 Dec 2026 (owner, in chat: "Table B"): 3 / 2 / 0 by Escalation band, a gap
   moves the track 1, on in the six-region map scenario (#1071). Changed the same day after playtest (c) (owner, in
   chat: "Approve"; #1099): 2 at Escalation 0-4, none at 5-6, a gap still moves the track 1.
