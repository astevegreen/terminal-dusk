# Cross-package test suites

Suites here play whole games, so they need several packages at once (engine, content and the AI as a player).
Each package's own unit tests live inside that package instead.

- `fuzz/` - fuzz suites, run by `pnpm fuzz:quick` (1,000 games) and `pnpm fuzz` (10,000 games; CI plays 10,000 on main and on pull requests that touch the core, 2,000 on others).
  Each suite reads how many games to play from the `FUZZ_GAMES` environment variable (100 if unset).
  - `engine.test.ts` plays random games and checks the architecture's invariants at every step (`checks.ts`).
  - A failing game prints its record (setup, seed and answers). Once the bug is fixed, the record goes into
    `fixedGames.ts`, which is replayed on every run.
  - `harness.test.ts` proves each check catches what it should.
  - `influence.test.ts` plays random games on the content test map, so the map and influence check
    (`influenceChecks.ts`) runs on real states.
  - `sixRegionBase.test.ts` plays the shipped base game as the app starts it (six-region map, Credibility, the
    opening, the era-scoring cap) and checks Credibility (`credibilityChecks.ts`, the one place for its rules), the
    cap (`baseGameChecks.ts`) and the opening (`openingChecks.ts`) at every step.
  - `phase6Gate.test.ts` is the phase 6 gate's end-to-end check (#689): buy, play a ranked game, rating moves, refund, on the server's in-memory stores. It lives in `fuzz/` only because `tools/gates/suites.mjs` runs just `fuzz/` and `golden/`; it plays one game, not `FUZZ_GAMES`.
- `golden/` - golden replays: saved games that must reproduce exactly. `pnpm golden:check` runs them;
  `pnpm golden:update` re-records them, and only for an intended rules change.

Both are ordinary Vitest files (`*.test.ts`). `tools/gates/suites.mjs` type-checks this folder with `tsconfig.json`,
then runs the suites.
`golden/refill.test.ts` is the first golden replay: a small fixed game that deals, refills and reshuffles hands.
It saves only what a spectator sees (`__snapshots__/`), never the answers, hidden cards or the seed.
`golden/opening.test.ts` records the shipped opening on the six-region map: the bid, the order and the placements.
`golden/engineVersion.test.ts` pins `ENGINE_VERSION`, the engine's part of the ruleset id: it plays fixed games on a
frozen copy of the cards and setups (`engineVersionGames.json`) and compares their fingerprint. After an intended rules
change, put the value it prints into `packages/engine/src/engineVersion.ts`; `golden:update` never changes it. The first
shipped card to use a new step or option is also added to the frozen copy, in the same pull request.
