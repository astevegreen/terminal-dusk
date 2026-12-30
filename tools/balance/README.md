# Balance tool

Plays many games of the first deck between two Easy AI players and counts what happened, so we can see whether
one side or one card does better than the others.

**Large runs are deferred for now** (owner, 15 Dec 2026): play a few games to check a change, not hundreds, until the
rules are locked in. Pass a small `--games`, such as `--games 10`: the defaults (200, and 100 for the arena) are large
runs. See `docs/workflow.md`, "Long test runs wait until the rules are locked in".

By default the scenario is the first deck's base game (`packages/content/scenarios/base-game.json`): 10 turns, 2
plays each per turn, hands of 8, Era 2 entering on turn 4 and Era 3 on turn 6 (owner, 21 Nov 2026). The
victory rule applies only on a map with scoring: such a game ends the moment a side pushes the score track to its end
(20 steps from the middle; reason `trackEnd`), and otherwise at the turn limit, where the side ahead on the track wins.
An even track goes to the side the tech race marker favours, and is a draw only when that is even too or the map has
no tech race (`packages/engine/src/scoring.ts` `leader`, `turn.ts`). The default scenario has no map, so there
every game ends at the turn limit with no winner. The report is a tool for later, not a verdict on the design.

## Choosing the scenario

```
node tools/balance/run.mjs --scenario first-deck   # the first deck's base game (the same as no --scenario)
node tools/balance/run.mjs --scenario test-map     # the made-up test map (packages/content/scenarios/test-map.json)
node tools/balance/run.mjs --scenario six-region   # the six-region map (packages/content/scenarios/six-region-map.json)
node tools/balance/run.mjs --scenario 2025-2027    # the optional 2025-2027 game: 11 turns, future cards on turns 10 and 11
```

- `first-deck` (the default) prints the same report as no `--scenario`.
- `test-map` plays the first deck's Era 1 cards on the test map scenario, with that scenario's own numbers
  (4 turns, 1 play per turn, hands of 2), map and starting influence. The scenario has no later eras, so only Era 1
  cards play and only their rows are listed. The test map is test data, not the game's map, and its
  victory rule is the map's (a score track of 20 from 0, and region amounts). Its report
  is a smoke check that the action menu works across whole games, not a verdict on balance, and its first line says so.
- `six-region` plays the whole first deck on the six-region map scenario, with that scenario's own numbers, map,
  battleground lists and starting influence, and the first deck's eras (the map scenario has a battleground list for
  each era but no cards of its own). The scenario's map has scoring (a track of 20 each way from the middle, and region
  amounts), so games end at the track's end or the turn limit; a `--numbers` file with a `scoring` block replaces
  those numbers for a run.
  Either way it is not a verdict on balance, and its first line says so.
- `2025-2027` plays the optional 2025-2027 game (#601) as the host starts it: the six-region map, 11 turns, and
  the future cards entering on turns 10 and 11. Like `six-region` its report is a smoke check, not a verdict on balance.
  Era 3 scores once, at the end, from the map's `future` battleground list, so a run is refused when a `--numbers`
  file leaves that list different from `era-3`'s (name both, with the same countries; the `future` list is also the
  `future-early` one unless the file names that too), or when `--era` options bring
  the future cards in while another era is in play.
