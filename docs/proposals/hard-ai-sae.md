Proposal, not a rule

# Hard as SAE against Hard as LIO

**Question.** #694 was closed with "reopen only if a later measure shows Hard worse as SAE" (owner, 1 Dec 2026;
`docs/follow-ups.md`). Does a measure at current `main` show that?

**Recommendation (first): no change, leave #694 closed.** Hard v Hard is now close to level, closer than at the 27 Nov measure.

## The numbers

`node tools/balance/run.mjs --lio-tier hard --sae-tier hard --games 50 ...` at `main` commit `e7c49a09`.

| Scenario and seed                       | LIO wins | SAE wins | Draws |
| --------------------------------------- | -------- | -------- | ----- |
| `--scenario six-region --seed dp-hh-1`  | 26       | 22       | 2     |
| `--scenario six-region --seed dp-hh-2`  | 25       | 24       | 1     |
| `--scenario 2025-2027 --seed dp-hh25-1` | 30       | 17       | 3     |
| `--scenario 2025-2027 --seed dp-hh25-2` | 26       | 22       | 2     |

Six-region, 100 games: LIO 51, SAE 46, 3 draws (51%). 2025-2027, 100 games: LIO 56, SAE 39, 5 draws (56%).
Earlier measures: 60-38-2 (27 Nov, six-region, `hh6r-1..2` at `b9af85e`) and 65-31-4 (1 Dec, 100 games); Medium v
Medium was 47% for LIO. Easy v Easy on the same seeds' pattern leans LIO 62-37-1 (six-region, `dp-six-region-1..2`).
So SAE is not worse under Hard than under Easy; the game as a whole leans LIO by 1 to 12 points, and Hard narrows it.

## Options

1. **No change** (recommended). The trigger in #694 has not happened.
2. **Re-measure at 200 games** (deferred: `docs/workflow.md`, "Long test runs wait until the rules are locked in") before the next release, to see whether the 2025-2027 lean (56%) is real: 100 games
   cannot tell 56% from 50% with confidence (about plus or minus 10 points).
3. **Look at SAE's play in the 2025-2027 game** (`packages/ai/src/`), only if option 2 still shows 56% or more.

## Repeat

```
node tools/balance/run.mjs --scenario six-region --lio-tier hard --sae-tier hard --games 50 --seed dp-hh-1   # and dp-hh-2
node tools/balance/run.mjs --scenario 2025-2027 --lio-tier hard --sae-tier hard --games 50 --seed dp-hh25-1  # and dp-hh25-2
```

Commit `e7c49a09` (10 Dec 2026); about a minute per run.
