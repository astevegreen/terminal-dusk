# Tutorial

Promoted on 2026-11-27 from the Notion page "Tutorial outline", which the owner co-designed in chat that day. From
now on this file is the source of truth; edit it here. Each chapter teaches only rules
already decided in the other files in `docs/design/`; the tutorial adds no rule of its own.

## Shape (owner, 27 Nov 2026, in chat)

- **One real game, coached in chapters.** The tutorial is a real base-game match on the six-region map from the
  real starting position. Seven chapters are coached in the order the game reaches them. When the last chapter
  ends, the coaching stops and the game goes on as a normal game (owner: "One game, chapters").
- **Seven chapters, one mechanic each** (owner: "Seven lessons").
- **The learner plays LIO in every chapter**, against the Easy AI (owner: "Seven lessons", answering a question that
  set the lessons against the Easy AI; "LIO in every lesson"). SAE's ability is explained in chapter 7.
- **After the coaching, the full base game.** The learner plays on through Eras 2 and 3 to 2025 (owner: "The full
  base game").
- **Free players stop at Era 1's end.** They see the result and a "Full Game" unlock offer; owners of the full game
  play on (owner: "Stop at Era 1, offer unlock"). This keeps the 16 Oct product call that free players get the
  tutorial and the first era against the AI (docs/architecture.md, "Product calls"; docs/design/eras.md, "The free
  player's game").

## Chapters in game order

Before chapter 1 two hints show: who the two sides are and how to win, from the lesson's first frame, with the words
on the bid under it; then how placing works, from the learner's first opening influence ("Before turn 1: the two
sides" below; owner, 23 Dec 2026, in chat: "I approve your recommendations"). They are not numbered chapters, so the
chapter numbers the coaching quotes stay as they are.

1. **Lead cards and events** (turn 1, the lead card). Both sides pick in secret, and the picks are revealed
   together. The card with more action points goes first; on a tie, the side behind on the score track goes first
   (docs/design/core-loop.md, "A turn"). A lead card is used only for its event. SAE's event line stays until LIO's next play: it shows together
   with Maastricht's line, as SAE's event and LIO's come one straight after the other (owner, 28 Nov 2026, in chat:
   "Approve your recommendations").
2. **Influence and control** (turn 1, LIO's first play). Play a card for its action points and place influence
   where LIO already has influence, next to it, or next to its home box. A country is controlled when a side's
   influence is at least its stability and at least the rival's plus its stability. Placing in a country the
   rival controls costs 2 points.
3. **Rival cards** (turn 1, LIO's second play, which also teaches Credibility and intervenes, #1154). An SAE card can only be played for its points. Its event still
   happens, as SAE's event, and the player chooses whether it comes before or after the points are spent. The one
   exception, shown in chapter 6: points spent on the tech race cancel the event. Escalation is taught here too, as
   the learner chooses where to intervene for the first time (owner, 23 Dec 2026).
4. **Intervene and the Contingency deck** (turn 2, the first play). There are no dice: the player draws a card
   numbered 1 to 6 instead. Result = draw + points spent - 2 x the country's stability. Every draw is shown to both
   sides, and a used card stays out until that deck is reshuffled. An intervention in a battleground raises
   Escalation.
5. **Realigning** (turn 2, the second play). Escalation, taught in chapter 3, closes one
   region at 3, a second at 4 and a third at 5, falls by 1 at each turn's end, and at 6 causes a crisis that costs
   score. Credibility is taught in chapter 3, on turn 1's last play (#1154). Realign a country in a region that is still open.
6. **The tech race** (turn 3, LIO's first play, a card played for points; owner, 27 Nov 2026, in chat: "Yes",
   to LIO's first play of turn 3). The learner makes the attempt themselves (when the points pay the cost). Pay the step's cost, then
   draw: on 4 or more the marker moves one step. Each side may try once per turn. A rival card spent on the tech
   race has no event. The chapter explains what each step gives.
7. **Scoring, winning and the two abilities** (end of turn 3, when Era 1 scores). How each region scores (for
   present, ahead or every battleground, plus 1 for each battleground controlled, and the score track moves) is
   taught in chapter 4's first step, with turn 2's lead card (#1100), a turn before the first scoring. This chapter
   explains how a game is won, LIO's Resilient institutions and SAE's Unified command. After it the coaching stops.
   A free game ends at Era 1's scoring, so there chapter 7 shows at the game's end, beside the result (owner, 27 Nov
   2026, #701: "Show it at game end"). There the game is already over, so the last line reads "That's the
   coaching." (owner, 28 Nov 2026, in chat: "Approve your recommendations").

Turn 2's two LIO plays are chapters 4 and 5, and all of a play's points go to one action, so the tech race waits
for turn 3. Turn 3's second LIO play before the scoring is free, with light hints only.

## Cards dealt first (owner, 27 Nov 2026, in chat: "Approve as written")

The top 16 cards of the Era 1 draw pile are fixed, in this order; the other 13 Era 1 cards are shuffled as usual.

- **LIO's first hand (1-8):** e1-lio-001 Maastricht Treaty, e1-lio-004 NATO Enlargement 1999, e1-sae-008
  Primakov's U-turn, e1-lio-006 Desert Storm Coalition, e1-lio-002 Budapest Memorandum, e1-sae-004 Second Chechen
  War, e1-lio-012 Partnership for Peace, e1-lio-010 Arrest of Aldrich Ames.
- **SAE's first hand (9-16):** e1-sae-002 Handover of Hong Kong, e1-sae-001 Battle of Mogadishu, e1-sae-003 Golden
  Shield, e1-sae-005 The Hanssen Leak, e1-sae-009 Belgrade Embassy Bombing, e1-sae-013 Cox Report, e1-neu-003
  Ruble Default, e1-neu-001 Rwandan Genocide.
- SAE's lead card needs no script: the Easy AI scores ops + 2 x random (`packages/ai/src/easy.ts`), so Handover
  of Hong Kong (4 points) always beats the rest of SAE's hand (2 or fewer). SAE's hand holds no LIO cards and no
  "LIO chooses" cards.
- Chapters 1-6 name the card to play. Chapters 1-3 allow placing only, which keeps Crimea's SAE influence for
  chapter 4. The lead cards of turns 2 and 3 are coached steps inside chapters 4 and 6.

## Coaching words (owner, 27 Nov 2026, in chat: "Approve as written")

The coaching shows the quoted lines in this order.

**Numbers and places come from the live game** (owner, 27 Nov 2026, in chat: "Yes", to filling them in from the
game as it is played). SAE's play is not scripted, so the game can differ from the lines as written: Handover of
Hong Kong's points can clear Taiwan, and cards such as Rwandan Genocide make spends smaller for a turn. So every
number of points and every place a line quotes is filled in from the game at the moment the line shows. Chapter
1's "(Taiwan)" names the countries where LIO then has influence. If there are none, the line drops its
own-influence part and reads "You can place next to the United States (Mexico, Cuba, Canada)." (owner, 27 Nov
2026, in chat: "1", to dropping that part). While LIO is spending points, the places a line lists leave out any
country those points can't pay for (one SAE controls costs 2), and where that is all of them the list reads "none you
can pay for now" (playtest round 4, 23 Dec 2026; Claude's words, not the owner's). The
points use what the play really has: for example chapter 2's "4 to spend", chapter 3's arithmetic, chapter 4's "4
points" and the result it gives, chapter 5's "2 points" and chapter 6's "All 3 points". The rest of each line stays
as written. The country chapter 4 names as its "stability-2 country" (Crimea) is filled in the same way (#1080):
Escalation can close the region of the country a line names, so the line names Crimea while the intervention offers
it, else another stability-2 country the intervention offers (Claude's choice, not the owner's words; no word of the
line changes).

If SAE has played Rwandan Genocide this turn, it is one more term in chapter 3's arithmetic: "Before: 1, plus 1
from Maastricht, minus 1, minus 1 from Rwandan Genocide, and never below 1, gives 1 point." When before and after
give the same points, "After: you spend 2," becomes "After: you also spend 1, so here the order doesn't change your
points," and the line goes on "and the penalty only reaches ..." as written (owner, 27 Nov 2026, in chat: "I
approve your recommendation").

When Desert Storm Coalition's points are not 4, chapter 4's "With 4 points, a stability-2 country such as Crimea
gives a result equal to your draw." becomes "With 3 points, a stability-2 country such as Crimea gives a result 1
below your draw." ("2 below" at 2 points), with the points and the difference from the game (owner, 27 Nov 2026, in
chat: "Approve both"; #700). At 1 point it reads "3 below your draw", and at 5 points (SAE's turn-2 lead card can give
LIO 1 more) "With 5 points, a stability-2 country such as Crimea gives a result 1 above your draw." (owner, 27 Nov
2026, in chat, accepting the recommended words; #701).

A filled number of points always reads "1 point" or "N points": at 1, chapter 5 reads "Play Budapest Memorandum for
its 1 point and realign", and chapter 6's "All 3 points go to this one try, so any above the cost are lost." reads
"Your 1 point goes to this one try." (without "so any above the cost are lost", since nothing is left over). The
rest of each line stays as written (owner, 27 Nov 2026, in chat: "Approve both"; #701).

In chapter 6, Second Chechen War's points can fall below the cost of the step LIO would try: for example, SAE has
taken AI (pulling it back costs 2) and Rwandan Genocide has left the card 1 point. Then chapter 6 still explains the
track, but "Play Second Chechen War, SAE's card, on the tech race." becomes "Your 1 point can't pay this step's cost
of 2 this turn. Play Second Chechen War for its points and place influence instead: its event, SAE's, still
happens.", with the points and cost from the game, and the sentence "All 3 points go to this one try, so any above
the cost are lost." is left out, since there is no try (owner, 27 Nov 2026, in chat: "As you recommend"). In that
case "Played any other way, its event would give SAE 2 points and raise Escalation. Points spent on the tech race
cancel a rival card's event." becomes "Played this way, its
event gives SAE 2 points and raises Escalation. Points spent on the tech race would have cancelled it.", with the
points from the game, which keeps chapter 3's promise true (owner, 27 Nov 2026, in chat: "Approve").

When no country where SAE has influence is open to interventions or realignments (Escalation has closed their regions, or
SAE has no influence), chapters 3, 4 and 5 ask the learner to place influence instead of an action the game does not
offer (owner, 23 Dec 2026, in chat: "1", to adding that line; the words below are Claude's, not the owner's):

- Chapter 3's Credibility line ends "This is your last play of the turn, but no country where SAE has influence is open
  to interventions now, so place influence instead. Chapter 4 explains how an intervention is decided."
- Chapter 3's order line reads "You choose whether the event comes before or after you spend. It makes you spend 1 fewer
  for the rest of the turn. Before: you spend 1 point. After: you spend 2 points, and the penalty only reaches spends
  later this turn, when you have no plays left. Chapter 6 shows the one exception: points spent on the tech race cancel
  the event. Choose After."
- Chapter 3's Escalation line adds "No country where SAE has influence is open to interventions now, so place influence
  instead."
- Chapter 4's play: "No country where SAE has influence is open to interventions now, so play Desert Storm Coalition for
  its 4 points and place influence instead. Placing is never blocked."
- Chapter 4's action: "No country where SAE has influence is open to interventions now, so place influence instead. When
  you can intervene, there are no dice: you draw a card numbered 1 to 6 from your Contingency deck. Result = draw +
  points spent - 2 x the country's stability. If the result is above 0, SAE loses that much influence there, and what is
  left over becomes yours. An intervention in a battleground raises Escalation by 1."
- Chapter 5's play, after its Escalation line: "No country where SAE has influence is open to realignments now, so play
  Budapest Memorandum for its 2 points and place influence instead."
- Chapter 5's action starts "No country where SAE has influence is open to realignments now, so place influence instead.
  When you can realign, both sides draw." and goes on as written.

The coach's button that ends all the coaching says "End coaching" (owner, 23 Dec 2026, in chat: "1"). It said "Skip"
until then, which read as skipping one step.

**Before turn 1: the two sides** (a hint from the lesson's first frame, on the status strip, until the learner's first
opening influence is asked. The words on the bid show under it: see The opening before turn 1. The owner approved the
opening's words on 23 Dec 2026, in chat: I approve your recommendations. Until then a longer Escalation line (#1100)
showed here; it now shows in chapter 3, just before the first intervention, and its list of regions in chapter 5.)

- "You lead LIO, the Liberal International Order: the US-led bloc. Your rival is SAE, the Strategic Authoritarian
  Entente: Russia and China as one side. Control countries to move the score track your way. Reach your end and you
  win at once; otherwise, the side it leans towards after 2025 wins."
- In the free edition the last clause reads instead: this game ends after Era 1 scores: the side the track leans
  towards wins. (The owner approved saying that the free game ends after Era 1; this sentence is Claude's, made from
  chapter 7's approved words.)

**Before turn 1: opening influence** (a hint from the learner's first opening influence until the first lead card is
asked)

- "Each influence costs 1 point and goes in your own opening countries. On a country, the left number is your
  influence, the middle is its stability and the right is SAE's influence. You control it when yours is at least its
  stability, and at least SAE's influence plus its stability."

**1. Lead cards and events** (turn 1 lead card; play Maastricht Treaty)

- "Each turn starts with a lead card. You and SAE each pick one in secret, then both are shown together. A
  lead card is used only for its event: its action points are not spent. Pick Maastricht Treaty."
- With LIO's event, shown together with the next line: "SAE picked Handover of Hong Kong. The card with more action points goes first: Hong Kong has 4
  and Maastricht 2, so SAE's event happens first. On a tie, the side behind on the score
  track goes first; with the track level, LIO goes first on odd turns and SAE on even turns."
- "Maastricht gives you 1 point now. You can place where you already have influence (Taiwan), next to it, or next
  to the United States (Mexico, Cuba, Canada). For the rest of this turn, each time you spend points, you spend 1
  more."

**2. Influence and control** (turn 1, LIO's first play; NATO Enlargement 1999, placing)

- "Now the card plays: LIO, SAE, LIO, SAE. Play NATO Enlargement 1999 for its points: 3, plus 1 from Maastricht, so
  4 to spend. All of a play's points go to one action."
- "You control a country when your influence there is at least its stability, and at least SAE's influence plus its
  stability. Mexico has stability 2: 2 influence controls it. Placing in a country SAE controls costs 2 points for
  each influence. Where you can place is fixed when the play starts."

**3. Rival cards** (turn 1, LIO's second play; Primakov's U-turn, intervening; Credibility is taught here, owner,
12 Dec 2026, #1154, approved the move of the Credibility line to turn 1's last play, letting that play intervene; the new sentences are worker-written under the owner's decision 1 on wording, and `git revert` is the safety net)

- "Primakov's U-turn is SAE's card. You can play it only for its points, and its event still happens, as SAE's
  event."
- "Credibility: at each turn's end, each side must have spent intervention points that turn: 2 if the turn's highest
  Escalation was 0 to 4, and none if it reached 5 or 6, even if it fell back. A side that falls short gives its
  rival 1 step on the score track, unless it had no target all turn or the game played for it. Placing influence,
  realigning, playing a card for its event and the tech race do not count. This is your last play of the turn and
  you have spent nothing on interventions yet, so use it to intervene: pick Intervene, then any country where SAE
  has influence. Chapter 4 explains how an intervention is decided."
- "You choose whether the event comes before or after you spend. It makes you spend 1 fewer for the rest of the
  turn. Before: 1, plus 1 from Maastricht, minus 1, gives 1 point. After: you spend 2, and the penalty only reaches
  spends later this turn, when you have no plays left. Chapter 6 shows the one exception: points spent on the tech
  race cancel the event. Choose After: Credibility asks 2 points spent on interventions this turn, and Before
  leaves you 1 point."
- As the learner chooses the action, just before the first intervention, on the status strip (owner, 23 Dec 2026):
  "Intervening in a battleground raises Escalation by 1. From 3 it closes regions to interventions and realignments,
  one more at each step. At 6 there is a crisis, which costs score to whoever caused it. It falls by 1 at each turn's
  end."
- When Before and After leave the same points (Rwandan Genocide in force), the last sentence reads instead: Either
  way you spend 1 point, short of the 2 that Credibility asks, so this turn ends with a credibility gap: 1 step to
  SAE.

**4. Intervene and the Contingency deck** (turn 2)

- Lead card (play Partnership for Peace): "Turn 2: both hands fill back up to 8. Pick Partnership for Peace, and keep
  Desert Storm Coalition, Budapest Memorandum and Second Chechen War for the next chapters."
- Shown together with it, so era scoring is taught before turn 3, where Era 1 first scores (#1100; moved from chapter
  7's first line, which now starts with At the end of turn 3, awaiting the owner's word-for-word approval): "At the end
  of turn 3, Era 1 is over, and every region scores in turn. In each region a side scores only its highest level:
  present (it controls at least one country), ahead (more countries and more battlegrounds than its rival), or every
  battleground. Each battleground controlled adds 1. The score track moves by the difference, but one era's scoring
  moves it at most 10 steps." (The last clause added for #1096's cap, 11 Dec 2026; awaiting the owner's
  word-for-word approval.)
- "Play Desert Storm Coalition for its 4 points and intervene in any country where SAE has influence. It doesn't
  need to be next to yours."
- "There are no dice: you draw a card numbered 1 to 6 from your Contingency deck. Result = draw + points spent - 2 x
  the country's stability. If the result is above 0, SAE loses that much influence there, and what is left over
  becomes yours. With 4 points, a stability-2 country such as Crimea gives a result equal to your draw. An
  intervention in a battleground raises Escalation by 1."
- After the draw: "Both sides see every draw. A used card stays out until the deck is reshuffled, when two are left,
  so a low draw now means higher ones are still to come."

**5. Realigning** (turn 2, LIO's second play; Budapest Memorandum, realign)

- Shown together with the next line (owner, 23 Dec 2026; chapter 3 says what Escalation is): "At Escalation 3, Eastern
  Europe and Central Asia closes to interventions and realignments. At 4, East and South Asia closes as well, and at
  5, Europe. Placing is never blocked."
- "Play Budapest Memorandum for its 2 points and realign: each point is one attempt, on a country where SAE has
  influence, in a region that is still open."
- "Both sides draw. Each side adds 1 for each neighbouring country it controls, 1 if it has more influence there,
  and 1 if its home box touches the country. The higher total wins, and the loser loses the difference in
  influence. A tie changes nothing, and you may stop early. Next to Russia or China, SAE's home box gives it +1."

**6. The tech race** (turn 3)

- Lead card (play Arrest of Aldrich Ames): "Turn 3, the last of Era 1. Pick Arrest of Aldrich Ames: its event shows
  you SAE's hand."
- "Play Second Chechen War, SAE's card, on the tech race. Played any other way, its event would give SAE 2 points and
  raise Escalation. Points spent on the tech race cancel a rival card's event."
- "One shared marker starts at parity. Moving it toward your side costs 1 for Networks and Orbit, 2 for AI, 3 for
  Hypersonics and 4 for Quantum Computing. Pulling SAE's lead back costs what SAE's step cost. All 3 points go to
  this one try, so any above the cost are lost. Draw: on 4 or more, the marker moves one step. Each side may try
  once per turn."
- "While the marker is on your side, you hold its step and every step below it. Networks and Orbit gives +1 in your
  realignments, and AI gives +1 on your interventions. Hypersonics gives an extra card play at the end of each turn,
  and reaching it raises Escalation. Quantum Computing makes SAE pick its lead card first, where you can see it,
  and moves the score 1 your way at each era's end. The first side to reach each step gets +1 on its next tech race
  draw."
- Hint (turn 3, LIO's second play): "Your last play before Era 1 scores: look for regions where you are close to
  present or ahead."

**7. Scoring, winning and the abilities** (end of turn 3)

- (Chapter 7's first line, the one that begins Era 1 is over, is taught in turn 2 now, with chapter 4's lead card.)
- "You win at once by reaching your end of the track. Otherwise, after 2025 scores, the side the track leans towards
  wins. If it's even, the side ahead on the tech race wins, and if that's even too, it's a draw."
- In the free edition (the game over), the first line reads instead: You win at once by reaching your end of the
  track. Otherwise, this game ends after Era 1 scores: the side the track leans towards wins. If it's even, the side
  ahead on the tech race wins, and if that's even too, it's a draw. The full game runs to 2025. (owner, 12 Dec 2026,
  #1154, for the sentence: This game ends after Era 1 scores, the side the track leans towards wins, the full game runs to 2025.)
- "LIO's ability, Resilient institutions: the first time each turn a draw from your own deck for a card's event shows a 1, it is set
  aside and you draw again, unless that 1 is already your best result. A crisis draw never sets a 1 aside. SAE's ability, Unified command: after SAE plays its own card for its event, its next card
  played for points that turn counts 1 more." (The Resilient institutions sentence was reworded on 18 Dec 2026 to match
  the rule, #1201: worker-written, and `git revert` is the safety net.)
- "That's the coaching. From here it's a normal game."
  In the free edition the game is already over by then, so this line drops its second sentence (owner, 28 Nov 2026;
  see chapter 7 in the chapter list).

**If an ability fires before chapter 7** (the engine's `abilityRedraw` and `abilityBonus` events,
`packages/engine/src/abilityTypes.ts`), a hint shows:

- "Resilient institutions set your 1 aside, and you drew again. Chapter 7 explains."
- "Unified command: SAE's card played for points counted 1 more. Chapter 7 explains."

If LIO ends a turn with a Credibility gap before chapter 7 (turn 1 if the learner skips the intervention, or turn 3), a hint shows (#1074; worker-written under the owner's decision 1 on wording, 18 Dec 2026):

- "Credibility gap: you spent fewer intervention points than the turn asked, so SAE gained 1 step on the score track. Chapter 3 explained it: intervene before the turn's last play is over."

**The opening before turn 1** (docs/design/core-loop.md, its section on the opening; #1073 asked for one line on
it). From LIO's first bid prompt (#1080), a hint shows through the winner's choice of order until the learner's first
opening influence, when the words on placing take its place (owner, 23 Dec 2026, in chat, who approved these words;
they shorten those of 11 and 19 Dec 2026):

- "First, a secret bid. You and SAE each pick a card from your own Contingency deck, and the higher number wins; a tie
  bids again. The winner chooses whether to place its opening influence first or second. The card you bid is out until
  that deck reshuffles."

The hint stays until the first step of the next chapter shows (owner, 27 Nov 2026, in chat).
