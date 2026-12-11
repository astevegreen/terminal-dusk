# Playtest (a): a new player, 11 Dec 2026

The player knows none of the rules and learns only from what the game shows: the tutorial, prompts, the log and hints.
No design docs were read. Each confusion is written as **expected / what happened / what would have told me**.

## Setup and limits

- Build: `origin/main` at 229de8ba, `pnpm dev` on port 5174, the home page (`/`).
- Played: the Tutorial (Easy, LIO), then "Play against the AI" on Easy (LIO, 1280x800), Medium (SAE, 844x390) and
  Hard (LIO, 1280x800). Without online sign-in "Play against the AI" is the free game: The Thaw, Era 1, 3 turns, 2
  plays a turn, on the six-region map. The base game's later eras are reachable only through Test mode, so Era 2 and 3
  were not played.
- The tutorial and every opening (bid, reveal, placements) were played by hand. After the opening, most turns of the
  three AI games were played by a simple script in the page (own card for points, rival card when rivals outnumber own,
  intervene once a turn, otherwise place influence on the best glowing country). So the results below say whether a
  game runs to its end, not who is stronger.
- Sizes: 1280x800 and 844x390 in the app's browser. Deep zoom at phone density 2 and 3 (844x390) and on a large screen
  (2560x1440) with Playwright, wheel-zooming into the Middle East at the placement prompt.
- A mouse click never zoomed the map in any check. The map does pan and zoom by itself to follow the AI's placements
  during the opening, and goes back to the whole map at a phase change.

## Issues opened

| #     | What                                                                                                  |
| ----- | ----------------------------------------------------------------------------------------------------- |
| #1080 | Tutorial coach: first bid shows a heading only; stale step; an example country that is closed         |
| #1081 | Tutorial coach panel covers the glowing countries; chips and the "SAE played" banner cover the coach  |
| #1082 | Details panel runs past the right edge at 1280x800                                                    |
| #1083 | Tech race on a rival card: "SAE's event happens" and an order question, though the event is cancelled |
| #1084 | Tutorial ends with no Game over panel (seen once)                                                     |
| #1085 | Credibility: nothing on screen shows this turn's intervention spend                                   |
| #1086 | Opening bid result disappears in under a second                                                       |
| #1087 | Region zoom: header, move banner and attribution cover plaques                                        |
| #1088 | Score track: screen-reader text says "LIO wins at -20", the screen says "LIO +20"                     |

Already open, seen again: #1077 ("spent 1 points"), #1078 (strip says Turn 1 during the opening), #1038 (lasting chips
over countries).

## The tutorial's opening line

