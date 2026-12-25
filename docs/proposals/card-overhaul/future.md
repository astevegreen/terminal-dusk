Proposal, not a rule

# The six future cards, redrafted: 2025 to 2027

The six optional future cards of the card overhaul (#1106), for the owner to approve as a whole. Nothing here is built.
The owner's answers and the roster are in [overhaul.md](../../design/cards/overhaul.md); the six cards the game has
today are at the end of [era-3.md](../../design/cards/era-3.md). It follows the approved [Era 1
specs](../../design/cards/overhaul-era-1.md), the approved Era 2 specs (#1271) and the draft for Era 3 (#1279), which is
not approved yet.

## The six at a glance

| Side    | Cards | Ops 1 | Ops 2 | Ops in all |
| ------- | ----- | ----- | ----- | ---------- |
| LIO     | 2     | 1     | 1     | 3          |
| SAE     | 2     | 1     | 1     | 3          |
| Neutral | 2     | 1     | 1     | 3          |

- **Kept 4, new 2, out 2,** as agreed. In: Raid on Caracas and Hormuz Closed. Out: Heat Dome Summer and Undersea Cable
  Patrols, which the game's files still hold until the cards are built. Their numbers (ef-neu-002, ef-lio-002) are never
  used again.
- **All four kept cards get a new effect.** Two were "1 point more or fewer each time you spend", and two were plain
  points.
- **Every card asks one question,** and five of the six act on named countries.
- **Nothing raises Escalation,** and no card sets a Lasting tag or is once-only.
- **No new steps** beyond the influence and score steps that the approved Era 1 cards already need.
- **Ops as today:** each side and the neutral cards have one card of 2 and one of 1.

## What these cards may say

- **Roles and places, never names.** No card names a living person or says what a leader wants.
- **Three cards are about real events:** Raid on Caracas and Hormuz Closed, which the owner chose, and Cable Cut in the
  Baltic. Their history notes give only what happened, and say where nothing is proved. The other three are trends.
- **What a side does with an answer is a move in a game,** not a claim about a state. The history note keeps apart what
  is known.
- **Names:** a card about a dated event ends in its year, as in Eras 1 to 3. A card about a trend has no year, so that
  it doesn't read like a news item. This keeps three of today's names as they are.
- **[era-3.md](../../design/cards/era-3.md) says that these notes describe trends, not dated events.** The two cards
  that the owner chose go beyond that, so the line changes when the cards are approved.

## When a future card is played

Only in the optional scenario that players see as "1991 to 2027". It has 11 turns, and the six cards are shuffled into
the draw pile at the start of turn 11, the last one. The base game never has them. So:

- **A future card has one turn to live.** It is a lead card or one of a side's two plays. Nothing it gives "for later"
  is ever used, except in the final scoring at the end of that turn.
- **Era 3's countries count.** The final scoring uses the same battlegrounds as Era 3.
- **Few are seen.** In 48 sampled games (Medium against Medium, today's deck, the code of 24 December 2026, commit
  ebc82bc2) 37 reached turn 11. On average 1.5 of the six were in the two hands there and 0.9 was used. See "For the
  owner".

What the 37 boards look like at the start of turn 11:

- **Escalation is at 4 in 32 games,** and at 5 for four plays in five. Eastern Europe and Central Asia, East and South
  Asia, and at 5 also Europe, are then closed to interventions and realignments. Placing influence is never closed.
- **The score is anywhere from 19 for SAE to 17 for LIO,** and within 3 of level in 14 games.
- **Still empty in every game:** Turkey, Iran, Saudi Arabia, South Africa, Finland, Estonia and Australia. SAE is never
  in Venezuela, and Brazil is nearly always empty. The new cards of Eras 1 to 3 will fill some of them.
- **India leans to SAE** (it controls it in 13 games), Taiwan to LIO (in 27), and Ukraine is contested.

## How the points are counted

The approved Era 1 yardstick with Era 3's battlegrounds, as in the Era 3 draft. Only the gap between the two sides
counts, and each sum is the average gain of one side over the other.

| What a card gives                                                   | Counted as |
| ------------------------------------------------------------------- | ---------- |
| 1 point to use                                                      | 1          |
| A spend that may also intervene, on top of its points               | 0.5        |
| 1 point that only places influence, or comes at the end of the turn | 0.85       |
| 1 point only for a few countries or one region                      | 0.8        |
| 1 influence in one of Era 3's battlegrounds / in another country    | 1 / 0.75   |
| 1 influence taken away, where the side may have none                | its chance |
| The score moving 1                                                  | 1          |
| A Lasting tag from an earlier card, there in a quarter of the games | a quarter  |

**The board figures** are how often each answer came out better by a clear margin on the 37 boards; the rest were close.
They are ranges, over a lead card at Escalation 4 and a play at 5, and over three ways of valuing a board:

1. almost only the final scoring counts, as nothing comes after it;
2. influence that doesn't score counts a little too, as it still blocks the rival's next play;
3. the first again, with a score step counted as a full point instead of about 0.4, which is what it weighs on these
   boards.

Each card's value "on the boards" is what it gains its side there, in points. That is the better guide: influence is
worth nothing where it changes nothing.

**Fuller boards.** The six were also played on the same boards with some influence added where the new cards of Eras 1
to 3 act (Venezuela, Brazil, Iran, Saudi Arabia, Turkey, Greece, India and Finland). Each card gives that result too.
The amounts are a guess, so they only show which way a card may drift.

## Notation

As in the Era 3 draft and [deck-plan.md](../../design/cards/deck-plan.md). `influence lio +3 in poland` adds LIO
influence there, wherever LIO's influence is. `place only` is a point that only places influence, and `in
regions(americas)` only there. `draw lio` draws a Contingency card, 1 to 6, from LIO's deck.

## LIO (2)

### ef-lio-001 · Allied Drone Wall · LIO · Ops 2

- **Event:** The allies on the eastern border agree to build a line of sensors and drones, and argue where it should end.
- **Design:** LIO holds its own border in strength, or carries the wall to a war zone where less of it goes further.
- **Playable:** `ask lio "Extend the wall to Ukraine?" -> v; if yes v { influence lio +2 in ukraine } else { influence lio +3 in poland }; on turnEnd { spend lio 2 }`
- **Card text:** LIO chooses whether to extend the wall to Ukraine. Yes: LIO adds 2 influence in Ukraine. No: LIO adds 3 influence in Poland. At the end of the turn, LIO gets 2 points for placing influence.
- **The choice (LIO):** Ukraine +2; Poland +3. "Yes" wins when SAE controls Ukraine: 2 more broke that control on 20 of the 37 boards. "No" wins when Poland has no controller: 3 more took it on 15. Boards: yes 32%, no 30%; on the rest neither changes a country, or both do. Fuller boards: yes 27%, no 35%.
- **Points:** LIO 4.2. On the boards 2.5 to 2.6; fuller boards 2.2.
- **History:** From 2024 NATO's eastern members announced joint plans for drone and sensor defences along the alliance's eastern frontier.
- **Theme:** alliances
- **Changed:** acts on Poland or Ukraine, by LIO's choice. It was 1 point now and 1 at the end of the turn.

### ef-lio-003 · Raid on Caracas 2026 · LIO · Ops 1 · new

- **Event:** American forces strike Caracas at night and fly the country's president out to face charges.
- **Design:** LIO gains Venezuela and the ground around it. SAE spends its answer on the world's opinion, or on a place of its own while eyes are elsewhere.
- **Playable:** `influence sae -2 in venezuela; influence lio +2 in venezuela; spend lio 2 in regions(americas) place only; ask sae "Condemn the raid?" -> v; if yes v { score sae +1 } else { influence sae +1 in taiwan; if has "precedent set" { influence sae +1 in taiwan } }`
- **Card text:** SAE loses 2 influence in Venezuela (or all it has), and LIO adds 2. LIO gets 2 points for placing influence in the Americas. Then SAE chooses whether to condemn the raid. Yes: the score moves 1 towards SAE. No: SAE adds 1 in Taiwan (2 if Precedent set is lasting).
- **The choice (SAE):** condemn +1; Taiwan +1.25. "Yes" wins in a close game, or when Taiwan is out of reach. "No" wins when 1 more in Taiwan breaks LIO's control, as on 24 of the 37 boards. Boards: yes 27 to 43%, no 35 to 62%. Fuller boards: yes 35%, no 62%. With Precedent set lasting: yes 27 to 38%, no 62%.
- **Points:** LIO 2.5 (3.6, less SAE's answer). On the boards 0.4 to 0.8, as the Americas are often LIO's already; fuller boards 1.4, where it drives SAE out of Venezuela.
- **History:** On 3 January 2026 United States forces struck targets in and around Caracas and captured Venezuela's president, who was flown to New York to face charges. Dozens of people were reported killed. China and Russia were among the governments that called it a breach of international law.
- **Theme:** energy, sovereignty
- **Why it is new:** the owner's pick. It is the only card of the six in the Americas.

## SAE (2)

### ef-sae-001 · Shadow Fleet · SAE · Ops 2

- **Event:** Old tankers with unknown owners carry sanctioned oil past the price cap.
- **Design:** Many of the old ships come from Greek owners. LIO lets the money flow, or squeezes the trade and pushes the oil, and the influence, towards India.
- **Playable:** `influence sae +2 in greece; ask lio "Enforce the price cap?" -> v; if yes v { influence sae +3 in india; spend sae 1 } else { spend sae 2 }`
- **Card text:** SAE adds 2 influence in Greece. Then LIO chooses whether to enforce the price cap on Russian oil. Yes: SAE adds 3 influence in India and gets 1 point to use. No: SAE gets 2 points to use on one action.
- **The choice (LIO):** enforce -4.5; let it be -2.5. On paper "yes" costs LIO more, but 3 in India change nothing where SAE controls it already or can't take it, and then SAE has only 1 free point instead of 2. "No" wins when India is open to SAE: 3 more took it on 16 of the 37 boards. Boards: yes 32 to 51%, no 22 to 27%. Fuller boards: yes 54 to 57%, no 19 to 24%.
- **Points:** SAE 5.5. On the boards 1.8 to 2.4; fuller boards 2.1 to 2.3.
- **History:** From 2022 a growing fleet of ageing, obscurely owned tankers carried Russian oil outside Western insurance and price-cap rules. Press investigations found that many of the ships had been bought from Greek owners. India became one of the largest buyers of that oil.
- **Theme:** energy, finance
- **Changed:** acts on Greece and India, and LIO decides instead of a draw. It was 2 points for SAE on 3 or more, or else 1 for LIO.

### ef-sae-002 · Cable Cut in the Baltic 2024 · SAE · Ops 1

- **Event:** A power line and data cables on the sea floor go dead, and a ship nearby has lost its anchor.
- **Design:** The coast feels exposed, and nobody has proved whether it was meant. LIO boards the ship, which provokes, or lets it sail, and its neighbours doubt it.
- **Playable:** `influence lio -2 in germany; ask lio "Board the ship?" -> v; if yes v { spend sae 1 } else { influence lio -1 in poland; influence sae +2 in poland }`
- **Card text:** LIO loses 2 influence in Germany (or all it has). Then LIO chooses whether to board the suspected ship. Yes: SAE gets 1 point to use. No: LIO loses 1 influence in Poland, and SAE adds 2 there.
- **The choice (LIO):** board -1.5; let it sail -2.7. "Yes" wins when Poland is contested. "No" wins when Poland is safe or lost, and 1 point would give SAE a country elsewhere. Boards: yes 32 to 46%, no 32 to 54%. Fuller boards: yes 22 to 24%, no 62%.
- **Points:** SAE 3. On the boards 0.5 to 0.9; fuller boards 0.7 to 0.8. LIO had influence in Germany on 18 of the 37 boards.
- **History:** On 25 December 2024 the Estlink 2 power cable and several data cables between Finland and Estonia were damaged. Finland boarded a tanker suspected of dragging its anchor across them. In November 2024 two other Baltic cables, one between Finland and Germany and one between Sweden and Lithuania, had been damaged as well. In 2025 a Finnish court dismissed the case against the ship's officers, as it had no jurisdiction.
- **Theme:** gray-zone
- **Changed:** acts on Germany and Poland, and LIO has a choice, which takes in Undersea Cable Patrols. It was 1 point fewer for LIO each time it spent.

## Neutral (2)

### ef-neu-001 · Open-Weight Model Leak · neutral · Ops 2

- **Event:** The files of a leading AI model turn up on a public forum, free for anyone to run.
- **Design:** Speed against secrecy. Ship the model at once and gain most, though the rival copies it, or lock it down and hope that nothing gets out.
- **Playable:** `if played lio { ask lio "Ship it now?" -> v; if yes v { spend sae 1; spend lio 3 } else { draw lio -> d; if d >= 4 { spend lio 2 } else { spend sae 1; spend lio 2 } } } else { ask sae "Ship it now?" -> v; if yes v { spend lio 1; spend sae 3 } else { draw sae -> d; if d >= 4 { spend sae 2 } else { spend lio 1; spend sae 2 } } }`
- **Card text:** The playing side chooses whether to ship its AI model now. Yes: the rival gets 1 point to use, then the playing side gets 3. No: draw from the playing side's deck. 4 or more: it gets 2 points to use. Otherwise the model leaks: the rival gets 1 point, then the playing side gets 2.
- **The choice (the playing side):** ship +2 (3.5, less 1.5); lock it down +1.75 (2.5, less 1.5 at even odds; +1.9 for LIO, which redraws a 1). "Yes" wins when a country needs all 3 points. "No" wins when 2 will do and 1 would help the rival. Boards: LIO yes 35 to 62%, no 16 to 49%; SAE yes 32 to 35%, no 24 to 41%. Fuller boards: LIO yes 22 to 32%, no 32%; SAE yes 51 to 68%, no 8 to 16%.
- **Points:** 1.9 for the side that plays it. On the boards 1.3 to 1.9 for LIO and 1.7 to 1.8 for SAE.
- **History:** From 2023 several leading AI developers released model weights openly, and leaked or open models spread capability far beyond their makers. Weights are the numbers a trained model runs on; once copied, they can't be called back.
- **Theme:** AI and technology
- **Changed:** a choice and a gamble. It was 1 extra point for both sides each time they spent.

### ef-neu-003 · Hormuz Closed 2026 · neutral · Ops 1 · new

- **Event:** War in the Gulf stops the tankers in the strait that carried a fifth of the world's oil.
- **Design:** The importers hurt first. LIO sends its navy to the Gulf, and SAE tests how far it can go near Taiwan, or LIO keeps it free and Iran holds the gate.
- **Playable:** `influence lio -2 in japan; ask lio "Escort the tankers?" -> v; if yes v { influence lio +3 in saudi-arabia; influence sae +2 in taiwan } else { influence sae +3 in iran; spend lio 1 }; if played lio { spend lio 2 place only } else { spend sae 2 place only }`
- **Card text:** LIO loses 2 influence in Japan (or all it has). Then LIO chooses whether to escort the tankers. Yes: LIO adds 3 in Saudi Arabia, and SAE adds 2 in Taiwan. No: SAE adds 3 in Iran, and LIO gets 1 point to use. Last, the playing side gets 2 points for placing influence.
- **The choice (LIO):** escort +0.25 (2.25, less 2); stay away -1.5 (1.5, less 3). "Yes" wins when Taiwan is safe or lost anyway, or when Iran would give SAE the region. "No" wins when 2 more for SAE would free Taiwan, or when SAE is strong in Iran already. Boards: yes 35 to 54%, no 38 to 54%. Fuller boards: yes 8 to 38%, no 49 to 86%.
- **Points:** SAE 1.4, and 1.7 for the side that plays it. On the boards LIO gains 1.2 to 1.4 when it plays the card, and SAE 1.8 to 2 when it does; fuller boards 1.1 to 1.3 and 1.6 to 1.8.
- **History:** On 28 February 2026 the United States and Israel began air strikes on Iran. In early March shipping through the Strait of Hormuz, which had carried about a fifth of the world's oil, almost stopped.
- **Theme:** energy
- **Why it is new:** the owner's pick. The note stops in March 2026 on purpose, and should be read again just before the card is built. So should the choice, against the final Era 3 cards on Iran and Saudi Arabia.

## Points tally

| LIO               | Today   | New     | SAE          | Today    | New     |
| ----------------- | ------- | ------- | ------------ | -------- | ------- |
| Allied Drone Wall | 2.35    | 4.2     | Shadow Fleet | 1.2      | 5.5     |
| Raid on Caracas   | -       | 2.5     | Cable Cut    | 1.25     | 3       |
| Cable Patrols     | 1.25    | out     |              |          |         |
| **Total**         | **3.6** | **6.7** | **Total**    | **2.45** | **8.5** |

- **On the boards LIO's two cards come to 2.9 to 3.4 points and SAE's to 2.3 to 3.3.** LIO is ahead by 0.1 to 1. On
  fuller boards it is ahead by 0.6 to 0.8.
- **On paper SAE is ahead by 1.8,** mostly from Shadow Fleet's 3 influence in India, which often change nothing.
- **Against playing the card for its Ops:** the two Ops 2 cards are worth about as much as their 2 points or more, and
  so is Hormuz Closed for its 1. Raid on Caracas and Cable Cut are worth less than their point early in the turn, and
  about the same late in it.
- **The neutral cards** help the side that plays them, Hormuz Closed a little more when that is SAE.
- **A third check** used the 125 boards at the start of turn 10 of the Era 3 test games, and the same games after two
  turns of the drafted Era 3 cards. No answer is better on 85% of the boards under all three ways of valuing them.
- This is arithmetic, not play.

## Links to the earlier eras

- **Precedent set** (Kosovo Declares Independence, Era 2, if LIO recognises it) is read by Raid on Caracas.
- **No other tag** fits a card that lives for one turn.
- **Story only:** AI Compute Race and Open-Weight Model Leak, Natanz Revealed and Hormuz Closed, Full-Scale Invasion and
  Shadow Fleet.

## Not the same as an earlier card

- **Open-Weight Model Leak** and AI Compute Race are both about AI. There, both sides guess in secret, and the score
  moves. Here one side chooses in the open, and the risk is a leak.
- **Raid on Caracas** is closest to Libya 2011: LIO adds 2 in the country, and one answer moves the score. There LIO
  decides whether to stay; here SAE decides how to answer, and LIO's points are for the Americas only.
- **Cable Cut** and South China Sea Islands are both about ships near a coast. That one is a gamble on a draw; this one
  has no draw.

## For the owner

**Should more of these cards be seen?** Today a game to 2027 puts one or two of the six in
the players' hands, and about one is used, all on the last turn.

1. **Let the four older cards enter on turn 10 and the two of 2026 on turn 11 (recommended).** Turn 10 is 2022 to 2025,
   when the drone wall, the shadow fleet, the cable cut and the model leaks began, so it fits the calendar. Those four
   would probably be drawn about twice as often (not tested). It changes your decision of 21 November that all six enter
   on turn 11. It is mostly scenario data, plus a small change to the check that refuses two eras with the same name.
2. **Leave it as it is.** No work, and the cards stay a rare surprise.
3. **Put the six on top of the draw pile at turn 11, in random order.** Each side draws about three cards there, so
   nearly all six would be in someone's hand, though not all are played. But both players would then know which cards the
   rival holds, and it changes the rule that new cards are shuffled into the pile.

The cards' texts work with any of the three. With option 1 the four older cards have two turns to live, and their notes
above change.
