# Core loop

Promoted on 2026-10-16 from the Decided section of the Notion page "Core loop", plus seven answers the owner
gave that day. Promoted again the same day with four calls from the engine spec review, and on 2026-10-19 with
the refill rule (owner, deck plan Owner questions 5 and 27), and on 2026-11-07 with the "No card left" rule
(owner, in chat), and on 2026-11-21 with plays per turn (owner, in chat: "Take all recommendations"), and on
2026-12-11 with the opening before turn 1 (owner, in chat: docs/proposals/opening-placement.md). From now on this
file is the source of truth; edit it here.

## Before turn 1: the opening

Owner, 11 Dec 2026, in chat (docs/proposals/opening-placement.md quotes each answer).

1. **The bid.** Each side secretly picks one card from its own Contingency deck (docs/design/contingency-deck.md).
   The two are revealed together and the higher number wins. Both cards are set aside, as drawn cards are, and come
   back when their deck next reshuffles.
2. **Ties bid again.** On a tie, both sides pick another card, and so on until one is higher. The ordinary
   reshuffle applies during the bid: a pick that leaves two cards in a deck reshuffles it at once.
3. **Choosing the order.** The winner of the bid chooses whether it places its opening influence first or second
   (owner, 11 Dec 2026, in chat: "Approve"; #1097). Before, the loser always placed first.
4. **Placing.** The side placing first places its opening influence, in the open; then the other side, having seen
   it, places its own. Each side places **7 influence**, 1 point per influence, only in its own opening countries:
   - LIO: Canada, Mexico, United Kingdom, France, Germany, Italy, Japan, Israel;
   - SAE: Belarus, Kazakhstan, Kyrgyzstan, Tajikistan, Serbia, North Korea, Cuba, Syria.

   Opening influence may take control of a country. It goes on top of the scenario's fixed start (Taiwan LIO 2,
   Crimea SAE 1: docs/design/map-and-points.md).

5. Then turn 1 begins with the refill below.

## A turn

1. **Refill.** At the start of each turn, both players refill their hands to the hand size (see "Refilling
   hands" below). At the start of turn 4 September 11 then happens, before the lead cards (docs/design/eras.md,
   "When a new era starts").
2. **Lead cards.** Then both players pick one card from their hand at the same time, in secret. Neither
   player sees the other's pick until both have picked. A player may pick one of their rival's cards. The one
   exception: a side holding the tech race's Quantum Computing step sees its rival's pick first
   (docs/design/tech-race.md).
3. **Reveal.** Both lead cards are revealed together.
4. **Order.** The lead card with more action points resolves first. If both have the same action points,
   the card picked by the side that is behind on the score track resolves first, whichever side's card it is. With
   the track level, LIO's pick goes first on odd turns and SAE's on even turns (owner, 23 Dec 2026, in chat: "I
   approve all your recommendations"; #1256. Until then LIO's pick always won a tie).
5. **Lead cards are events only.** Each lead card resolves as its event. Its action points are not spent.
   A rival's card picked as a lead card resolves as the rival's event, exactly as if the rival had played it,
   except that its Contingency draws from the rival's own deck come from the World deck, and bonuses follow the
   side that picked it: the rival's never apply, and the picking side's apply only to draws from its own deck
   (docs/design/contingency-deck.md, "The World deck" and "Whose bonuses apply").
6. **Card plays.** After the lead cards, the players take turns playing one card at a time, until each side
   has made **2 plays** (owner, 21 Nov 2026: docs/proposals/era-lengths.md, question 2). LIO plays
   first in every turn, so the order is LIO, SAE, LIO, SAE. A side holding the tech race's Hypersonics step then
   makes one extra play (docs/design/tech-race.md).
7. **End of the turn.** What a card does "at the end of the turn" comes before the regions score on an era's last
   turn (as Olympic Summer's approved entry in docs/design/cards/era-2.md counts it: "just before the regions score").

## Refilling hands

- At the start of each turn, both sides refill their hands to the **hand size** (8 for now) from **one shared
  draw pile**. The draw pile holds any side's cards and neutral cards. Cards still in a hand stay there and
  count toward the hand size.
- **When.** If a new era starts on this turn, its cards are shuffled into the draw pile first
  (docs/design/eras.md). Then the hands refill. Then the era's event happens, if it has one (September 11, for Era 2).
  Then the lead cards are picked.
- **The first hand.** There is no separate deal. The first era's cards start in the shuffled draw pile, and the
  refill at the start of turn 1 deals each side its first hand.
- **When the draw pile runs out** while a side still needs cards, the discard pile is shuffled to become the new
  draw pile, and drawing goes on from it.
- **Running out of both cannot happen.** At the start of a turn every card still in the game is in a hand, the
  draw pile or the discard pile. Some cards are removed from the game once their event happens, including when
  the rival plays one for its points and its event runs; the others stay. So a scenario must hold, in its first
  era, at least twice the hand size in cards that stay in the game, and one with fewer is refused: then both
  hands always fill.
- **Who sees what.** Each side sees the cards it draws. The rival sees only how many cards were drawn, as it
  already sees how many cards each hand holds.

## Playing a card

- Each played card is used in exactly one way: for its **event** or for its **action points**.
- Your own cards and neutral cards may be played either way.
- A **rival's card** (one whose side is the other player's) may only be played for its action points.
  Its event then still happens, as the rival's event, except when the points go to the tech race, which cancels
  the event (owner, 28 Oct; docs/design/tech-race.md):
  - the player who played the card chooses whether the event happens **before or after** they spend the points;
  - the event runs exactly as if the **rival** had played it, except that its Contingency draws from the
    rival's own deck come from the World deck, and bonuses follow the side that played it: the rival's never
    apply, and the playing side's apply only to draws from its own deck (docs/design/contingency-deck.md,
    "The World deck" and "Whose bonuses apply").
