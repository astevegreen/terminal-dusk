# Plays per turn: 3 against today's 2 (#922)

Status: a measure, not a rule. Owner, 5 Dec 2026, in chat (#922): try 3 plays a turn as a playtest option first (the dev server's Test mode against Medium); the real game stays at 2 plays (owner, 21 Nov 2026, docs/design/core-loop.md). The measure itself merged in #938 (commit 738d916d).

Since 24 Dec 2026 (#1106) Test mode also has "Test: hands of 6, 3 plays": the same playtest with hands of 6. The numbers
below are for hands of 8 only.

The first-player report (4 Dec 2026, design question 5) found that with an opening card and 2 more plays from a hand
of 8, a side can nearly always avoid playing a rival's card. The owner chose to try an opening card and 3 more (4 of 8) in AI-against-AI games first. This is that measure. Nothing in the game changed: no scenario, card or rule, and the
AI is not tuned for 3 plays.

## How it was run

The base game as it is played on the map: the six-region map with the first deck, 10 turns, hands of 8, Era 2 on
turn 4 and Era 3 on turn 6, the score track starting 7 towards SAE and ending at 20. It includes #910 (an
intervention in a battleground raises Escalation by 1). 200 games each, the same seeds for every setting (game `i`
uses match seed `plays-922-<i>` and AI seeds `2i` and `2i+1`):

```
node tools/balance/run.mjs --scenario six-region --games 200 --seed plays-922 --plays 2 --lio-tier medium --sae-tier medium
node tools/balance/run.mjs --scenario six-region --games 200 --seed plays-922 --plays 3 --lio-tier medium --sae-tier medium
node tools/balance/run.mjs --scenario six-region --games 200 --seed plays-922 --plays 2 --lio-tier hard --sae-tier hard
node tools/balance/run.mjs --scenario six-region --games 200 --seed plays-922 --plays 3 --lio-tier hard --sae-tier hard
```

Add `--json` for the same numbers as JSON. The report's "Turns" section (tools/balance/README.md) holds the game
ends, rival cards, hands at each era's end and the draw pile.

## The numbers

|                                                         | Medium, 2 plays | Medium, 3 plays | Hard, 2 plays | Hard, 3 plays |
| ------------------------------------------------------- | --------------- | --------------- | ------------- | ------------- |
| LIO wins / SAE wins / draws                             | 100 / 95 / 5    | 111 / 88 / 1    | 134 / 60 / 6  | 129 / 69 / 2  |
| LIO win share                                           | 0.500           | 0.555           | 0.670         | 0.645         |
| Games ended at 20 on the track                          | 81 (40.5%)      | 96 (48.0%)      | 89 (44.5%)    | 113 (56.5%)   |
| ... of them on turn 3 / 5 / 10                          | 9 / 28 / 44     | 5 / 44 / 47     | 4 / 31 / 54   | 7 / 51 / 55   |
| Games ended at the turn limit (turn 10)                 | 119             | 104             | 111           | 87            |
| Average end turn, all games                             | 8.98            | 8.72            | 9.08          | 8.48          |
| Score track at the end (average; + favours SAE)         | 0.04            | -2.58           | -6.22         | -4.74         |
| Rival cards played for points, per game: LIO / SAE      | 6.67 / 5.35     | 9.90 / 7.72     | 8.11 / 6.89   | 11.13 / 8.87  |
| ... per play made: LIO / SAE (about)                    | 0.37 / 0.30     | 0.38 / 0.29     | 0.45 / 0.38   | 0.44 / 0.35   |
| Rival cards picked as opening card, per game: LIO / SAE | 4.18 / 3.47     | 4.08 / 3.21     | 2.01 / 1.07   | 1.67 / 0.61   |
| Escalation crises (either side)                         | 0               | 0               | 0             | 0             |
| Cards left in hand at each era's end                    | 5               | 4               | 5             | 4             |
| Draw pile reshuffles per game                           | 0               | 1               | 0             | 1             |
| A hand starting a turn short of 8                       | never           | never           | never         | never         |

The track scores only at each era's end (turns 3, 5 and 10), so a game reaching 20 ends on one of those turns. "Per
play made" divides each side's rival cards played for points by its plays (plays per turn times the average end
turn), so it is approximate: extra plays from cards such as Hypersonics are not in it.

## What changed between 2 and 3 plays

- **More rival events per game, but not a larger share of plays.** Each side gives its rival about 45% more events
  per game (Medium LIO 6.7 to 9.9, Hard LIO 8.1 to 11.1), because it makes 50% more plays. The share of plays that
  give the rival an event stays about the same (about 1 in 3 for Medium, 2 in 5 for Hard). A hand of 8 still leaves 4
  cards to choose from at a turn's end, so a side is not forced into rival cards more often per play.
- **Games are decided more often.** Games reaching 20 on the track rise from 40.5% to 48% (Medium) and from 44.5%
  to 56.5% (Hard), mostly at the end of Era 2 (turn 5): 28 to 44 games (Medium), 31 to 51 (Hard). Games last a little
  less on average (8.98 to 8.72 turns, Medium; 9.08 to 8.48, Hard).
- **Side balance moves little.** Medium LIO goes from 50.0% to 55.5% of games, inside what 200 games can tell apart
  (a margin of about 7 points either way). Hard LIO, already well ahead at 2 plays (67.0%), is at 64.5%. Neither
  setting fixes or worsens the Hard AI's lean to LIO.
- **No Escalation crises at either setting.** The AI never lets Escalation reach 6, with 2 or 3 plays, so this
  measure cannot say whether more plays bring more crises for a human.
- **The draw pile holds.** At 3 plays the discards are shuffled back about once a game; no hand ever started a turn
  short. The deck needs no change.
- **Opening picks of rival cards barely change** (slightly fewer at 3 plays).

## What this cannot tell

The AI picks what to play by its own scoring; it does not feel "forced". The numbers show how often a rival's card
went for points, not how often a side had no better choice. Whether the third play makes the central tension bite
for a person can only be found by playing it.
