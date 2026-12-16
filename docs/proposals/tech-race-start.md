Proposal, not a rule

# The 2025-2027 tech race start: does a side run away?

**Question.** In the optional 2025-2027 game, does either side run away with the tech race, so that the costs or the
success number need a balance pass (`docs/design/tech-race.md`, "Open")?

**Recommendation (first): option 1, change nothing now.** The measured games show no runaway side, and the Hard AI barely uses the action.
The tool cannot yet show the marker's steps, so the measure is weak; ask for a counter before any change (option 3).

## The numbers

All runs: `node tools/balance/run.mjs ...` at `main` commit `e7c49a09`, 50 games each, 11 turns, 2 plays per turn.
Seeds are the base seeds named; game `i` uses `<seed>-<i>`.

| Run (command tail)                                                      | LIO wins | SAE wins | Draws | Tech race attempts (LIO / SAE) |
| ----------------------------------------------------------------------- | -------- | -------- | ----- | ------------------------------ |
| `--scenario 2025-2027 --seed dp-2025-2027-1` (Easy v Easy)              | 30       | 20       | 0     | not printed (no tier option)   |
| `--scenario 2025-2027 --seed dp-2025-2027-2` (Easy v Easy)              | 32       | 18       | 0     | not printed                    |
| `--scenario 2025-2027 --lio-tier hard --sae-tier hard --seed dp-hh25-1` | 30       | 17       | 3     | 1 / 6                          |
| `--scenario 2025-2027 --lio-tier hard --sae-tier hard --seed dp-hh25-2` | 26       | 22       | 2     | 0 / 6                          |

Totals: Easy 62-38 for LIO in 100 games; Hard 56-39-5 for LIO in 100 games. For comparison, the same seeds
pattern on `--scenario six-region` (no future cards, `--seed dp-six-region-1` and `-2`, Easy) gave LIO 62-37-1, and
Hard (`--seed dp-hh-1`, `dp-hh-2`) gave LIO 51-46-3. So the 2025-2027 game leans to LIO about as much as the
base game; the future cards and the tech race add no extra lean.

Read: almost only SAE attempts the race (12 attempts against 1 in 100 Hard games), yet SAE still trails by
about 17 wins in 100. If the race gave a runaway it would show in SAE's results, and it does not.

## What the run cannot show

- The report has no line for the marker's position or who holds each step; the attempts line exists only when a tier
  option is given. A run therefore shows the race's effect on wins, not on the steps themselves.
- Hard AI chooses the action rarely (about 0.1 attempts per game; Easy prints no attempts line), so a human's use is unmeasured.

## Options

1. **Change nothing now** (recommended). Revisit when the Medium AI or a counter exists.
2. **Lower the success number or the costs a little** so the AI attempts more. Only worth it if the owner wants the
   race seen more; the measure shows no imbalance to correct.
3. **Ask a task for a marker line** in the balance report (steps held per side at each era's end), then re-measure
   (the re-measure is deferred: `docs/workflow.md`, "Long test runs wait until the rules are locked in").
   This builds a tool change, not a rule.

## Repeat the measurement

```
node tools/balance/run.mjs --scenario 2025-2027 --games 50 --seed dp-2025-2027-1
node tools/balance/run.mjs --scenario 2025-2027 --games 50 --seed dp-2025-2027-2
node tools/balance/run.mjs --scenario 2025-2027 --lio-tier hard --sae-tier hard --games 50 --seed dp-hh25-1
node tools/balance/run.mjs --scenario 2025-2027 --lio-tier hard --sae-tier hard --games 50 --seed dp-hh25-2
```

Each takes about a minute on this PC. Commit `e7c49a09` (10 Dec 2026).