- **No card left.** When a side owes a play this turn but has no card in its hand (a discard took its last
  cards), it passes the rest of its plays for the turn. The other side makes its remaining plays as usual, and the
  turn then goes on to its end. Cards come back to a hand only at the next turn's refill (owner, 7 Nov 2026:
  "player passes the rest of their plays").
- **Who answers a choice in an event.** Each choice goes to the side the card names, for lead cards and
  card plays alike. A card names LIO or SAE, never "the player who played this card", so who played a card
  never changes who answers. Example: SAE plays an LIO card whose event says "SAE chooses a country"; SAE chooses.
- **Neutral events.** A neutral card's event works like any other card's: each choice goes to the side the card
  names (LIO, SAE or both). A neutral card can be a lead card; it then resolves as its event, like any
  lead card. A neutral card played for its action points has no event (owner, 18 Oct, decision 17 option c).
  For whose Contingency deck a neutral event draws from, see docs/design/contingency-deck.md.
- **The new action.** One new kind of action sits alongside the familiar ones: the tech race. A side spends a
  card's action points to move up the tech race track (owner, 22 Oct; docs/design/map-and-points.md). The track
  is decided in docs/design/tech-race.md (owner, 28 Oct). Two of its steps change this loop while a side holds
  them: Hypersonics gives an extra card play after the normal plays, and Quantum Computing makes the rival pick
  its lead card first, in view of the Quantum Computing side.

## Undo

- While a player is building an answer (for example placing several points of influence), they can undo freely.
- Once they confirm the answer, it cannot be undone.

## For the engine

- The lead cards are one simultaneous decision group (docs/architecture.md, Decision 1). A side's pick is
  held in its own private compartment ("own unrevealed picks", Decision 2), so the other side and spectators
  can't see it until both are in. While a side holds the tech race's Quantum Computing step, the picks are
  sequential instead: the rival picks first, alone, and its card leaves its hand face up into public play, where
  the Quantum Computing side sees it before picking its own (docs/design/tech-race.md; #480). Being public, that
  card is also seen by spectators; no event marks it until Reveal. Both players already know it, so no player's
  view changes. Hiding it from spectators would be a new rule, and the fix would belong in the engine (the pick
  held in the rival's private compartment), not in a filter on the spectator's frame (#1171).
- Undo happens only in the UI's staged answer. The engine only ever sees confirmed answers.
- Hand size, cards played per turn and turns per era come from scenario data (docs/architecture.md,
  Decision 4), so the engine must not hard-code them. The hand size is 8 for now, plays per turn is 2 (owner,
  21 Nov 2026), and the turns per era are in docs/design/eras.md (owner, 21 Nov 2026). "Plays per turn" counts the
  plays **each side** makes (owner, 16 Oct). So a turn takes 2 x (1 + 2) = 6 cards out of the hands, and the hand
  size of 8 meets the check below (1 + 2 = 3).
- A refill draws LIO's cards first, then SAE's. The draw pile is shuffled with the game's seeded generator, so
  this order changes which cards each side gets but not the chances.
- The engine refuses a scenario whose hand size is smaller than 1 + plays per turn (a side could not make all its
  plays), or whose first era has fewer cards that stay in the game than twice the hand size (see "Refilling
  hands").
- The 16 Oct stopgap (a neutral card only for its action points, never a lead card) is lifted by the
  neutral events rule above (owner, 18 Oct). Neutral cards in card data now carry events like other cards.
- In card data, the side that answers a choice is LIO, SAE or both. There is no value meaning "whoever played
  the card" (owner, 16 Oct).

## Missed deadlines in online games (decided 21-22 Nov 2026, owner)

Whoever sets up a private online game picks what happens when a player misses a deadline: loss on time; one
extra deadline, then loss on time; or "the game plays for a late player" (the default answer rule).

- Under the default answer rule the game answers for the late player, instead of the player losing. Each
  answer is "pass" where the rules allow one, otherwise the cheapest legal answer. It covers that player for the
  rest of the turn; from the next turn the player plays again themselves. A player late in the opening before
  turn 1 (the bid, the order or the placing) is covered until the opening ends, and is back for turn 1's first
  decision with a fresh deadline (owner, 12 Dec 2026, #1105; #1140).
- A turn the game played for a player owes no Credibility for that player (map-and-points.md, "Escalation":
  Credibility; owner, 12 Dec 2026, #1105).
- If both players are late at the same moment, the game is a draw on time.
- If one player has already been played for this turn and has nothing left to answer, and the other player then
  misses their deadline, the game is also a draw on time (owner, 22 Nov 2026: "Yes, a draw").
- If the game cannot find any legal answer for the late player (only a bug can cause this), the game is a draw on
  time (owner, 26 Nov 2026, in chat: 'Draw on time').
- Both players see every move the game made for a late player as a marked log line, "Played for LIO (deadline
  passed): ...". Nothing secret is shown: a hidden pick stays hidden until its normal reveal.
- It is not combined with the extra deadline. Ranked games will always use loss on time.

## Not decided yet

- Scoring's numbers. When regions score and how the game is won are decided in docs/design/map-and-points.md
  (owner, 28 Oct): every region scores at each era's end, and there are no scoring cards. The Escalation track
  (formerly the tension track) is decided there too, except the parts that wait on scoring's numbers and the map; its tech race links are in docs/design/tech-race.md.
