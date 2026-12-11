Proposal, not a rule

**Decided 11 Dec 2026 (owner, in chat: "Agree with your recommendation to settle credibility numbers later"):
option 1, the numbers come later, from a balance pass once the engine has Credibility.** The shape (the example in
option 1: a requirement by Escalation band, counted at turn end, interventions only) waits on the owner's one-line
pick.

# Credibility's missing numbers

**Question.** What are Credibility's numbers (the intervention points a side must spend each turn, how they fall as
Escalation rises, when the gap is counted, whether card events count)? `docs/design/map-and-points.md` ("Escalation",
open question 5) and `docs/design/tutorial.md` ("Not decided yet") both wait on this.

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