**Expected:** a first line that says what the game is and what I am about to do.
**What happened:** the first screen is the bid prompt, "LIO: bid a Contingency card in secret. The higher number places
second", with buttons Bid 1 to Bid 6. The coach panel shows only its heading, "Opening cards and events", with no text.
"Next" folds it into a "Coach" tab. The explanation ("Before turn 1, you and SAE each bid one card ... the loser places
first ...") appeared only after my bid tied and I had to bid again. (#1080)
**What would have told me:** that explanation on the first bid, plus one line on what the game is about (the score
track, 20 at either end wins).

## The opening bid: prompt and reveal

**Prompt.**

- Expected: to know what a Contingency card is, what I give up by bidding high, and why placing second is good.
- What happened: none of that is on screen. The counters at the bottom left ("LIO 6 / SAE 6 / World 6") are the
  Contingency decks, but they read like hand sizes or scores. Over three bids (ties at 3-3 and 4-4, then 6-5) my deck
  went 6, 5, 4, 3, so I learned only by watching that the bid card is used up.
- What would have told me: "Bid a Contingency card (it is used up). Higher bid places second, after seeing SAE's
  placements." and a label on the deck counters ("Contingency cards left").

**Reveal.**

- Expected: to see who won the bid and what that means for me.
- What happened: the reveal ("Opening bid: LIO 5, SAE 1. LIO wins and places second; SAE places first.") shows in the
  prompt line for about 0.7 s, then the AI's first placement replaces it. At 844x390 I missed it entirely. (#1086)
- What would have told me: the reveal held until I press Continue, and the placement prompt repeating "you place first"
  or "SAE has placed; your turn".

**Placements.**

- The prompt "LIO: place 1 influence (7 points left) — Tap a glowing country" is clear, and the "SAE's move: Tajikistan
  +3, Belarus +1 ..." line is useful. One click per influence and a narration line after each is slow for 7 points.
- The rule "only in your own opening countries" is visible only as which countries glow. Fine once you see it.
- The AI's placements were nearly the same in every game: Central Asia (Kazakhstan, Kyrgyzstan, Tajikistan) plus
  Serbia, Syria, North Korea, Belarus or Cuba (see owner question 7).

## Does turn 1 make sense after the placements?

Mostly not, for a new player:

- **No transition.** After the last placement the prompt changes straight to "pick an opening card". The word
  "opening" now means something else: the bid and placements were "the opening", and now each turn has an "opening
  card" (owner question 1). The status strip already said "Turn 1" during the bid (#1078).
- **The score starts at SAE +7** and nothing says why. The tutorial explains it only at its very end ("The track started
  7 steps towards SAE"). Preset influence that I didn't place (Taiwan LIO 2, Crimea SAE 1) is also unexplained
  (owner question 2).
- **Escalation bites before it is taught.** In the tutorial's turn 1, two interventions raised Escalation 2 to 4 and
  regions showed "CLOSED" (Eurasia, then East and South Asia). Escalation, closing and Credibility are explained in
  turn 2, as one long block of text (owner question 5).
- **A crisis with no explanation**: "Escalation rises to 6. Crisis: SAE draws 6 ... The score track moves from SAE 7
  to SAE 1." I didn't know what had happened or why.

## Tutorial walkthrough (1280x800, Easy, LIO)

Confusions, in order:

1. The coach panel covers the glowing countries it asks me to tap: Taiwan and Japan; Cuba and Venezuela; Libya,
   Lebanon and Syria. My click on Cuba hit the coach. Later the lasting-effect chips and the "SAE played ..." banner
   cover the coach's heading, and a card's detail panel covers its text. (#1081)
2. "Pick Partnership for Peace" stayed in the coach after I had picked it. (#1080)
3. The coach's intervention example uses Crimea, which was in a closed region and could not be picked. (#1080)
4. With the coach folded, the only instruction is a small footer, "The coach asks for X", while other buttons are
   disabled. Expected: the instruction in the prompt line.
5. The coach says "present" ("close to present or ahead") before saying what present means.
6. Tech race on an SAE card: the button said "Spend 3 points (SAE's event happens)" and then asked "event before or
   after your points?", but the coach says the tech race cancels the rival event, and the log showed it cancelled.
   (#1083)
7. "Arrest of Aldrich Ames" showed SAE's hand only as a log line; I expected a panel with the cards.
8. Log lines that are hard to read: "LIO spent 1 points" (#1077); "Contingency deck shuffled back together" at
   moments I couldn't explain; realignment "LIO 6, SAE 2. SAE lost 1 influence" (whose 6? which country?).
9. Era scoring is the best-explained moment: a region-by-region panel ("Worth: present 2, ahead 5, every battleground
   8", Next region / Skip to the end) and a table with Continue. But the scoring rules are taught only after scoring.
10. The AI barely contested; LIO reached +20 in era scoring. After the coach's last line no Game over panel appeared,
    only the prompt line and the Full Game banner. (#1084)

## Menus

- The home menu has "Play against the AI" with a "Full Game" badge and a separate "Play the free game: The Thaw
  (Era 1)". For a free player "Play against the AI" then says the base game is part of the Full Game and starts the
  free game, so the two buttons do the same thing and the badge misleads (owner question 6).
- The side-choice screen doesn't show the chosen difficulty. My first "Hard" game turned out to be Medium (the Details
  panel said "AI difficulty: Medium"): my tap on Hard hadn't registered, and nothing on the way into the game showed it.
- There is no rules or help screen outside the tutorial. In a normal game the bid has no explanation at all.
- The Details panel runs past the right edge at 1280x800. (#1082)

## The three games

| Game           | Size     | Bid                            | Opening                       | Result        |
| -------------- | -------- | ------------------------------ | ----------------------------- | ------------- |
| Easy, as LIO   | 1280x800 | LIO 2, SAE 6: I placed first   | Germany 4, Mexico 2, Israel 1 | LIO wins, +14 |
| Medium, as SAE | 844x390  | SAE 4, LIO 5: I placed first   | Syria 2, Serbia 2, Cuba 3     | SAE wins, +8  |
| Hard, as LIO   | 1280x800 | LIO 5, SAE 1: SAE placed first | Germany 4, Mexico 2, Canada 1 | SAE wins, +4  |

- **Easy:** the score sat at SAE +7 to +9 all game, then era scoring swung it to LIO +14. In a 3-turn game the track
  barely moves until the end, so it tells me little while I play (owner question 4). I got "Credibility gap: LIO spent
  0 on interventions this turn, short of 2" twice, with no counter on screen before it happened (#1085). The Game over
  panel is clear: winner, why, final track, a scoring table, then See the replay / New game / Home.
- **Medium (phone):** at the whole-map view countries are unlabeled badges, and the battleground ring looks like the
  "glowing" pickable ring, so I couldn't tell which countries I could tap. The map uses the middle of the screen, with
  empty space on the left beside Map / List / Whole map. Hand card names are cut off. One crisis ("Crisis: SAE draws 3",
  SAE 7 to SAE 4). The Medium AI fell short on Credibility once. A lasting chip lay over the Game over panel's Full Game
  offer.
- **Hard:** SAE placed Kazakhstan 3, Serbia 2, Kyrgyzstan 1, Tajikistan 1. The track went SAE 7 to 6 during play, then
  era scoring: Eastern Europe and Central Asia +4 to SAE, East and South Asia and Europe back to LIO, final SAE +4.
  Credibility gaps: LIO 1 short once (spent 1 of 2), SAE 0 twice. Escalation ended at 3 with Eastern Europe and Central
  Asia closed.

## Sizes and deep zoom

- **1280x800:** wheel zoom goes to a region view with a header ("‹ MIDDLE EAST AND NORTH AFRICA › LIO ahead, 5 · SAE not
  present, 0"). Plaques are readable. The header covers the top row of plaques. (#1087)
- **844x390, density 2 and 3:** deep zoom shows plaques with names and numbers, 11 px text, sharp at both densities.
  The header covers the top row (Italy, Greece, Crimea, Georgia); the "SAE's move" banner covers Turkey, Syria and
  Iran's names; the imagery credit sits on S. Arabia. (#1087)
- **2560x1440:** plaques at 19.8 px, easy to read. The header sits on the Greece and Crimea row; the "SAE's move" banner
  covers Georgia and Azerbaijan. (#1087)
- The score marker overlaps the "20 at either end wins" label at 1280x800 (for the #1034 sweep).

## Questions for the owner

Each is a rules, wording or balance choice; my recommendation comes first.

1. **"Opening" means two things.** The pre-game bid and placements are "the opening", and every turn starts with an
   "opening card". Recommendation: keep "the opening" for the bid and placements and rename the per-turn card (for
   example "lead card"), or call the pre-game phase "Before turn 1: bid and placements".
2. **Why the track starts at SAE +7.** A new player sees SAE +7 and preset influence (Taiwan, Crimea) with no reason.
   Recommendation: one line at the first prompt of turn 1 ("1991: SAE starts 7 steps ahead; LIO must catch up") and the
   tutorial saying it at the start, not the end.
3. **Saying the bid card is used up.** Recommendation: the bid prompt reads "Bid a Contingency card (it is used up).
   The higher number places second, after seeing the other side's placements."
4. **The free game's track hardly moves until era scoring.** In 3 turns the score sat at SAE +7 to +9, then swung by
   up to 23 at the end. Recommendation: show each region's current era-scoring standing during play (the region
   header already shows "LIO ahead, 5"), so the player sees the swing coming; no rule change.
5. **Tutorial order.** Escalation closed two regions and a crisis moved the track before either was explained; scoring
   was explained after scoring. Recommendation: teach Escalation (and that interventions raise it) before the first
   intervention, and era scoring before the last turn of the tutorial.
6. **"Play against the AI (Full Game)" for free players.** It starts the free game, the same as the free game button.
   Recommendation: for free players show it as locked with the Full Game offer, and leave "Play the free game" as the
   way in.
7. **The AI's opening placements barely vary,** and the tutorial AI barely contests (LIO won +20). Recommendation:
   let the AI vary its opening among its countries, and have the tutorial AI contest at least one battleground so the
   lesson shows a fight.
8. **Credibility target of 2 in the 2-plays-a-turn free game.** I fell short three times in two games, and the Medium
   and Hard AIs fell short too. Recommendation: keep the target, add the on-screen counter (#1085), and check the
   balance runs for the free game; lower it to 1 there only if both sides still fall short with the counter shown.