- Cards that change influence in a named country (#1106) do nothing in the `first-deck` and `test-map` runs: the first
  has no map, and the test map has none of those countries. Judge those cards with `--scenario six-region`.
  A card's move of the score does nothing in `first-deck` either.
- Any other value is refused with the allowed values and the usage line, and no game is played.

## Choosing each side's AI tier

`--lio-tier` and `--sae-tier` (each `easy`, `medium` or `hard`, Easy when left out) pick the AI tier of one side, so a run can
pit Medium against Easy. A run that uses either option adds a line under the results by side with the tiers and how
many Escalation crises each side caused (a crisis is Escalation reaching 6; the side that caused it draws the cost),
and how many tech race attempts each side made (the public `techRaceAttempted` events; zero while the AI never picks
the action). Without them the report is exactly as before.

```
node tools/balance/run.mjs --scenario test-map --games 200 --lio-tier medium --sae-tier easy
```

## How to run it

```
node tools/balance/run.mjs                      # 200 games, base seed "balance"
node tools/balance/run.mjs --games 50 --seed x  # 50 games from base seed "x"
node tools/balance/run.mjs --json               # the same numbers as JSON
```

`--games` must be a positive whole number. The same arguments always print the same report: game `i` (counting
from 0) uses the match seed `<base>-<i>`, and the two Easy players use seeds `2i` (LIO) and `2i+1` (SAE).

Each game runs through the match host exactly as a real match would: each player sees only its own screen
(its view and its waiting decision). When both sides must answer at once, LIO answers first. The map numbers come
from the spectator's screen (the public view and public events), never from the game state. If a player throws or
gives no answer to a decision, the run stops with that game's number, match seed and the decision, instead of
hanging.

## What the numbers mean

- **Average answers per game**: how many answers both players gave, on average.
- **Results by side**: wins, losses and draws (a game with no winner), and how often each way of ending a game
  happened (for example `turnLimitReached`).
- **Cards, per side**: one row per card, with its id and name, and for LIO and SAE separately:
  - **picks**: how often that side chose the card as its opening card for a turn;
  - **event** and **points**: how often that side played the card for its event or for its points;
  - **games**: in how many games that side picked or played the card at least once;
  - **win**: of those games, the share that side won (`-` when it never used the card; `null` in JSON).
    While no game has a winner, the report says so in one line and leaves this column out.

Every pick and play counts, so a card played twice in one game counts twice (but that game counts once in
**games**).

- **By era**: one row per era of the run's setup (era-1, era-2, era-3 on the first deck). Which era a card belongs to comes from the card itself
  (its `era`), not from its id.
  - **cards**: how many cards that era has in this run's games;
  - **used per game**: on average, how many different cards of that era were picked or played in one game by
    either side. A card both sides used in the same game counts once, so this never exceeds **cards**;
  - **share used**: that number out of the era's cards (0.250 means a quarter of them, on average);
  - **uses per game**: on average, all picks plus plays of that era's cards in one game.
  - An era the run leaves out shows "left out" and no numbers.

- **Map, per side** (only on a scenario with a map, such as `test-map`; left out otherwise, in the text and in the
  JSON's `map`): for LIO and SAE, averages per game of
  - **influence**: its influence on the whole map when the game ended;
  - **countries controlled**: how many countries it controlled when the game ended (the engine's own control rule);
  - **place points**, **intervene points**, **realign points**: the points it spent on each action of the menu. These
    are read from the game's public events: each influence placed counts its cost (1, or 2 where the rival had
    control), an intervention counts the points put into it, and each realignment attempt counts 1. Points a side
    could not use (or chose not to, by passing or stopping a realignment early) count nowhere.

- **Era ends, per side** (only on a scenario with a map; the JSON's `eraEnds`): one row per era and side, taken when
  the next era starts and when the game ends, with the battleground list of the era that is ending. Averages per
  game, over the games that reached that era's end, of
  - **countries** and **battlegrounds**: how many it controlled on the whole map;
  - **regions present**, **regions ahead**, **regions every BG**: in how many regions it reached that level, by the
    scoring rules' definitions (docs/design/map-and-points.md, "Scoring"). A side counts only its highest level in
    each region; in a region with no battlegrounds that era, ahead counts countries only.
    This section is control only: the amounts and the score are in the Score section below.
- **Score** (only on a map with scoring, which `--numbers` can give; the JSON's `score`): the real engine scores
  every region at each era's end, so this section reports what that did over the games:
  - **Score track**: the start, and where the track ended (average, lowest, highest; positive favours SAE);
  - **how the game ended**: a side reached its track end, the side ahead after the last era won, or an even track
    (counted as a draw here: the tech-race tie-break cannot be measured yet), with each side's wins;
  - **Track ends by**: what moved the track over its end in those games: a region's scoring, an escalation crisis,
    or something else (a card, or the tech race's era bonus), and with Credibility on, a credibility gap;
  - **Track moved per game**: how far escalation crises and credibility gaps moved the track per game on average,
    and how far the era scoring cap (`maxMove`) held it back from what the scorings were worth (positive favours
    SAE; a move cut short at the track's end counts in full);
  - **Score per era** and **Score per region**: the points each side got on average and the net swing (SAE minus
    LIO), over the games that scored it; the region table also counts the games the region **decided** (it pushed
    the track over its end, or moved it most towards the winner) and their share. A game whose track end came from a
    crisis or something else has no deciding region.
    The tool reads only public frames, as the app does.

- **Credibility gaps** (only on a map with Credibility, which the shipped map has since #1071; the JSON's
  `credibility`; #1105), from credibility-stats.mjs: each side's gaps, and of them how many came
  - **no target all turn**: the side could intervene nowhere (the rival had influence only in closed regions) at
    every one of its answers that turn;
  - **in a crisis turn**: an escalation crisis came in the same turn (it drops Escalation to 3, where 2 are owed);
  - **none owed at the turn's highest**: the table asks nothing at the highest Escalation the turn reached;
  - **by requirement**: the gaps at each requirement. The title line has the games with a gap and the gaps' average
    move of the track per game. The turn is the public view's, so the opening counts as part of turn 1.

- **Turns** (every run; the JSON's `turns`, from turn-stats.mjs; #922), read from the spectator's frames and the
  answer logs:
  - **Game ends**: for each end reason (for example `trackEnd`, a side reached 20 on the track, or
    `turnLimitReached`), the games, the average turn they ended on and how many ended on each turn;
  - **Rival cards, per side**: averages per game of the rival's cards it played for points (each one gave the rival
    its event) and the rival's cards it chose as its opening card. Neutral cards and its own cards do not count;
  - **Cards left in hand at each era's end**: the cards each hand held when the era's last turn ended (before the
    next era's refill), or when the game ended, averaged over the games that reached it;
  - **Draw pile**: how often per game the discards were shuffled into a new draw pile, and how often a hand started
    a turn below the hand size because even the discards were empty (with the games that happened in). The deck is
    never changed to avoid it.

  The plays-per-turn measure (`docs/proposals/plays-per-turn.md`) compares these at `--plays 2` and `--plays 3`.

Averages are rounded to 2 decimal places and shares to 3. These numbers come from Easy AI games of a TEST
scenario (a game on a map with scoring ends at the track's end or the turn limit; the default has no map, so no
winner), so they show how the cards flow through a game, not whether the design is good.

## Other turn counts, plays per turn, hand sizes and era arrival turns

These options change only this run's games, on any scenario. No scenario file, card, or game rule changes, and
the hand size stays the scenario's (8 on first-deck, 2 on test-map, where the host therefore refuses `--plays 2`)
unless `--hand` changes it.
The era ids are the chosen scenario's: on `test-map`, which has only era-1, every `--era` is refused.

```
node tools/balance/run.mjs --turns 6 --era era-3@off        # 6 turns instead of 10, era-3 left out
node tools/balance/run.mjs --plays 1                         # 1 play per turn instead of 2
node tools/balance/run.mjs --scenario six-region --hand 6 --plays 3  # the Test mode game of #1106
node tools/balance/run.mjs --era era-2@3 --era era-3@5       # era-2 cards enter on turn 3, era-3 on turn 5
node tools/balance/run.mjs --turns 3 --era era-2@2 --era era-3@off  # 3 turns, era-2 on turn 2, era-3 left out
```

- `--turns <n>`, `--plays <n>` and `--hand <n>` take a whole number, 1 or more. A hand must hold a lead card and
  the turn's plays, or the host refuses the run (`invalidSetup`).
- `--era <era id>@<turn>` sets the turn on which that era's cards join the draw pile; `--era <era id>@off` leaves
  that era's cards out of the game. Use it once per era. Eras you do not name keep the base game's turns
  (era-2 on turn 4, era-3 on turn 6), so a run with fewer turns must also move or leave out the later eras. era-1
  cannot be moved: its cards are always in from turn 1. The base game has no future era (the future cards belong
  to the 2025-2027 game, `--scenario 2025-2027`), so `--era future@…` is refused on the other scenarios.
- On `2025-2027` the future cards extend Era 3: they must join after `era-3` with no other era between (so
  `--era era-3@off` also needs `--era future@off`).
- The future cards may come in two entries (#1106): the older cards as `future-early`, then the 2026 ones as
  `future`, both after `era-3` in that order. `--era future@…` speaks for both: `future@off` leaves out both, and
  `future@<turn>` moves both by the same number of turns (turns 10 and 11 become 8 and 9 with `future@9`).
  `--era future-early@…` moves or leaves out the older entry alone. The report's title says each entry's turn. The
  2025-2027 scenario has both entries, on turns 10 and 11.
- A badly written value, an era named twice, era-1, or an era id the first deck does not have is refused with the
  usage line, and no game is played.
- The game itself refuses some combinations: an era entering on turn 1 or after the last turn, or two eras on the
  same turn. The tool does not check these itself; it stops and prints the host's error code (`invalidSetup`).

The report's first line states the turns, plays per turn and each era's arrival turn (or "left out") that the run
used; `--json` has the same numbers under `setup`.

## Trying other map numbers

```
node tools/balance/run.mjs --scenario six-region --numbers docs/proposals/map-numbers/option-a-history.json
```

`--numbers <file>` lays a JSON file's numbers over the chosen map scenario for this run only; the scenario file does
not change. It needs a scenario with a map (`test-map`, `six-region` or `2025-2027`). Every part of the file is
optional:

```json
{
  "name": "shown in the report's first line",
  "stability": { "taiwan": 3 },
  "battlegrounds": { "era-1": ["ukraine", "taiwan"] },
  "startingInfluence": [{ "country": "taiwan", "lio": 3, "sae": 0 }],
  "scoring": {
    "track": { "end": 15, "start": 0 },
    "maxMove": 10,
    "regions": [{ "region": "europe", "present": 2, "ahead": 4, "all": 6 }]
  }
}
```

- `stability`: the named countries take these stabilities (whole numbers, 1 or more); the others keep theirs.
- `battlegrounds`: the named eras take these lists (each country once); the others keep theirs. Only eras the map
  has a list for can be named.
- `startingInfluence`: replaces the map's whole starting influence list (whole numbers, 0 or more, each country once).
- `scoring`: the map's whole scoring (replaces any it has): `track.end` (whole number, 1 or more), `track.start`
  (a whole number inside the track; negative leans to LIO, whose end is `-end`) and one entry for every region of
  the map, once each, with `present`, `ahead` and `all` amounts (whole numbers, 0 or more). Regions score in the
  map's own order. `maxMove` (optional, a whole number, 1 or more) caps how far one era scoring moves the track
  (#1096); without it the run has no cap, whatever the map's own scoring had. The report then gains the Score section.
- `credibility`: replaces the map's Credibility table for the run (#1068; the shipped six-region map has one since
  #1071): `{ "bands": [{ "from": 0, "required": 3 }, { "from": 3, "required": 1 }], "gap": 1 }`. Each band starts at an
  Escalation level, the first at 0, each later one higher and requiring no more points; `gap` (1 or more) is how far
  a side's credibility gap moves the track towards its rival. The map needs scoring. The report then gains a
  "Credibility gaps" line (each side's gaps over the run), and "Track ends by" counts the games a gap ended.
  Candidate tables are in `docs/proposals/credibility-numbers/`.
- A file that cannot be read, is not JSON, has another key or names an unknown country is refused with the reason,
  and no game is played.

## The AI arena

`node tools/balance/arena.mjs [--a <tier>] [--b <tier>] [--games <n>] [--seed <base>] [--scenario <name>] [--json]`
plays n seeded games of tier A against tier B (Medium against Easy, 100 games on the six-region map, by default)
through the match host, with the two tiers swapping sides every game. It prints each tier's win rate, each side's win
rate, each tier's wins by the side it played, draws and the average game length. It checks the Decision 8 gate for the
pairing: Medium beats Easy in over 75% of games, Hard beats Medium in over 65% (draws count against), and exits 1 when
it fails. 100 Medium-vs-Easy games take about 7 seconds; 200 Hard-vs-Medium games take about 21 minutes.

## The side-balance report (real ranked games)

`node tools/balance/side-balance.mjs <file.json> [--enough <games>] [--json]` reads finished ranked games from a JSON
file and prints, for LIO and SAE, wins, losses and draws, the share of games each side won (draws count as games),
and the average rating move of the player on each side. It never touches the live database: the file is a copy of
rows, `{ "matches": [`match` rows], "ratingChanges": [`rating_change` rows] }` (see
`tools/balance/fixtures/side-balance-games.json`). It reads only the ids, the `ranked` flag, the result in `status`
and the two ratings of each `rating_change` row; a seed or any other column is never read or printed. A game that is
not ranked, not over, or listed twice is skipped and counted. A loss on time and a resignation count as
losses (the other side wins), as the owner approved (27 Nov 2026).

The last line says how many games the sample has and the margin of error of a win share at that size. The owner
decides how many games are enough: with `--enough <games>` the line says how many more are needed, and without it
says that no threshold is set. The report gives no verdict of its own.

To get the file from the database (local stack or live), export it, then report on it:

```
node tools/balance/export-games.mjs games.json    # needs SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY (or API_URL, ANON_KEY)
node tools/balance/side-balance.mjs games.json
```

The export asks for finished ranked games only and names its columns: `match_id`, the two players, `ranked` and
`status` from `match`; the ids and two ratings from `rating_change`. It never selects a seed, a hand or a private or
secret column, and cuts every row to those keys again. Both tables are readable by anyone, so it uses the public key
(no service key), never prints it, and prints only counts and the file path. It pages by id, so it is not capped at
1000 games.

The phase 6 end-to-end check (buy, play a ranked game, rating moves, refund) is `tests/fuzz/phase6Gate.test.ts`.
