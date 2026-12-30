# Screen layout: the map is the board

Decided by the owner in chat on 2026-10-29 and built as L5 to L10 (#485 to #490), then the era themes (#481, L4).
Overhauled on 2026-11-29: the owner approved the Phase 2 prototype, added the notes below and answered our questions
on them the same day. The build issues for the overhaul are Phase 3; building them is Phase 4.
The look of the map itself is in `art-direction.md`; this file is about where everything sits on the screen.

The owner showed the original game's digital edition as an example of a screen that works on phones and large
monitors alike. We take **layout and polish ideas only** from it. Nothing is copied: no names, art, text, colours
or graphics. Even when quoting the owner, this file says "the reference game" instead of its name.

## What the owner decided

### 29 Oct 2026, built in L5 to L10

- **The map is the background of the whole screen**, with everything else built on top of it. Owner: "The base map
  should serve as the background for the whole interface and everything should be built on top of it so it looks
  clean."
- **Phones and large screens use the same layout.** Owner: "I am open to having some differences in our game, but as
  it stands now it is extremely cramped and difficult to follow what's happening geographically."
- **The hand is a slim strip along the bottom.** Tap a card to lift it, with its play buttons on the lifted card.
- **Region standings show on the map**, under each region's name.
- **Phones stay sideways only.** An upright phone keeps showing "Turn your phone sideways to play."
- **What just happened shows as a ticker line** at the right end of the top bar, with the full log in a drawer, and
  the countries a move touched pulse on the map. On 29 Nov the owner moved the log button to the bottom bar (note 6).
  On 3 Dec 2026 the owner turned the drawer's order round: "Log should go from top to bottom, not bottom to top." Its
  oldest line is at the top and its newest at the bottom, where it opens; the ticker still shows the newest line.

### 29 Nov 2026: the screen overhaul

The owner's brief (28 Nov): make the in-game screen elegant and legible on an 844x390 landscape phone, then the
menus. Every game mode a player sees uses the six-region map.

- **Phase 1**, an audit of the screen as built: <https://claude.ai/artifact/4ewieesAxgABcZaUHnEUCA>. Only the owner
  can open it.
- **Phase 2**, a clickable prototype at 844x390 and 1280x800: <https://claude.ai/artifact/Lej5WncpyNwWwCHBn9wWtN>.
  - It uses the real map, cards and countries, and shows every screen state in all three era themes.
  - The owner approved it on 29 Nov: "I consider this mockup a dramatic improvement over what we had before--
    although it still has some room for improvement later."

The owner approved these changes (Decision 6 in `docs/architecture.md` now says the same):

- **Plaques wherever they fit.**
  - A country shows its full plaque (name, stability, both sides' influence) whenever the plaques on screen don't
    overlap, zoomed in or not.
  - Where they would overlap, every country shows a small badge, and tapping one gives its details.
  - So a large screen shows plaques even on the whole map. A phone shows badges on the whole map, and also inside
    East and South Asia and the Americas, where the countries sit too close.
- **Larger boxes, and what a country takes** (owner, 24 Dec 2026).
  - Zoomed in, the boxes are drawn larger where every country's still fits: plaques up to 1.5 times, badges up to 1.25.
    The whole map keeps the sizes below.
  - While a country is being picked, its box says what it takes: x2 where the rival controls it (2 points an
    influence), and for an intervention the draw it needs, with "!" where that would cause a crisis.
- **Home is on the map.** The menu is a slim panel over the live map, not a separate screen.
- **The prompt is in the status strip.** "Your move: play a card" reads in the top strip instead of a banner above
  the hand.
- **A decision card.** A question with buttons of its own (a yes or no, such as answering a card) shows as a card
  above the hand.
- **A region header.** Zoomed in, a slim header names the region and both sides' standing in it. Arrows step to the
  previous and next region.
- **The lifted card may cover part of the map** while it is open. In the prototype it is 600x176 on a phone, taller
  than the third the old layout allowed.

### 29 Nov 2026: the owner's notes for the build

1. **Card art.**
   - Owner: "Eventually the cards will have pictures on them."
   - Every card gets an iconic picture, as the reference game's cards do. The art is our own, from the art pipeline
     in `docs/workflow.md`.
   - Layouts leave room for the picture now.
2. **A card shows whole.**
   - Owner: "If possible, UX elements (like cards) should show their full picture/text without having to scroll."
   - This holds on a phone too, so the phone's lifted card changes shape to fit its picture beside the text: the
     picture on the left, the name, points, side and full text on the right, and the buttons under the text. The
     card is as tall as its text needs, up to the space between the status strip and the hand strip; it never
     scrolls inside.
3. **Two choices look different.**
   - Owner: "When choices are presented (like in Chip Chokepoint) it would be nice to have some kind of visual
     disparity between the two options-- perhaps by having a visual break of some kind between the two options so
     that players can assess each option at a glance without having to read a whole paragraph of text to understand
     two choices presented to them."
   - Decided (owner, 29 Nov: "I think what you recommend will work for this"):
     - each answer gets its own half of the decision card, with a clear break between the halves;
     - the two halves are styled differently, one filled and one outlined;
     - each half says in a line what that answer does, so the choice reads at a glance.
4. **Any card, any time.**
   - Owner: "Clicking on a card at any time (including viewing it in the discard or removed pile) should show the
     whole card so that players can remember what happened in the game when that card was played."
   - That means a card in the hand, the Discard, the Removed pile, the lead cards or the scoring panel, or named in
     the log. Tapping it shows the whole card: its picture and its full text.
   - It does not show a history of that card in this game. Owner, 29 Nov: "I just meant it should show the full card
     when you click on it (picture and text) not that it should show a full log of what happened when the card was
     played. That's what the game log is for."
5. **Whose turn it is is obvious.**
   - In the reference game, the player's picture runs down like a clock while their time runs, and the side to move's
     home country pulses.
   - A very thin banner at the top middle carries cues such as "waiting for opponent to decide…". This keeps the
     screen clean and symmetrical.
   - Decided for us (owner, 29 Nov: "Concur"):
     - each side shows its emblem at its end of the status strip, never a portrait of a real person;
     - in online games, a ring around the emblem of the side to move runs down to its deadline;
     - the side to move's home box on the map pulses in its colour. Our map draws each side's home box: the United
       States for LIO, and Russia and China for SAE (`map-and-points.md`). The countries next to a home box (`homeBox`
       in `six-region-map.json`) don't pulse: there are 17 for SAE, and they would clash with the pulse of a move;
     - the thin banner in the middle says what is happening: "Your move: play a card", "SAE is playing…", "Waiting for
       SAE to decide…". Before a player's last card of a turn that is still short of Credibility's points, words beside the
       question, or under it where both don't fit on one line, warn of it until Intervene is pressed (27 Dec 2026 playtest; `map-and-points.md`, "The warning").
6. **The log button moves to the bottom bar**, so the top bar can be centred and symmetrical. LIO is on one side, SAE
   on the other, and the shared score track and Escalation are in the middle.
7. **Where a player opens their profile.**
   - Ratings come only from online ranked games, so the profile opens from the online lobby, not the home menu.
   - Decided (owner, 2 Dec 2026, #842: option 1, "I approve all your other recommendations"):
     - a "My profile" button in the online lobby, beside "Find a ranked game";
     - it opens the player's own profile (rating and record as LIO and as SAE), and Back returns to the lobby;
     - tapping another player's name to open their profile is not part of this; it can come later.
   - The lobby's parts are New game, Join a game, Open invites and My games. Open invites lists the player's own
     private-game invites that nobody has joined yet, newest first: the code, the sides, the time for each move, the last
     day it can be joined, Copy and Cancel. A joined invite leaves it and shows under My games. A list that can't be
     read says so in its own part, with Try again, and the rest of the lobby works.

### 3 Dec 2026: the owner's playtest notes

The owner played a game and sent seven notes in chat. Owner, on the mockups and recommendations below: "All
recommended". Owner: "Generally speaking I think we need to take more notes from how [the reference game] manages a
variety of different elements and still maintains a clean, organized, simple, and user-friendly interface across
different platforms."

1. **The log reads top to bottom.** Owner: "Log should go from top to bottom, not bottom to top." Oldest line at the
   top, newest at the bottom, opened scrolled to the newest (#877; Claude's reading of the note).
2. **Events a player can't miss.** All eight pieces of `docs/proposals/visible-events.md`, in its build order (#883):
   - the rival's move plays one event at a time, about 0.7 s each at Normal, with a speed setting (Slow, Normal,
     Fast, Instant) and a tap to skip; your own moves play at Fast, but a result that a draw decided stays about
     2 seconds (owner, 23 Dec 2026);
   - a revealed hand opens a panel in the middle that stays until closed, and the rival's hand count then carries an
     eye that shows those cards again;
   - the three Contingency decks show as small stacks at the left end of the hand strip, each with its cards left,
     and a draw turns its card over in the middle;
   - the move player is built first, since every other piece uses it.
3. **Zoom stays sharp, and the wheel zooms.** Owner: "zooming in causes the country chits to become unreadable and
   fuzzy. Zooming will be an important feature on the mobile version." With a mouse, a click never zooms; the wheel
   and a trackpad pinch do. Owner: "eliminate the click to zoom functionality because it is clunky." Touch keeps its
   taps (#877, #878).
4. **Large screens use their room.** Above 1280x800 the furniture grows in step with the screen (#879).
5. **Region labels look nothing like country plaques.** A region's name is map lettering in wide-spaced capitals in
   its region's colour, with no box, and its standing a slim line of pips and points under it (#881).
6. **A quieter map.** Regions are told apart by a soft wash of colour with a slightly stronger tone along their edge
   (option C of the mockups), not by bright borders; the lines are faint; the home boxes are drawn like the other
   pieces. The look is recorded in `art-direction.md`, "Regions on the map" (#880).
7. **The tech race track shows.** Its own column beside the score track in the status strip (option F3), the same way
   round as the score track (LIO's end on the left), reading "Tech LIO +1" on a phone and "LIO holds Networks and
   Orbit" on a large screen (#882).

### 24 Dec 2026: tap to explain, and the tutorial nudge

After the sixth round of AI playthroughs (`docs/playtests/2026-12-24-round-6.md`, questions 2 and 4) the owner said
"Do all three", which includes both of these.

- **Tap to explain.** A tap on a piece of the board says in one to three plain sentences what it means, at any time in any
  game:
  - the score track (with the most an era's scoring can move it), Escalation (what closes at which level, and the
    crisis) and Credibility each open a panel under the status strip, like the tech race's. The turn, era and
    Credibility are one piece to tap;
  - the word "closed" on a region's label or in the region header opens Escalation's panel, by finger and by mouse,
    instead of zooming in. On a phone a neighbouring country can lie over the word; the strip has the same panel;
  - the tech race's panel and a number deck's list each carry a sentence of their own.
    The numbers in the words come from the map's own data (`explainText.ts`).
- **Tutorial nudge.** The page where you pick a side against the AI says "New here?" beside a button, "Play the
  tutorial first". It goes for good on a device once the tutorial has been opened there, finished or not (Claude's reading of "until you
  have played one"). A browser that keeps no storage shows it on every visit.

## Principles

1. **The map is the board.** It fills the whole screen, edge to edge. Everything else floats on top of it.
2. **Furniture is slim and see-through, and gets out of the way.**
   - The picture runs on under the slim bars, but "Whole map" keeps every country clear of them.
   - Anything bigger (a lifted card, a drawer, a panel) closes again (Decision 6).
3. **Choose on the map.** When a decision asks for a country, the countries you may pick glow, the others dim, and
   you tap one.
4. **Show, don't make them read.** The latest move pulses on the countries it touched. Standings show on the regions.
   Plaques show wherever they fit.
5. **One thing open at a time.** A lifted card, the log drawer and the details panel each close when another opens.
6. **One layout for every screen.** A large screen gets bigger cards, bigger text and room to pin the log open; it
   never gets a different board. From 1280x800 up to 3840x2160 the whole furniture grows by one scale (below).
7. **One layout for every era.** The era themes (#481) restyle the furniture; they never move it.
8. **Whose turn it is shows at a glance**, without reading: the emblem, the deadline ring online, the home box
   pulsing, and the thin banner (note 5).
9. **A card always shows whole**, with its picture and its full text and no scrolling, wherever it is opened
   (notes 2 and 4).

## The screen, piece by piece

As in the approved prototype, with the owner's notes applied. The phone size comes first, then the large screen's
in brackets.

| Piece           | Where                                                                                                                                                 | Phone (large)                      | What it holds                                                                                                                                                                                         |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Map             | the whole screen, behind everything                                                                                                                   | 844x390 (1280x800)                 | the Blue Marble picture, borders, region labels, country plaques or badges                                                                                                                            |
| Status strip    | top edge, see-through, centred (note 6)                                                                                                               | 44 px tall (58)                    | menu, each side's emblem at its end, turn, era, score track, Escalation; under its middle, the thin banner with the prompt or the newest move (note 5)                                                |
| Region labels   | on the map, at "Whole map" only                                                                                                                       | small                              | the region's name, each side's level as one to three pips and its points now; "closed" when Escalation shuts it                                                                                       |
| Region header   | under the strip, zoomed in, not scoring                                                                                                               | 42 px tall (50)                    | arrows to the previous and next region, the region's name, both sides' standing, closed or not                                                                                                        |
| Map tools       | floating, top-left corner of the map                                                                                                                  | 44 px buttons                      | Whole map, List                                                                                                                                                                                       |
| Lasting chips   | on a phone in a row of its own above the map, at the right; on a large screen in the map's bottom left corner                                         | one row, 44 px tall                | a small chip for each card change or lasting marker in force, a tap opens its card; what does not fit is behind "+N more", which lists every change                                                   |
| Country plaque  | on the country, wherever plaques fit                                                                                                                  | 60x44 (62x36)                      | name, stability, LIO and SAE influence, a battleground mark, the controller's colour along the top                                                                                                    |
| Country badge   | on the country, where plaques would overlap                                                                                                           | 26x17, 44 px to tap                | net influence: filled when controlled, outlined when only ahead, "=" when tied, a dot when empty; a battleground ring                                                                                 |
| Country details | beside a tapped country                                                                                                                               | 230 px wide                        | the country in words: region, stability, battleground, both influences, who controls it                                                                                                               |
| Hand strip      | bottom edge                                                                                                                                           | 52 px tall (104)                   | every card in the hand, never a sideways scroll; rival's hand size, deck, Discard, Removed, Mute, Log (note 6)                                                                                        |
| Lifted card     | above the strip, middle                                                                                                                               | the whole card, no scroll (note 2) | picture, name, points, side, full text; buttons named for what they do                                                                                                                                |
| Decision card   | above the strip, middle                                                                                                                               | the whole card                     | the card that asks, the question, and its two answers in two halves styled differently, each saying what it does (note 3)                                                                             |
| Scoring card    | right side, while an era scores                                                                                                                       | 300 px wide (380)                  | each region in scoring order: both levels, points and the net; Next region, Skip to the end                                                                                                           |
| Panels          | middle of the screen                                                                                                                                  | 520 px wide                        | lead cards revealed, an era's scoring total, game over                                                                                                                                                |
| Log drawer      | slides in from the right                                                                                                                              | half the width (pinned: a quarter) | the full log, top to bottom: oldest first, newest last                                                                                                                                                |
| Details drawer  | slides in from the left                                                                                                                               | half the width                     | this game, records, the three Contingency decks, both abilities, how to read the map; each box under a heading                                                                                        |
| Replay controls | in place of the hand                                                                                                                                  | the strip                          | first, back, play or pause, forward, last; "Move 3 of 6"                                                                                                                                              |
| Tutorial coach  | near the piece it explains, clear of glowing countries, chips and open cards (#1081); on a phone an open card leaves it a column at the right (#1106) | 300 px wide                        | a ring around the piece, the step's title and its place ("3 of 9"), its text, then Why? (the fuller words), End coaching and OK; between steps only its "Coach" tab, which opens the last words again |
| Home menu       | a slim panel on the live map                                                                                                                          |                                    | the games against the AI, Tutorial, Continue game, Play online, Replays, Codex, Settings; the AI difficulty and Mute; Test mode (dev only) in the map corner                                          |
| Credit          | bottom-right corner, small                                                                                                                            |                                    | "Blue Marble imagery: NASA Earth Observatory"                                                                                                                                                         |

Card buttons say what they do: "Play the event" and "Play for 3 points" (or "Play for 3 points (SAE's event happens)" for a
rival card), then "Place influence", "Intervene", "Realign", "Tech race" and "Leave the points unspent". When a rival
card is played for points, "Event first" and "Points first" choose when its event happens. Each button answers one
decision the rules ask, in turn, and an answer once given is final (Product calls, Undo: free undo while building an
answer, none after confirming). So the prototype's "Back" becomes "Cancel", only after "Intervene", before a country
is picked. Icons are drawn as SVG, and numbers use tabular figures so they don't jump as they change. Motion comes
from events only (Decision 6). While an era's scoring walks (the scoring card, then its total), the whole page, with
the tutorial coach, offers and Test mode bar beside the game, keeps that era's theme, and the strip keeps its name,
though the engine has already started the next era: the next era shows after Continue (owner, 2 Dec, #785). The strip
also keeps the last turn the screen saw, with all its plays made (Claude's choice, not the owner's words). The thin
banner waits for Continue too, instead of asking the next decision (owner, 2 Dec, #785). Until then it also shows no
"SAE is playing…", newest log line or result, only a warning or a refused answer (Claude's choice, not the owner's
words). The next decision's card and answers wait too, and so do the status text for screen readers, the side-to-move
mark and the pulsing home box (owner, 2 Dec, #785): nothing can be answered until Continue. The card in play, the
glowing countries and the choices on the hand's cards are answers, and the deadline ring goes with the mark; meanwhile
the status text and the Details panel say "Scoring the era" (Claude's reading and words).

### A phone, your turn, nothing open

```
+------------------------------------------------------------------------------------+
| =  [LIO]  Turn 3/10 · Era 1   SAE [=====|===+=] LIO +2   Esc [##-----] 2   [SAE]   |  status strip
|                          Your move: play a card                                    |  thin banner
|  [Whole map]                                                                       |
|  [List]               EUROPE                                                       |
|                       LIO ** 7 | SAE * 3                 EAST AND SOUTH ASIA       |
|   AMERICAS        (Pol)(Ger)(Fin)                         LIO * 3 | SAE * 3        |
|   LIO * 2 | SAE * 2    (Serbia)                         (Ind)   (Taiwan)           |
|                 the Blue Marble picture fills the screen, edge to edge             |
|                                                                                    |
| [3 Card][3 Card][4 Card][1 Card][3 Card][2 Card][4 Card]  SAE 7  Deck 40  [Log]    |  hand strip
+------------------------------------------------------------------------------------+
```

### Tap a card: it lifts, whole, with its buttons

```
|            +-----------------------------------------------------------+           |
|            | +-------------+  3  Card name                    LIO card |           |
|            | |   picture   |     The card's full text, never cut off.  |           |
|            | |             |                                           |           |
|            | +-------------+  [ Play the event ]  [ Play for 3 points ]|           |
|            +-----------------------------------------------------------+           |
| [3 Card][ ^^^^ ][4 Card][1 Card][3 Card][2 Card][4 Card][2 Card]  SAE 7  Deck 40   |
+------------------------------------------------------------------------------------+
```

On a large screen the same pieces get more room. The hand shows bigger cards with their names in full, the text is
larger, and the log can be pinned open on the right, where it takes a quarter of the width and the map fits beside
it.

**How the furniture grows above 1280x800 (#879).** One scale drives every piece: the screen's size over 1280x800 (its
width or its height, whichever gives the smaller number), never below 1 and at most 3. It is 1 on a phone and at
1280x800 (so those look as they always did), 1.35 at 1920x1080, 1.8 at 2560x1440 and 2.7 at 3840x2160. The status
strip, thin banner, hand strip and its cards, the lifted card, the decision card, the scoring card, the panels, the
drawers, the map tools, the region header, the country plaques and badges, the country details box and the text are all
their 1280x800 size times that scale, so a big screen looks like the 1280x800 one, only larger. Nothing grows on its own.
In the stylesheets the scale is the length `--ui-px` (typeScale.css): every size is `calc(N * var(--ui-px))`, N being
its size at 1280x800. The map drawing itself is not scaled by it: it zooms to fill the map area, and "Whole map" keeps
every country clear of the furniture and shows plaques wherever they fit, as at any size.

## A turn, start to finish

1. **The rival moves.**
   - The banner says "SAE is playing…", and the map moves to the region where it plays.
   - Its move plays one event at a time (The move player, below): the countries it touched pulse, the newest move
     shows, and the map returns to the whole view.
2. **Your turn.** The banner says "Your move: play a card" and your home box pulses. Online, your emblem's ring starts
   to run down (note 5). The hand strip comes alive.
3. **You tap a card.** It lifts, whole, with "Play the event" and "Play for 3 points".
4. **You choose an action.** "Play for 3 points" offers Place influence, Intervene, Realign, the Tech race, or leaving
   the points unspent. For a rival card you first choose whether its event happens before or after.
5. **You place influence.**
   - The banner asks "LIO: place 1 influence (3 points left) — tap a glowing country".
   - The countries you may place in glow, and the rest dim. Each tap places one.
   - A glowing country's box is marked with what the choice costs or needs, and the banner says what the mark means
     (owner, 24 Dec 2026): "×2" where a placing costs 2 points, "4+" for the draw an intervention needs, and a red
     "4+!" where it would cause a crisis. A phone's whole map draws no marks: a tap on a badge there only opens its
     region, where they show before the tap that answers. The List says the same in words.
   - On a phone at "Whole map", tapping a small country first zooms into its region, so every target is at least
     44 px. A mouse click never zooms (3 Dec 2026, the owner: "on the desktop version players can zoom in and out with
     the mouse wheel, so we should eliminate the click to zoom functionality because it is clunky"): it opens a
     country's details, or picks a glowing one, and the wheel and a trackpad pinch zoom. The map tells a mouse from a
     finger by the pointer event's type, not by the platform, so a touch laptop's finger taps zoom as a phone's do.
6. **The turn passes.** The card goes to the Discard, the newest move shows, and the rival's turn begins.

## The move player

The owner chose this on 3 Dec 2026 (#883, step 1: "All recommended"; `docs/proposals/visible-events.md`, piece 1),
built in #885:

- When a frame arrives with several events, the screen plays them one at a time. Each event gets a beat, about 0.7 s at
  Normal. The thin banner says what is happening now, with Skip beside it, and the map lights the country the event
  acts on and moves to that country's region, then back to the whole map at the end.
- Your own events play at Fast, except a result that a draw decided (an intervention, a realignment or a tech race
  attempt), which stays about 2 seconds at Slow and Normal (owner, 23 Dec 2026). Skip, a tap anywhere or
  Escape jumps to the end. The next decision waits until the move has played or been skipped.
- The menu has a Move speed setting: Slow, Normal, Fast or Instant, kept between games. A device that asks for less
  motion gets Instant, and its lit countries hold still instead of pulsing.
- It works in every mode: against the AI, online, watching, Test mode, the replay and the tutorial, where the coach
  keeps the step's words until the move has finished.

Claude's choices, not the owner's words (Decision (architect) on #885):

- Slow is 1.2 s a beat and Fast 0.35 s, for the owner to tune. Instant shows each frame at once, as before.
- Drawing a card, a hidden draw, the lead cards revealed, a region scored and a marker get no beat of their own:
  each sounds with the next event that has one. A region scored goes to the scoring walk, after the events before it.
- The banner's line is the event's own log line ("SAE placed 1 influence in Poland for 1 point."), so the banner never
  says more than the log. Until the move ends, the screen keeps the numbers from before it.
- A tap skips once it has done its own work on the screen (a menu opens, a card opens to read), so it never lands on a
  choice that the end of the move brings. Skip is a 44 px tap target, but only its face in the banner's row is drawn.
- A replay plays only its next step, and nobody's events are hurried there; a jump of several steps shows at once.
- With more than 12 beats waiting for a spectator (whose tab slept), the oldest frames show at once, with no sound.
  A player's own game never drops any: the AI's whole answer and the turn's end arrive while the player's own last
  result still plays, and that result was lost (playtest round 3).
- A recap of the rival's move stays until the player taps it away or the rival moves again (owner, 24 Dec 2026, in chat,
  who approved it with the move speed unchanged). It has one line for each cause: each card played, with its points or its
  event and every country it changed ("SAE played Golden Shield for its event: Mexico +1."), each reaction
  (reactions that fire together share a line, "Reactions (Golden Shield, Open Markets): Mexico +1."), and each
  intervention with its draw or realignment with its totals ("Intervened in Poland, drew 2: LIO -1, SAE +2."). "Show again" beside it
  plays the move again. What the rival does through a card the player played is no move of the rival's: alone it leaves the
  last recap in place, and it is told under the card's name ("Oslo Accords' event: Poland +1.") only beside a
  move of the rival's own (its lead card, or its next card). Where nothing tells which card did something, the recap names none ("For SAE: Poland +1."). On a phone it
  stands in the empty strip at the map's left, under the map tools, and scrolls inside itself when long: it covers no
  country or details box and takes no height from the map. In the list view, beside the chips' row under a yes/no's card, or with the folded card, the answers and
  the lasting chips all showing, it stands in the chips' row instead, one line high and scrolling while any chip shows. On a large screen it stands beside the map
  tools: over the whole map it keeps to their row, low and wide, so no region's name or home box is under it, and
  zoomed in it stands in the top right corner below the region header, where the zoom keeps clear of it. With the List
  open it shares a row above the List with the lasting chips, as on a phone (27 Dec 2026 playtest).
- After each point the List stays where it is: its buttons stay in place, switched off, until the point has landed, and
  the keyboard stays on the country just used while it can still be chosen (27 Dec 2026 playtest).
- Several of the rival's moves before you answer are told in one recap, their lines in the order they happened: its
  lead card that resolves just before yours, or reactions at a turn's end, then what it does next. "Show again" plays
  them all, and lines you have tapped away do not come back with a later move (Decision (architect), #1106).
- The lasting chips stay in one row at every size, and "+N more" at its end counts those that don't fit (owner, 25 Dec
  2026, in chat: "1 and 1", the first "1" being the option of one row, then "+N more"). So a change in force can be out of
  sight until "+N more" is tapped; before, the chips wrapped into more rows, which squeezed the map on a phone and covered
  countries on a large screen. What fits is measured, and no name is cut. Kept in the row first is the chip whose card is
  firing, ending or being set, then the modifiers, the waiting reactions and the lasting markers, the newest first; the
  order on screen doesn't change. "+N more" opens a list of every change beside the row, and the game goes on around it:
  it closes on a second tap, Close, a tap outside, Escape, a new decision, or when everything fits again (Decision
  (architect), #1106).
- When the device asks for less motion, the menu says so and keeps the chosen speed for later.

## What stays the same

- **Rules and game state.** The rules, the frames and the decisions don't change. All of this is presentation: nothing
  goes in the engine, the scenario or the game state.
- **Decision 6.**
  - Designed for 844x390 landscape first.
  - One prompt component per decision kind.
  - Animation from events, never from comparing states.
  - Pan and zoom move one wrapper with CSS transforms, outside React renders. The wrapper asks for `will-change` only
    while the view moves and drops it when the view settles, so the browser draws plaques and labels again at the new
    size and they stay sharp (#877).
  - The List view stays as an alternative to the map.
  - The hand strip is Decision 6's bottom sheet in its folded form: it never covers a country at "Whole map", and a
    lifted card drops back when you tap elsewhere.
- **Access.** Tap targets of at least 44 px, keyboard play, and screen-reader names for every piece.
- **Every mode uses this screen.** That includes vs AI, online play, watching, Test mode, the replay and the tutorial,
  and the home menu sits on the map.
- **AI difficulty.** In a game against the AI, the player picks the AI's difficulty before the game starts.
  - A new player's default is **Medium**.
  - The chosen difficulty shows in the Details panel and in the game's replay (owner, 21 Nov 2026, #508).
- **Colours.** LIO is blue and SAE is red, in every era.

## Build order (Phase 4)

The owner approved this file on 29 Nov 2026 ("Approved"), and the Phase 3 issues below break the build into steps.
The newest move now shows in the thin banner between prompts, and the log opens from it and from the Log button in
the hand strip.

| Step | Issue | What it builds                                                                            | Needs                |
| ---- | ----- | ----------------------------------------------------------------------------------------- | -------------------- |
| 1    | #767  | Every game against the AI is played on the six-region map                                 |                      |
| 2    | #768  | Online games and watching use the six-region map                                          |                      |
| 3    | #769  | The home menu is a slim panel on the live map                                             | #767                 |
| 4    | #770  | The centred status strip, the prompt in the thin banner, the Log button in the hand strip |                      |
| 5    | #771  | Whose turn it is: emblems, the home box pulse, the online deadline ring                   | #770                 |
| 6    | #772  | Country plaques wherever they fit, badges where they would overlap                        |                      |
| 7    | #773  | Region labels with pips, and the region header with arrows                                |                      |
| 8    | #774  | The whole hand in the strip with no sideways scroll; the Discard and Removed piles        | #770                 |
| 9    | #775  | A card always opens whole, with room for its picture, from anywhere                       | #774                 |
| 10   | #776  | The decision card, whose two answers read at a glance                                     | #770, #775           |
| 11   | #777  | An era's scoring, region by region, then its total                                        | #775                 |
| 12   | #779  | The lead cards and the end of the game as panels                                          | #775                 |
| 13   | #780  | Replays and watching on the new screen; the Details drawer's contents                     | #770, #774           |
| 14   | #781  | The tutorial coach beside the piece it explains                                           | #770, #772 to #774   |
| 15   | #778  | One type scale, tabular numbers and SVG icons across the new screen                       | all of steps 3 to 14 |
| 16   | #783  | The era themes' colours on every new piece, with a contrast check over the map            | #778                 |
| 17   | #784  | Home and the screens around a game wear the era theme too                                 | #783                 |
| 18   | #785  | Every screen state in every era theme, checked at both sizes                              | #783, #784           |

Steps 1, 2, 4, 6 and 7 need nothing else and can be built in any order; step 2 is server work.
Steps 15 to 18 come last so they style and check the finished pieces. Screens outside a game wear Era 1's theme,
the one the app already shows before a game's era is known.

## Later, not in these steps

- **Staged answers with undo.** Decision 6 lets a player place all their influence with free undo and confirm once.
  Today each placement is its own decision. Building that changes how answers are sent, so it needs the `architect`
  agent first, and its own task.

## Home menu screens

The owner settled these on 10 Dec 2026 ("Approve your recommendations for 1-4. For 5:3."), from the night run's design
questions. Each is its own task; the home menu gains the entry when its screen exists. Watching keeps opening from a
watch link, as today.

- **Continue game** lists your online games waiting on your move, newest first, and your unfinished games against the
  AI, last played first, each with when it was last played. Choosing one opens that game where it stands. Unfinished AI
  games are saved on the device. A free player keeps one, an owner of the Full Game up to 20. The side picker offers to
  continue the last one played. With no room for another, it asks before a new game replaces the one played longest ago;
  a game you have not moved in yet is replaced without asking. A finished game stays saved until its Game over panel has shown, so a page loaded again during the last
  scoring still comes to the result. That panel says the replay is gone once you leave it, and tells an owner how to save it. A game saved before a rules change cannot be continued: the screen says so, and it stays on the device until
  you remove it or a new game needs its place (#1106).
- **Replays** lists your finished online games, newest first. Replays past their 5 days (Decision in
  `docs/architecture.md`) are left out, except an owner's last 5, which stay however old. A line under the list says
  how long replays are kept. Choosing one opens the replay viewer, as a watch link does today. **Open a replay file** is
  there for everyone, signed in or not, and opens the same viewer. In every replay, an owner of the Full Game has
  **Save replay** in the menu, under Close, which puts the replay in the device's downloads as a file.
- **Codex** (#1106) shows every card to read, by era and side, with the future cards under their own heading. Everybody
  reads every era, with no "Full Game" note since every era is free to play (owner, 27 Dec 2026). It plays no card and
  starts no game.
- **The Full Game** opens the offer: what the purchase unlocks today, the buy button, and restoring or redeeming a code.
  It shows only to a player who doesn't own it, and to nobody while the app is still checking or a purchase just paid
  for is on its way: the panel then says the payment went through, and nothing can be bought anywhere until it is there.
  The browser remembers the payment for a day, over a reload and in its other tabs, and only for the player who paid.
  No other entry is locked or tagged, and no game ends with the offer (owner, 27 Dec 2026).
- **Settings** holds Move speed, sound volume and the default AI difficulty, and, when you are signed in, the account
  items: sign out and delete account. The home panel keeps its mute toggle.
- **Sign-in** says why it is asked for and what the address is used for: the code, and the mail about a waiting turn.
  Opened by a purchase control, it is about that instead: after buying's sign-in the payment page opens by itself
  (unless the game is already owned), and a gift code typed before signing in is still there to redeem.
- **Map labels:** a region label too long to clear its countries gets a shorter name on the map; countries do not move
  for a label. The plaques that touch a region's edge by a pixel or two stay as they are. The owner chose the short
  name **Eurasia** for Eastern Europe and Central Asia (10 Dec 2026, over "E. Europe & C. Asia"); it is the map label
  only (`regionShort` in `sixRegionLayout.ts`), planned on one line, and the region's full name stays in the Details
  panel, the rules text and for a screen reader.
