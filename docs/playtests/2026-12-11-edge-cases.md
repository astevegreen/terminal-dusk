# Playtest (b), 11 Dec 2026: edge cases and smoothness

One of the three playtests the owner asked for on 11 Dec 2026, run once the opening (#1075) and Credibility table B
(#1074) were on `main` (`229de8ba`). This one tried to break the rules where two mechanics meet, and watched for
stalls, slow AI turns, blocked input and log lines that disagree with the board. Nothing in the rules or the code
was changed. Bugs are GitHub issues; design findings are the numbered owner questions at the end.

## How it was played

- **In the browser.** The dev server on port 5175, the owner's page (`/e2e/owner/index.html`), the six-region base
  game against Easy (as LIO), Medium (as SAE) and Hard (as LIO), each at 844x390 and at 1280x800: six whole games,
  played by a scratch Playwright script that taps the first choice each time (it plays badly, so the AI ended every
  game early at the track's end), with the map wheeled to its deepest zoom at the start of every turn and a screenshot there. The
  phone game against Easy ran at the normal move speed, the other five at Instant. One more game by hand as SAE
  against the AI at 844x390, through the bid, the placings and turns 1 and 2, reading the log against the board.
- **In the engine.** Scratch scripts (not committed) ran whole games through `packages/host` as a real match does,
  on the six-region scenario: 100 Easy v Easy, 150 Medium v Medium with the AI's own bid, 150 each with LIO always
  bidding its lowest and its highest number, and 4 Hard v Hard. Each game's Escalation and score lines were checked
  to follow on from each other (the `from` of each move equal to the `to` of the one before, and the last equal to
  the final state). Rare states were set up by hand on the engine: mirrored bids, a Hypersonics entry at Escalation
  5, a crisis on the last play of a turn, and missed deadlines in the opening.

## The mechanic pairs

### Opening bid ties x deck reshuffle

- **What I did.** Mirrored bids on the engine (both sides bid their highest number every time); 400 AI games
  counted for tie rounds, reshuffles in the bid and the decks left at turn 1; LIO bidding always low or always high
  against Medium.
- **What happened.** Works as written. Both decks lose the same number on a tie, so they stay identical through
  the bid: 6/6, 5/5, 4/4 leave {1,2,3} each, and 3/3 leaves two cards, so both decks reshuffle at once (two
  "shuffled back together" lines) and the bid goes on from full decks. A side that ties high starts turn 1 with a
  thin deck: after 6/6, 5/5 and a 4 against 1, LIO went into turn 1 holding {1,2,3}. In the AI games 80% of bids
  were settled in one round, 97% within two; the longest took 5 rounds, and 4 of 100 Easy games reshuffled during
  the bid.
- **Edge.** Two players who keep bidding the same number tie for ever: the reshuffle at two cards means the bid can
  never run out. The AI bids at random, so it cannot happen against the AI; online it needs both players to want it.
  No question asked: it costs the two players nothing but their own time.
- **Bid strategy.** Medium v Medium, 150 games each: LIO always bidding its lowest won 49 (33%), always its highest
  45 (30%), the AI's own random bid 58 (39%). The winner of the bid won the game 66 times in 150. Placing second
  is worth less than the high card it costs, or about the same: no strategy stands out at this sample size.

### Credibility x Escalation

- **What I did.** 254 AI games counted for gaps by requirement, and for gaps where the side short had no legal
  intervention anywhere during the whole turn; by hand, a turn as SAE meeting the requirement; on the engine, a
  crisis on the turn's last play.
- **What happened.** The count matches the log every time ("Credibility gap: LIO spent 0 on interventions this
  turn, short of 2." then "The score track moves from SAE 7 to SAE 8."), and one Easy game ended on a gap at the
  track's end ("The score track moves from SAE 19 to SAE 20."). Almost every gap is at requirement 2, Escalation
  3-4: Easy v Easy 173 of 192, Medium v Medium 195 of 196, Hard v Hard 16 of 16. The AI leaves Escalation at 3-4 at
  most turn ends, so the calm band (3 points) rarely bites.
- **A gap no play could avoid.** In 16 of the 404 gaps the side short had no legal intervention target at any point
  of the turn (10 in Easy games, 6 in Medium; all LIO, all at Escalation 4). At Escalation 4 Eastern Europe and
  Central Asia and East and South Asia are closed, and SAE's opening list has five of its eight countries there, so
  SAE's influence can sit where LIO cannot reach it while LIO still owes 2 points. Example seed for the scratch
  runner: `ptb-easy-easy-ai-ai-21`, turns 2 and 5. Owner question 1.
- **A crisis raises the requirement.** At Escalation 5 nobody owes anything. On the engine, LIO spent nothing in
  such a turn; SAE's last play was a 3-point intervention in Mexico (a battleground), which pushed Escalation to 6:
  SAE's crisis (draw 4, track 4 towards LIO), then Escalation back to 3. At the turn's end the band read 3, so 2
  were owed: SAE had spent 3, LIO 0, and LIO had a gap. The side that caused the crisis meets the new requirement
  with the intervention that caused it; the side that held back at the Brink pays. Owner question 2.
- **Battleground interventions lower the bar as they count.** By hand: SAE spent 2 event points on an intervention
  in Mexico at Escalation 2 (3 owed); it pushed Escalation to 3, where 2 are owed, so 2 points were enough. Hopeless
  interventions count in full too: the Easy AI spent 2 points on Japan (result -5, no change) and that counted. Both
  follow the decided rule ("only the points spent on interventions count"); noted, not asked.

### Escalation x the tech race

- **What I did.** Counted Hypersonics entries in the AI games; on the engine, set LIO on AI (marker -2), Escalation
  5, and let LIO attempt Hypersonics with a 3-point card.
- **What happened.** Works as written: draw 5, marker to Hypersonics (first there, so the +1 is earned), Escalation
  5 to 6, LIO's crisis drawn from LIO's own deck (3, track 3 towards SAE), Escalation back to 3. The menu at
  Escalation 5 offered placing and the tech race, no intervention, as the closed regions say.
- **Rare in play.** Hypersonics was entered 6 times in 100 Easy games, never in 150 Medium or 4 Hard games, so the
  Escalation link is almost never seen against the AI. Not a rules problem; the tech race's balance pass is already
  open in `docs/design/tech-race.md`.

### Intervention x Contingency draws

- **What I did.** Counted reshuffles around interventions and crises in the AI games, and read the log by hand.
- **What happened.** No inconsistency. About a quarter of interventions (1,096 of 4,509 in the Easy games) came next
  to a reshuffle. When an intervention in a battleground causes a crisis, the crisis draw comes from the same deck
  straight after; 198 of the 460 Easy crises had a reshuffle right beside them (95 between the intervention's draw
  and the crisis draw, 103 just after the crisis draw), always rebuilt before the next draw, never in the middle of
  one. LIO's Resilient
  institutions redraw shows as its own line ("set the 1 aside and drew again"). The bid's set-aside cards stay out
  until the next reshuffle, as written.

### Scoring x lasting effects

- **What I did.** Read the turn-end order on the engine and in the logs of the eight games.
- **What happened.** The order is the rules' order and the log follows it: turn-end reactions (the "at the end of
  this turn, spends 1 point placing influence" cards) run first, then the turn's ops changes end, then Credibility is
  counted, then Escalation falls, then on an era's last turn the regions score. So a turn-end placement can still
  take control just before the era scores, and a "worth 1 more" change is still in force for that placement (SARS
  relies on it). A gap at the track's end stops the game before the regions score. In the Hard game at 844x390 the
  game ended in the middle of Era 1's scoring, on its first region (Eastern Europe and Central Asia, SAE 11), and the
  game-over panel listed only that region, which is right. Lasting markers change only which way later cards read;
  none touches scoring.

### Missed deadlines

- **What I did.** On the host, a six-region match with each deadline rule: one side late on the bid, both late on
  the bid, one late on a placement.
- **What happened.**
  - Both late on the bid: draw on time, as written. Late on a placement under loss on time: that side loses, as
    written.
  - Under "the game plays for a late player", a side late on the **bid** bid its lowest number (1), lost the bid,
    then had all 7 opening influence placed for it in the first country of its list (Canada for LIO, which it then
    controls with 7 against stability 4). The stand-in then **kept playing for it through the whole of turn 1**:
    its opening card, both plays and their actions, 26 answers in all; it plays again itself from turn 2. The
    opening is "before turn 1" in the rules, but the engine counts it as part of turn 1, so the cover runs on.
    Owner question 3.
  - The stand-in never intervenes (its order is pass, realign, place, then intervene), so a covered turn is a
    certain credibility gap whenever Escalation is 4 or less: in the probe, LIO's covered turn 1 ended with "spent 0,
    short of 3". The late player loses a step of the track on top of the turn. Owner question 4.

## Smoothness

- **Stalls.** None. Every game ran to its end with no answer refused, no wait that never ended and no reload.
- **AI speed.** At Instant the longest wait for the AI in the browser was 0.38 s (Hard, phone); each of those games
  took 21-34 s. On the engine with no clock, Hard took 68 ms an answer on average and 636 ms at worst (a turn-10
  play). At the normal move speed (phone, Easy) the waits are the AI's moves playing out: up to 12.2 s between two of
  the player's decisions, often 5-9 s at an opening pick, with Skip on the banner. That game lasted 5 turns and
  3.5 minutes, 172 s of it watching the AI's moves. Not blocking; a full 10-turn game at that speed is long.
- **The games were short.** The scripted player is weak, so the AI pushed the track to its end by turn 3-5 in all
  six browser games, and the AI won every one. The later eras were reached in the engine games and in the logs of
  those, not on screen.
- **Animations and input.** No tap failed because something was still moving; the scripted player waits for "Your
  decision" before it taps, so this run cannot say whether a tap during a move is lost.
- **Deep zoom.** At the start of every turn at both sizes the map wheeled to its deepest zoom, settled, and the next
  tap on a glowing country (which zooms back out when it is off screen) worked. The lasting-effect chips sit over
  countries at deep zoom (already #1038).
- **Console.** No errors or warnings in any of the games.
- **Log against the board.** Every Escalation and score line follows on from the one before and ends at the state
  shown (0 breaks in the 254 engine games checked). Two small slips on screen, each an issue:
  - "LIO spent 1 points." and "SAE spent 1 points." on every 1-point spend (the plural is fixed).
  - During the opening the status strip says "Turn 1 of 10" and "Plays this turn: 0 of 4", while the rules and the
    log call it "before turn 1".

## Issues opened

- #1077 Log says "spent 1 points" for a 1-point spend.
- #1078 Status strip says Turn 1 and Plays 0 of 4 during the opening.

## Owner questions

1. **A gap no play could avoid.** At Escalation 3-4 a side can owe 2 intervention points while every country where
   its rival has influence is in a closed region, so no intervention is possible at all (16 of 404 gaps in the AI
   games, all LIO at Escalation 4, because five of SAE's eight opening countries are in the first two regions to
   close). Should a side with no legal intervention target for the whole turn be excused? **Recommendation:
   excuse it** (count the requirement as 0 for a side that never had a target that turn): a gap is meant to punish
   restraint, not geography, and the fix is one check at the count.
2. **A crisis raises the requirement.** A crisis drops Escalation from 6 to 3, so a turn that stood at the Brink (no
   requirement) ends owing 2. The side that caused the crisis usually meets it with the intervention that caused it;
   the rival, who rightly held back, has a gap. Should the count use the highest Escalation the turn reached instead
   of where it ends? **Recommendation: yes, the highest level reached this turn**: a turn that went to the Brink
   asked for restraint, and the side that pushed it over already pays the crisis.
3. **Late on the opening bid.** Under "the game plays for a late player", a side late on the bid is played for
   through the opening and all of turn 1, because the engine counts the opening as part of turn 1. The rules say the
   cover lasts "for the rest of the turn" and the opening is "before turn 1". Should the cover end with the opening?
   **Recommendation: yes, end it when the opening ends**, so the late player is back for turn 1's first pick with a
   fresh deadline; the opening already gets the stand-in's weak bid and placings.
4. **Played-for turns and Credibility.** The stand-in never intervenes, so every turn it covers ends in a credibility
   gap at Escalation 4 or less: the late player loses a track step on top of a turn of weak play. Should a turn the
   game played for a side be excused from Credibility? **Recommendation: yes, excuse covered turns**, as missing a
   deadline already costs the turn; the alternative is a stand-in that intervenes, which is more code for a rule
   meant to be simple.
