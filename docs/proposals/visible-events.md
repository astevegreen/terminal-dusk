Proposal, not a rule

# Events a player can't miss

The owner's note 2 from a playtest, in chat on 3 Dec 2026: "Animations should be incorporated to make transpiring
events more conspicuous to players. For example, when a card was played that showed the opponent's hand to me, I was
not actually shown anything and instead had to open the log to see the cards the opponent has. Similarly, when
influence or intervention points are spent, there is no animation that shows which countries are being acted upon.
The same applies to contingency decks-- players should see cards being drawn from the contingency decks and have a
way of tracking them from the main view. ... We need to do a deep dive on this concept of making game events and
actions conspicuous and obvious to players to reduce mental complexity."

This file is that deep dive. It decided nothing by itself: each part became a rule when the owner picked it and it
was written into `docs/design/screen-layout.md`.

**Decided** (owner, 3 Dec 2026, in chat: "All recommended"): every recommendation in "Questions for the owner"
below, so all eight pieces are to be built, in the build order given. Recorded in `docs/design/screen-layout.md`,
"3 Dec 2026: the owner's playtest notes"; the build tasks are listed on #883. As there, "the reference game" means the original game's digital edition;
we take presentation ideas from it, never its names, art, text or colours.

## What a player sees today

Every event the engine sends becomes one log line (`packages/app/src/eventPresentation.ts`) and maybe a sound
(`packages/app/src/audio/cues.ts`). Only three kinds do anything on the map: influence placed, a realignment and an
intervention make their country pulse (`touchedCountries`, `game/map/pulse.ts`). Everything in one frame lands at
once, and the thin banner shows the newest line for 4 seconds.

