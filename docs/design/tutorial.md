# Tutorial

Promoted on 2026-11-27 from the Notion page "Tutorial outline", which the owner co-designed in chat that day. From
now on this file is the source of truth; edit it here. The tutorial teaches only rules already decided in the other
files in `docs/design/`; it adds no rule of its own.

## Shape (owner, 24 Dec 2026, in chat: "i approve it", to the lighter tutorial)

All 15 testers of playtest round 5 said the first tutorial was too much text, and 12 stopped by the start of turn 2. So
it is shorter:

- **Turn 1 is coached. After that the learner plays, and a short tip shows the first time something new happens.** Until
  then the tutorial coached seven chapters through all three turns.
- **One idea in each box, 25 words at most.** A "Why?" button opens the fuller words, for the player who wants them.
- **Boxes count.** The title says "3 of 9", and the button says "OK".
- **From turn 2 every card and action is open.** Realigning, the tech race, scoring and Escalation wait until they come
  up; a learner who never meets a rule never reads about it.

What stays from the first tutorial (owner, 27 Nov 2026, in chat):

- **One real game**: a real base-game match on the six-region map from the real starting position. When the coaching
  ends, the game goes on as a normal game (owner: "One game, chapters").
- **The learner plays LIO**, against the Easy AI.
- **After the coaching, the full base game.** The learner plays on through Eras 2 and 3 to 2025 (owner: "The full base
  game").
- **Free players stop at Era 1's end.** They see the result and a "Full Game" unlock offer; owners of the full game
  play on (owner: "Stop at Era 1, offer unlock"). This keeps the 16 Oct product call that free players get the
  tutorial and the first era against the AI (docs/architecture.md, "Product calls"; docs/design/eras.md, "The free
  player's game").
- **"End coaching"** ends all the coaching at any time (owner, 23 Dec 2026, in chat: "1").

What it costs: a learner may finish without trying a realignment or the tech race. The tips say both exist.

## How a box and a tip behave

- A box stays until the learner does what it asks. OK folds it to the "Coach" tab; on the goal, OK brings the next box
  at once. The goal waits for OK or the learner's bid, whatever the rival does.
- The bid's box goes once the bid has a winner, and stays through a tie. The placing box goes once SAE places after the
  learner, or at the first lead card.
- A box that names one card or action allows only that one. A tip never limits anything.
- A tip shows once. OK, or doing what it is about, takes it away; a tip still waiting shows next.
- What the coach says is true of the board as it is. The words on the first battleground, the points Credibility asks,
  the closed regions and the crisis follow each change, and a tip goes once it is no longer so: the learner has paid,
  the regions are open again, or Escalation has fallen. A tip that goes that way before the learner's next decision may
  come once more, as it may have been up too briefly to read.
- When Era 1 scores, its line shows while the scoring plays, then the end line.

## Cards dealt first (owner, 27 Nov 2026, in chat: "Approve as written"; the cards, 24 Dec 2026)

The top 16 cards of the Era 1 draw pile are fixed, in this order; the other 13 Era 1 cards are shuffled as usual.
They changed with batch 6 of the card overhaul (#1106), when four of the old 16 left the deck.

- **LIO's first hand (1-8):** e1-lio-001 Maastricht Treaty, e1-lio-004 NATO Enlargement 1999, e1-sae-001 Battle of
  Mogadishu, e1-lio-006 Desert Storm Coalition, e1-lio-002 Budapest Memorandum, e1-sae-010 Hainan Island Incident,
  e1-lio-013 Oslo Accords, e1-lio-010 Arrest of Aldrich Ames.
- **SAE's first hand (9-16):** e1-sae-002 Handover of Hong Kong, e1-sae-006 Shanghai Five, e1-sae-004 Second Chechen
  War, e1-sae-005 The Hanssen Leak, e1-neu-003 Ruble Default, e1-neu-009 Srebrenica and Dayton, e1-neu-007 First Crew
  on the ISS, e1-neu-011 Embassy Bombings.
- SAE's lead card is always Handover of Hong Kong: the lesson names it (`rivalLead`), and it is played in place of
  the Easy AI's own pick, so chance cannot pick another card of the hand. The rest of SAE's play is the Easy AI's.
  SAE's hand holds no LIO cards and no "LIO chooses" cards.
- Turn 1's boxes name the card to play: Maastricht Treaty, NATO Enlargement 1999, then Battle of Mogadishu. The first
  two plays allow placing only, which keeps SAE's influence for the first intervention. From turn 2 no card is named.

## Coaching words

The owner approved each box and tip's own words on 24 Dec 2026. The words behind "Why?" are the longer ones approved
between 27 Nov and 23 Dec 2026, without their mentions of chapters and with the tie rule of #1256. Some are not the
owner's own words, or still wait for a word-for-word approval; `git revert` is the safety net:

- Changed to fit the boxes: the line on SAE's cards speaks of all of them, not of one card; the one on realigning opens
  with where to realign; the one on Before and After no longer gives Credibility as the reason, and where both give the same
  points it says so in other words; the one on the tech race says "All the points", not "All 3 points".
- Changed after playtest round 6 (24 Dec 2026), to name the buttons on the screen: box 5 says to press Place influence,
  as no country glows before that; box 8 says "Points first" and "Event first", not "After" and "Before".
- Worker-written: the Credibility sentences (12 Dec 2026, #1154) and the one on Resilient institutions (18 Dec 2026,
  #1201).
- Boxes 7 and 8 name Battle of Mogadishu since batch 6 of the card overhaul, in the words the owner approved on 24 Dec
  2026 with the new cards (#1106). Box 8's versions for Srebrenica and Dayton and for First Crew on the ISS follow the
  older sentence, with their own names and sums (Claude's words, not the owner's).
- Awaiting word-for-word approval: how the regions score at the end of turn 3 (#1100, #1096).

**Numbers and places come from the live game** (owner, 27 Nov 2026, in chat: "Yes"). SAE's play is not scripted, so every
number of points and every place a line quotes is filled in from the game at the moment the line shows; below are
examples. While LIO is spending points, the places listed leave out any country those points can't pay for, and where
that is all of them the list reads "none you can pay for now" (playtest round 4, 23 Dec 2026; Claude's words, not the
owner's). A filled number of points always reads "1 point" or "N points" (owner, 27 Nov 2026).

### Turn 1: nine boxes

**1. The goal**

- "You lead LIO, the US-led bloc, against SAE: Russia and China. Control countries to pull the score your way."
- Why? "You lead LIO, the Liberal International Order: the US-led bloc. Your rival is SAE, the Strategic
  Authoritarian Entente: Russia and China as one side."
- Why? "You win at once by reaching your end of the score track. Otherwise, after 2025 scores, the side the track
  leans towards wins. If it's even, the side ahead on the tech race wins, and if that's even too, it's a draw."

**2. The bid**

- "First, a secret bid. Pick a number card: the higher number chooses who places first."
- Why? "You and SAE each pick a card from your own Contingency deck, and the higher number wins; a tie bids again.
  The winner chooses whether to place its opening influence first or second. The card you bid is out until that deck
  reshuffles."

**3. Placing influence**

- "Tap a glowing country to add influence. The middle number is what you need to control it."
- Why? "Each influence costs 1 point and goes in your own opening countries. On a country, the left number is your
  influence, the middle is its stability and the right is SAE's influence. You control it when yours is at least its
  stability, and at least SAE's influence plus its stability."

**4. The lead card**

- "You and SAE each pick a card in secret. Pick Maastricht Treaty: its event happens for you."
- Why? "Each turn starts with a lead card. You and SAE each pick one in secret, then both are shown together. A lead
  card is used only for its event: its action points are not spent."

**5. An event**

- "You have 1 point. Press Place influence, then tap a glowing country. For the rest of this turn, your plays are
  worth 1 more."
- Why? "SAE picked Handover of Hong Kong. The card with more action points goes first: Hong Kong has 4 and
  Maastricht 2, so SAE's event happens first. On a tie, the side behind on the score track goes first; with the
  track level, LIO goes first on odd turns and SAE on even turns."
- Why? "You can place where you already have influence (Taiwan), next to it, or next to the United States (Mexico,
  Cuba, Canada)."

**6. Playing for points**

- "Now play NATO Enlargement 1999 for its points. You get 4 to place."
- Why? "Now the card plays: LIO, SAE, LIO, SAE. All of a play's points go to one action."

On the map, beside Mexico, or beside the first battleground these points can win when Mexico isn't one:

- "2 more influence makes Mexico yours. The yellow mark means a battleground: worth extra when regions score."
- Why? "You control a country when your influence there is at least its stability, and at least SAE's influence plus
  its stability. Placing in a country SAE controls costs 2 points for each influence. Where you can place is fixed
  when the play starts."

**7. SAE's card**

- "Battle of Mogadishu is SAE's card. You can use its points, but SAE still gets its event."
- Why? "You can play SAE's cards only for their points, and their events still happen, as SAE's events. The one
  exception: points spent on the tech race cancel the event."

**8. Before or after**

- "Choose Points first, so you spend 3 points now instead of 2."
- Why? "You choose whether the event comes before or after you spend. It makes you spend 1 fewer for the rest of the
  turn. Event first: 2, plus 1 from Maastricht, minus 1, gives 2 points. Points first: you spend 3 points, and the
  penalty only reaches spends later this turn, when you have no plays left."

**9. Hitting back**

- "Intervene where SAE has influence: you draw a number, and high enough removes some. Each country shows the draw
  you need."
- Why? "There are no dice: you draw a card numbered 1 to 6 from your Contingency deck. Result = draw + points
  spent - 2 x the country's stability. If the result is above 0, SAE loses that much influence there, and what is left
  over becomes yours. Both sides see every draw. A used card stays out until the deck is reshuffled, when two are
  left."
- Why? "Intervening in a battleground raises Escalation by 1. From 3 it closes regions to interventions and
  realignments, one more at each step. At 6 there is a crisis, which costs score to whoever caused it. It falls by 1
  at each turn's end."
- Why? "Credibility: at each turn's end, each side must have spent intervention points that turn: 2 if the turn's
  highest Escalation was 0 to 4, and none if it reached 5 or 6, even if it fell back. A side that falls short gives
  its rival 1 step on the score track, unless it had no target all turn or the game played for it. Placing
  influence, realigning, playing a card for its event and the tech race do not count."

### When the game differs

Only the lines that change are listed.

The free edition, whose game ends after Era 1 (box 1):

- Why? "You win at once by reaching your end of the score track. Otherwise, this game ends after Era 1 scores: the
  side the track leans towards wins. If it's even, the side ahead on the tech race wins, and if that's even too,
  it's a draw. The full game runs to 2025."

LIO has no influence (box 5):

- Why? "You can place next to the United States (Mexico, Cuba, Canada)."

These points win no battleground (box 6):

- "The yellow mark means a battleground: worth extra when regions score."

Srebrenica and Dayton in force (box 8):

- "Choose Points first, so you spend 2 points now instead of 1."
- Why? "You choose whether the event comes before or after you spend. It makes you spend 1 fewer for the rest of the
  turn. Event first: 2, plus 1 from Maastricht, minus 1, minus 1 from Srebrenica and Dayton, and never below 1, gives
  1 point. Points first: you spend 2 points, and the penalty only reaches spends later this turn, when you have no plays
  left."

First Crew on the ISS in force (box 8):

- "Choose Points first, so you spend 4 points now instead of 3."
- Why? "You choose whether the event comes before or after you spend. It makes you spend 1 fewer for the rest of the
  turn. Event first: 2, plus 1 from Maastricht, minus 1, plus 1 from First Crew on the ISS, gives 3 points. Points
  first: you spend 4 points, and the penalty only reaches spends later this turn, when you have no plays left."

No country is open to interventions (box 9):

- "No country is open to interventions now, so place influence instead."

### Tips

Each shows once, from turn 2.

**As turn 2 starts**

- "That's the basics. From here you choose; tips appear when something new happens."

**After it**

- "Every region scores after turn 3. Control countries in each one, and more than SAE where you can."
- Why? "At the end of turn 3, Era 1 is over, and every region scores in turn. In each region a side scores only its
  highest level: present (it controls at least one country), ahead (more countries and more battlegrounds than its
  rival), or every battleground. Each battleground controlled adds 1. The score track moves by the difference, but
  one era's scoring moves it at most 10 steps."

**The first card played for points in turn 2, when it can realign**

- "New: Realign. Each point is one try. Both sides draw, and the higher total cuts the other's influence."
- Why? "Realign a country where SAE has influence. Both sides draw. Each side adds 1 for each neighbouring country
  it controls, 1 if it has more influence there, and 1 if its home box touches the country. The higher total wins,
  and the loser loses the difference in influence. A tie changes nothing, and you may stop early. Next to Russia or
  China, SAE's home box gives it +1."

**Turn 2's last play, with intervention points still owed**

- "Spend 2 more points on interventions this turn, or SAE gains 1 step. That's Credibility."
- Why? "Credibility: at each turn's end, each side must have spent intervention points that turn: 2 if the turn's
  highest Escalation was 0 to 4, and none if it reached 5 or 6, even if it fell back. A side that falls short gives
  its rival 1 step on the score track, unless it had no target all turn or the game played for it. Placing
  influence, realigning, playing a card for its event and the tech race do not count."

**Escalation closes a region**

- "Escalation 3 closes Eastern Europe and Central Asia to interventions and realignments. You can still place
  there."
- Why? "At Escalation 3, Eastern Europe and Central Asia closes to interventions and realignments. At 4, East and
  South Asia closes as well, and at 5, Europe. Placing is never blocked. Escalation falls by 1 at each turn's end."

**Escalation reaches 5**

- "One more step is a crisis, and it costs score to whoever causes it."
- Why? "Intervening in a battleground raises Escalation by 1. From 3 it closes regions to interventions and
  realignments, one more at each step. At 6 there is a crisis, which costs score to whoever caused it. It falls by 1
  at each turn's end."

**The first card played for points in turn 3, when the tech race can be paid**

- "New: the tech race. Draw 4 or more to move ahead. Using SAE's card here cancels its event."
- Why? "One shared marker starts at parity. Moving it toward your side costs 1 for Networks and Orbit, 2 for AI, 3
  for Hypersonics and 4 for Quantum Computing. Pulling SAE's lead back costs what SAE's step cost. All the points go
  to this one try, so any above the cost are lost. Each side may try once per turn."
- Why? "While the marker is on your side, you hold its step and every step below it. Networks and Orbit gives +1 in
  your realignments, and AI gives +1 on your interventions. Hypersonics gives an extra card play at the end of each
  turn, and reaching it raises Escalation. Quantum Computing makes SAE pick its lead card first, where you can see
  it, and moves the score 1 your way at each era's end. The first side to reach each step gets +1 on its next tech
  race draw."

**LIO's ability is used**

- "Resilient institutions set your 1 aside, and you drew again."
- Why? "LIO's ability, Resilient institutions: the first time each turn a draw from your own deck for a card's event
  shows a 1, it is set aside and you draw again, unless that 1 is already your best result. A crisis draw never sets
  a 1 aside."

**SAE's ability is used**

- "Unified command: SAE's card played for points counted 1 more."
- Why? "SAE's ability, Unified command: after SAE plays its own card for its event, its next card played for points
  that turn counts 1 more."

**Era 1 scores**

- "Era 1 scores now, one region at a time."

### The end line

- "That's the coaching. From here it's a normal game."
- In the free edition the game is over by then, so it drops its second sentence (owner, 28 Nov 2026).

### With the List open

The List shows no glowing country, middle number or yellow mark, so boxes 3, 5 and 6 have words of their own while it is
open (27 Dec 2026 playtest; Claude's words, not the owner's). Only the lines that change are listed.

Box 3:

- "Tap a Place button to add 1 influence in its country. The number beside a name is how far ahead one side is there."
- Why? "Each influence costs 1 point and goes in your own opening countries. You control a country when your influence
  there is at least its stability, and at least SAE's influence plus its stability. Press a region's name to see each
  country's stability and both sides' influence."

Box 5:

- "You have 1 point. Press Place influence, then a Place button. For the rest of this turn, your plays are worth 1
  more."

Box 6, and when these points win no battleground:

- "2 more influence makes Mexico yours. It is a battleground: worth extra when regions score."
- "Some countries are battlegrounds: worth extra when regions score."

## How we know it works

The 15 testers of round 5 play again. The target: at least 10 of them get past turn 2 (3 did in round 5), and fewer than
5 complain about the amount of text. Results go in `docs/playtests/`.
