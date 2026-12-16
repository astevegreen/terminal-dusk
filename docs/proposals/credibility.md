Proposal, not a rule

**Decided 11 Dec 2026 (owner, in chat: "Agree with your recommendation to settle credibility numbers later"):
option 1, the numbers come later, from a balance pass once the engine has Credibility.** The shape (the example in
option 1: a requirement by Escalation band, counted at turn end, interventions only) was picked the same day (owner,
in chat: "1") and is built (#1068; `docs/design/map-and-points.md`, "Escalation"), first switched off in every shipped
scenario. **The numbers: table B (owner, 11 Dec 2026, in chat: "Table B"; #1071)**, which also confirms the three
details the build chose (`docs/design/map-and-points.md`, "Built this way"); Credibility is on in the six-region map
scenario with it. **Changed after playtest (c) (owner, 11 Dec 2026, in chat: "Approve"; #1099): 2 intervention points
a turn at Escalation 0-4, none at 5-6; a gap still moves the track 1.** See "Numbers", "After playtest (c)".

# Credibility's missing numbers

**Question.** What are Credibility's numbers (the intervention points a side must spend each turn, how they fall as
Escalation rises, when the gap is counted, whether card events count)? `docs/design/map-and-points.md` ("Escalation",
open question 5) and `docs/design/tutorial.md` both waited on this (the tutorial's "Not decided yet" line has since gone).

**Recommendation (first): option 1, decide the shape now and the numbers later.** The two things it waited on are known
(2 plays per turn since 21 Nov; scoring since 28 Oct), but the engine has no Credibility yet, so no run can test a number.

## What is decided (owner, 22 Oct)

Each turn each side must spend points on interventions. The requirement is highest when Escalation is low and falls as it
rises. A side that falls short has a credibility gap and the rival scores (the shared track moves towards the rival).
Tech race attempts do not count. Open: the numbers, when the gap is counted, whether card events count.

## What a run can show

Credibility is not in the engine (nothing in `packages/engine/src` mentions it), so the tool cannot play it. It can show
how many intervention points a side spends, which bounds a requirement that most games would meet. From
`node tools/balance/run.mjs --scenario 2025-2027 --games 50 --seed dp-2025-2027-1` and `-2`, `main` `e7c49a09`
(intervene points per game; in brackets, divided by 11 turns, which understates the per-turn figure by about 10 to 15% because about half the games end early on the track):

| AI                       | LIO per game | SAE per game |
| ------------------------ | ------------ | ------------ |
| Easy v Easy, seed 1      | 24.4 (2.2)   | 44.5 (4.0)   |
| Easy v Easy, seed 2      | 24.5 (2.2)   | 44.2 (4.0)   |
| Hard v Hard, `dp-hh25-1` | 16.7 (1.5)   | 15.2 (1.4)   |
| Hard v Hard, `dp-hh25-2` | 17.7 (1.6)   | 14.9 (1.4)   |

These points include Escalation-free turns and include points a side would have spent anyway; they are not a requirement.
Escalation crises in 50 Hard games: 7 (LIO) and 3 (SAE) at seed 1 on six-region, 10 and 1 on 2025-2027 seed 1, so
Escalation does reach 6 and rise and fall, but the tool prints no per-turn Escalation level.

## Options

1. **Decide the shape, number later** (recommended). Write a simple table into the rules, for example a requirement
   by Escalation band, counted at turn end, from interventions only (card events not counted). The owner picks the
   shape in one line; a task builds it and a balance pass sets the numbers with the new tool line.
2. **Leave Credibility out of the first release** and say so in the tutorial's "Not decided yet". No build; the
   tutorial stays silent on it.
3. **Count card events too.** Lets a hand spend its cards on events instead of interventions, but it takes pressure off the map.

## Repeat

```
node tools/balance/run.mjs --scenario 2025-2027 --games 50 --seed dp-2025-2027-1
node tools/balance/run.mjs --scenario 2025-2027 --games 50 --seed dp-2025-2027-2
node tools/balance/run.mjs --scenario 2025-2027 --lio-tier hard --sae-tier hard --games 50 --seed dp-hh25-1   # and -2
```

Read the Map table's "intervene points" column. Commit `e7c49a09` (10 Dec 2026).

## Numbers

**Picked: B** (owner, 11 Dec 2026, in chat: "Table B"; the options were B (recommended), A, C, or "none yet"). The pick also confirms three details the build chose
(`docs/design/map-and-points.md`, "Built this way"): Escalation is read before its end-of-turn fall, both sides short
moves the track by the difference, and an intervention paid for by a card event's points counts; say so if any
should change. Each table is a file in
`docs/proposals/credibility-numbers/`; the pick was copied into the six-region map scenario's map data (#1071), which
turned Credibility on, and the tutorial's "Not decided yet" line went.

| Table                  | Escalation 0-2 | Escalation 3-4 | Escalation 5-6 | Gap moves the track |
| ---------------------- | -------------- | -------------- | -------------- | ------------------- |
| A, light (`a-light`)   | 2              | 1              | 0              | 1                   |
| B, middle (`b-middle`) | 3              | 2              | 0              | 1                   |
| C, heavy (`c-heavy`)   | 4              | 2              | 1              | 2                   |

The band edges sit on Escalation's thresholds (3 closes the first region, 5 the third), so a calm world asks the
most and the brink excuses restraint. Without Credibility a side spends about 1.5 to 1.8 points a turn on
interventions (13 to 16 a game over about 9 turns, Medium and Hard alike), so every table is near what sides already
spend.

**Runs** on the 2025-2027 scenario at `main` `518a6252`, Medium v Medium 200 games for each of seeds `cred-mm-1` and
`cred-mm-2` (400 games a row), Hard v Hard 20 games for each of seeds `cred-hh-1` and `cred-hh-2` (40 games a row).
Gaps are per game, a game lasting about 9 turns. "Decided" is the games a credibility gap pushed over the track's end.

| Medium v Medium (400) | LIO wins | SAE wins | draws | LIO gaps a game | SAE gaps a game | track ends | decided by a gap |
| --------------------- | -------- | -------- | ----- | --------------- | --------------- | ---------- | ---------------- |
| off (today)           | 148      | 242      | 10    | -               | -               | 195        | -                |
| A, light              | 157      | 235      | 8     | 1.2             | 1.8             | 197        | 3                |
| B, middle             | 155      | 238      | 7     | 1.8             | 2.2             | 196        | 0                |
| C, heavy              | 160      | 235      | 5     | 3.8             | 4.4             | 226        | 26               |

| Hard v Hard (40) | LIO wins | SAE wins | draws | LIO gaps a game | SAE gaps a game | track ends | decided by a gap |
| ---------------- | -------- | -------- | ----- | --------------- | --------------- | ---------- | ---------------- |
| off (today)      | 17       | 22       | 1     | -               | -               | 19         | -                |
| A, light         | 18       | 21       | 1     | 1.2             | 1.9             | 23         | 0                |
| B, middle        | 17       | 23       | 0     | 2.0             | 2.3             | 22         | 0                |
| C, heavy         | 18       | 21       | 1     | 3.6             | 3.8             | 21         | 1                |

**What the runs show.** The AI does not know Credibility exists yet, so these games show how often a side falls short
when it plays as it does today, not how play would change. None of the tables moves the win rates beyond the
noise of these samples; SAE falls short a little more often than LIO, which nudges the track LIO's way. A and B
leave the end of the game to the regions: A gives each side a gap in about one turn in six, B in about one in four.
C gives a gap in nearly every other turn and, with its gap of 2, decides about one Medium game in sixteen on its own
and ends more games early at the track's end (226 of 400, against 195 without it).

**Recommendation: B.** It is the strongest table that leaves the regions to decide the game: a side that neglects
interventions pays about twice a game, which makes the rule felt, while no game in these runs ended on a gap. A is
so light that a single 2-point intervention in a calm turn meets it. C would let Credibility decide games before the
AI has learnt to answer it. Once the AI plans for Credibility (follow-up), rerun B and C (deferred: `docs/workflow.md`, "Long test runs wait until the rules are locked in"): a side that meets its
requirement more often will gap less, and C may then be the better fit.

**Repeat** (about a minute for each Medium line, about 6 minutes for each Hard line on this PC):

```
node tools/balance/run.mjs --scenario 2025-2027 --lio-tier medium --sae-tier medium --games 200 --seed cred-mm-1 --numbers docs/proposals/credibility-numbers/b-middle.json
node tools/balance/run.mjs --scenario 2025-2027 --lio-tier hard --sae-tier hard --games 20 --seed cred-hh-1 --numbers docs/proposals/credibility-numbers/b-middle.json
```

Use `-2` seeds for the second sample, the other files for A and C, and leave out `--numbers` for the "off" rows.
Read "Credibility gaps", "how the game ended" and "Track ends by".

### After playtest (c): 2 at Escalation 0-4, none at 5-6

**Changed** (owner, 11 Dec 2026, in chat: "Approve"; #1099). In playtest (c) (`docs/playtests/2026-12-11-fun.md`)
the 3 points asked at Escalation 0-2 felt like a chore and pushed the player into interventions they knew would fail.
The six-region map scenario now asks 2 intervention points a turn at Escalation 0-4 and none at 5-6; a gap still
moves the track 1. Table B stays in `credibility-numbers/b-middle.json` as the record of the first pick.

**Runs** on the six-region scenario at `main` `f8dc441b` (with the AI of #1117 and the era scoring cap of #1112),
100 games a row, the default seed. Gaps are each side's total over the 100 games; "turn 3 ends" is the games the
first era's scoring pushed over the track's end.

| Six-region, 100 games  | LIO wins | SAE wins | draws | LIO gaps | SAE gaps | track ends | turn 3 ends | crises (LIO / SAE) |
| ---------------------- | -------- | -------- | ----- | -------- | -------- | ---------- | ----------- | ------------------ |
| Medium v Medium, B     | 38       | 62       | 0     | 66       | 72       | 74         | 29          | 8 / 7              |
| Medium v Medium, 2 / 0 | 39       | 60       | 1     | 69       | 87       | 48         | 0           | 10 / 2             |
| Hard v Hard, B         | 43       | 54       | 3     | 82       | 79       | 67         | 22          | 20 / 6             |
| Hard v Hard, 2 / 0     | 41       | 58       | 1     | 99       | 118      | 46         | 1           | 20 / 5             |

**What the runs show.** The win split stays within these samples' noise. Under table B about a quarter of the games
ended at the first era's scoring on turn 3; with 2 / 0 almost none do, so more games run all 10 turns (track ends 74
to 48 Medium, 67 to 46 Hard). The gap totals rise a little because the games last longer (about 8.3 to 8.5 turns
against 6.7 to 7.2); a gap a turn is about as likely as before, since the AI still does not plan for Credibility. One
Hard game ended on a gap. Re-test once the AI weighs Credibility (`docs/follow-ups.md`).

**Repeat** (seconds for the Medium line, about 25 minutes for the Hard line on this PC):

```
node tools/balance/run.mjs --scenario six-region --games 100 --lio-tier medium --sae-tier medium
node tools/balance/run.mjs --scenario six-region --games 100 --lio-tier hard --sae-tier hard
```