| What happens                      | What the player sees today                                                       | What is missing                                        |
| --------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------ |
| The rival plays a card            | the card in play's tab and a sound; no event, so no log line                     | the card itself, big enough to read, and how it's used |
| A card shows you the rival's hand | one log line naming the cards, and a sound                                       | the cards, shown to you; a way back to them later      |
| A card shows the rival your hand  | one log line and a sound                                                         | a clear "SAE has seen your hand"                       |
| Influence placed                  | the country pulses; its numbers change                                           | which way, by how much, in order, with the points left |
| Points spent                      | a log line ("SAE spent 3 points")                                                | the points counting down as they are used              |
| An intervention or a realignment  | the country pulses; a log line with the numbers (influence is removed only here) | the draw that decided it, on screen                    |
| A Contingency card is drawn       | a log line and a sound                                                           | the card turning over; the decks on the main view      |
| A deck is shuffled back together  | a log line                                                                       | anything at all on screen                              |
| The score moves                   | the score track's marker jumps                                                   | the move, by how much, and why                         |
| Escalation moves, or a crisis     | the track changes; a log line                                                    | a beat that says "this matters"                        |
| A tech race attempt               | a log line and a sound                                                           | the track itself (#882) and the draw                   |
| An era is scored                  | the scoring card, region by region (#777, #785)                                  | (done)                                                 |
| A lasting change or a reaction    | a log line                                                                       | a reminder on screen while it lasts                    |

## What the reference game's digital edition teaches

Public sources on how its screen shows events are thin: two long threads in its Steam forum, its Steam reviews and
two tablet reviews. What they confirm:

- Its animations exist because players complained that things happened without their knowing; other players found
  them slow, and animation speed is the one setting of its interface. Reviewers advise raising the speed once you
  know the game. ([forum, "Interface problems"](https://steamcommunity.com/app/406290/discussions/0/364040961443960517/);
  [reviews](https://steamcommunity.com/app/406290/reviews/?l=english&p=1&browsefilter=toprated))
- Following the computer opponent's turn is hard: a reviewer says it takes a minute to work out what it did, and
  asks for a pause at each of its choices. (reviews, above)
- A region's standing and score changes can't be seen without clicking; the developer agreed a note of each region's
  point swing would help. Its tech track was behind a click while the other tracks showed. (forum, above)
- Its log sits along the bottom, hard to read, and players didn't find its scroll bar; one asked for a log that reads
  top to bottom. (forum, above)
- Players were lost when a move wasn't allowed and nothing said why, and when only the hovered country's neighbours
  lit up instead of the countries the chosen action could reach.
  ([forum, "UI issues"](https://steamcommunity.com/app/406290/discussions/0/3003297945132688457/))
- Praise: a tablet review calls it clean and austere, and a reviewer says it scales from a small laptop to a 40-inch
  monitor. ([review](https://www.digitallydownloaded.net/?p=45671); reviews, above)

The lesson is not "more animation". It is: show each change where it happens, let the player set the pace, never
hide a track or a standing behind a click, and let them look again at what they missed.

## Principles

1. **Show it where it happens.** A change shows on the piece it changes: the country, the track, the deck, the
   hand. The log is the record, never the only place to find out.
2. **One thing at a time.** A move's events play in order, each with a short beat, instead of landing together.
3. **The rival's move is shown; your own is quick.** You already know what you did, so your own events play fast.
4. **Nothing is missable.** Whatever was revealed to you can be seen again from the main view for as long as it is
   still true: the rival's hand you were shown, the Contingency cards drawn so far.
5. **The player sets the pace.** A speed setting, a tap to skip to the end, and "Show the last move again".
6. **Motion comes from events only** (Decision 6, `docs/architecture.md`) and is presentation only: nothing goes in
   the rules, the scenario or the game state. Reduced motion gets steady highlights instead of movement.
7. **Hidden stays hidden.** An animation shows only what that player's frame and events may show.

## The pieces

### 1. The move player

When a frame arrives with several events, the screen plays them one by one.

- Each event gets a beat (about 0.7 s at Normal), then the next. The map moves to the region where the action is,
  as `screen-layout.md` ("A turn", step 1) already plans, and back to the whole map at the end.
- The thin banner says what is happening now: "SAE plays a card for 3 points", "SAE places influence: Poland",
  "SAE draws from its Contingency deck".
- Your own events play at Fast. A tap anywhere, or a Skip button by the banner, jumps to the end. Your next
  decision waits until the move has finished playing or been skipped.
- A speed setting in the menu: Slow, Normal, Fast, Instant. Reduced motion means Instant, with steady highlights.
- How the screen holds back the new frame while its events play is technical: the `architect` decides it before
  any of the other pieces are built.

### 2. The card being played

A rival's card shows face up, large, in the middle of the screen, with how it is used ("for its event", "for 3
points"), holds for a beat, then folds down into the card in play's tab. Tapping it opens it whole, as any card
does. No event today says that a card was played (only a sound cue does), so the engine gets one first (an engine
task; hard rule 9 then asks for its presentation).

### 3. Influence on the country

- Each placement or removal shows on its country in turn: the plaque's number ticks, a "+1" or "-1" rises from it
  in the side's colour, and the plaque rings. When control changes, the colour bar along its top sweeps across.
- A badge (where plaques don't fit) does the same at its size.
- While points are being spent, the banner shows them counting down: "SAE: 3 points, 1 left".
- An intervention or a realignment shows its draw (piece 5) beside the country, then the result on the plaque.
- When the move ends, the countries it touched stay outlined until you act, so a glance shows where the rival went.

### 4. Revealed hands

- When a card shows you the rival's hand, a panel opens in the middle with those cards face up in a row; each opens
  whole when tapped. It stays until you close it.
- The rival's hand count in the hand strip ("SAE 7") then carries a small eye; tapping it shows "Cards you saw in
  SAE's hand" and when ("Era 1, turn 3"). It shows only what the events showed you.
- When a card shows the rival your hand, the banner says so ("SAE has seen your hand") and your hand strip glows
  for a beat.

### 5. The Contingency decks on the main view

The Contingency decks replace dice (`docs/design/contingency-deck.md`), so they are part of the board, not a detail.

- The three decks (LIO, SAE and the World deck) show on the main screen as three small stacks, each with the number
  of cards left. Tapping one shows the cards left and the cards drawn (the Details panel today lists the cards left
  and the whole deck).
- A draw turns the top card over: it flies to the middle, shows its number large with what it decided ("4: the
  attempt succeeds"), holds for a beat, then lands on that deck's drawn pile.
- Shuffling a deck back together shows on its stack.

### 6. The tracks

- The score track's marker slides to its new place with "+2 LIO" beside it; during an era's scoring each region's
  swing shows on its label too, as the reference game's players asked for.
- Escalation fills one step at a time with a pulse; a crisis gets a banner in the middle that waits for a tap.
- The tech race marker moves along its track (#882), with the draw from piece 5.

### 7. Lasting changes

A card whose change lasts (a modifier, a reaction waiting to fire) shows as a small chip by the status strip while
it lasts; tapping it opens the card. When it fires, the chip pulses; when it ends, it fades.

Since 25 Dec 2026 (owner, in chat: "1 and 1", the first "1" being the option of one row, then "+N more") the chips keep
to one row, and "+N more" opens a list of every change, so a change in force can be out of sight until it is tapped.
The chip of a card that is firing or ending is always in the row: `docs/design/screen-layout.md`, "The move player".

### 8. "What just happened"

- After the rival's move, a one-line summary stays under the banner until you act: "SAE played (card) for 3 points:
  Poland +1, Ukraine +2."
- "Show again" shows the move again, at the chosen speed. Since 24 Dec 2026 (owner, in chat) the summary is a recap with a
  line for each cause, and it stays until tapped away: `docs/design/screen-layout.md`, "The move player".
- In the log, a move's lines sit together under its card; tapping a line outlines its countries on the map.

## Build order

Each step is its own task, with e2e tests at 844x390 and 1280x800 and a reduced-motion check.

1. The move player: the queue, the speed setting, Skip (piece 1). The `architect` first. Everything else uses it.
2. Revealed hands (piece 4): the owner's own example.
3. Influence on the country and the points counting down (piece 3).
4. The Contingency decks on the main view and the draw (piece 5).
5. The tracks (piece 6), with the tech race track (#882).
6. The card being played (piece 2), with the engine's new event first.
7. Lasting changes (piece 7) and "What just happened" with the grouped log (piece 8).

## Questions for the owner

1. **Pace.** About 0.7 s per event at Normal, a speed setting (Slow, Normal, Fast, Instant) and a tap to skip.
   Recommended: yes, Normal by default.
2. **Your own moves.** Play them fast (recommended), or at the same pace as the rival's?
3. **A revealed hand.** A panel in the middle that stays until you close it (recommended), or a strip that fades
   after a few seconds?
4. **Where the Contingency decks sit.** (a) three small stacks at the left end of the hand strip, before the cards
   (recommended: they're always in view and near the hand counts); (b) by the tech race track in the status strip;
   (c) in a corner of the map.
5. **Build order.** As above, starting with the move player (recommended), or revealed hands first because it was
   your example?
