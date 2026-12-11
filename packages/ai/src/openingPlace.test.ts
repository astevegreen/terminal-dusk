// Opening placements that vary and contest a battleground (#1104; docs/design/core-loop.md, "Before turn 1: the
// opening"): every tier's 7 opening influence differ between games, from its own seeded random, and take one of this
// era's battlegrounds; in the tutorial's game the Easy AI, SAE, does too.
import { apply, controller, createGame, isBattleground, legalAnswers, pendingFor } from "@terminal-dusk/engine";
import { seedHash, viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, CountryId, PlayerView, Setup, Side } from "@terminal-dusk/engine";
import { SIX_REGION_MAP_SCENARIO, TUTORIAL_LESSONS } from "@terminal-dusk/content";
import { ERA_1_CARDS, FIRST_DECK_RULESET, FIRST_DECK_SCENARIO, scenarioSetup } from "@terminal-dusk/content/first-deck";
import { describe, expect, it } from "vitest";
import { createEasyPlayer, createHardPlayer, createMediumPlayer, createTutorialPlayer } from "./player.ts";
import { newSixRegionMapGame } from "./test/mapGames.ts";
import { WHOLE_GAMES_MS } from "./test/shared.ts";
import type { TestState } from "./test/testGames.ts";

const rules = FIRST_DECK_RULESET;
const TIERS = { easy: createEasyPlayer, medium: createMediumPlayer, hard: createHardPlayer } as const;
type Tier = keyof typeof TIERS;
const SEEDS = 8;

type Player = (view: PlayerView) => AnswerValue | null;

/** Plays the opening of `start` with `players`; returns where each side placed, sorted, and the state after it. */
function playOpening(
  start: TestState,
  players: Record<Side, Player>,
): { placed: Record<Side, string>; end: TestState } {
  let state = start;
  const placed: Record<Side, CountryId[]> = { lio: [], sae: [] };
  let answers = 0;
  while (state.public.opening !== undefined) {
    if (++answers > 400) throw new Error("the opening did not end");
    const side: Side = state.public.pending[0]!.side;
    const value = players[side](viewFor(state, side))!;
    expect(legalAnswers(rules, state, side)).toContainEqual(value);
    if (value.kind === "placeInfluence") placed[side].push(value.country);
    const r = apply(rules, state, { decisionId: pendingFor(state, side)!.id, side, value });
    if (!r.ok) throw new Error(r.error.code);
    state = r.value.state;
  }
  return { placed: { lio: placed.lio.sort().join(","), sae: placed.sae.sort().join(",") }, end: state };
}

/** The battlegrounds of the current era that `side` controls in `state`. */
const battlegroundsHeld = (state: TestState, side: Side): CountryId[] =>
  state.public
    .map!.countries.map((c) => c.id)
    .filter((id) => isBattleground(state.public, id) && controller(state.public, id) === side);

/** The tutorial's game (host tutorialConfig, full edition): the six-region map with the lesson's cards on top. */
function tutorialGame(seed: number): TestState {
  const lesson = TUTORIAL_LESSONS[0]!;
  const name = `ai-tutorial-${seed}`;
  const setup: Setup = {
    seedHash: seedHash(name),
    hands: { lio: [], sae: [] },
    deck: ERA_1_CARDS.map((card) => card.id),
    ...scenarioSetup(FIRST_DECK_SCENARIO),
    map: scenarioSetup(SIX_REGION_MAP_SCENARIO).map!,
    deckTop: [...lesson.deckTop],
  };
  const made = createGame(rules, setup, name);
  if (!made.ok) throw new Error(`createGame refused: ${made.error.code}`);
  return made.value.state;
}

/** A learner who bids and places on the first legal answer each time, and on winning the bid places second (#1097). */
const firstLegal: Player = (view) => {
  const decision = view.public.pending.find((d) => d.side === "lio");
  if (decision === undefined) return null;
  if (decision.kind === "bidContingency")
    return { kind: "bidContingency", value: view.public.contingency!.lio.left[0]! };
  if (decision.kind === "openingOrder") return { kind: "openingOrder", place: "second" };
  return { kind: "placeInfluence", country: view.public.opening!.countries.lio[0]! };
};

describe("AI opening placements (#1104)", () => {
  it.each(["easy", "medium", "hard"] as const)(
    "%s's opening placements vary: over the seeds each side places more than one way",
    (tier: Tier) => {
      const seen: Record<Side, Set<string>> = { lio: new Set(), sae: new Set() };
      for (let seed = 1; seed <= SEEDS; seed++) {
        const players = { lio: TIERS[tier](rules, "lio", 2 * seed), sae: TIERS[tier](rules, "sae", 2 * seed + 1) };
        const { placed } = playOpening(newSixRegionMapGame(seed), players);
        seen.lio.add(placed.lio);
        seen.sae.add(placed.sae);
      }
      expect(seen.lio.size).toBeGreaterThan(1);
      expect(seen.sae.size).toBeGreaterThan(1);
    },
    WHOLE_GAMES_MS,
  );

  it.each(["easy", "medium", "hard"] as const)(
    "%s's opening takes at least one of era 1's battlegrounds for each side, in every game",
    (tier: Tier) => {
      for (let seed = 1; seed <= SEEDS; seed++) {
        const players = { lio: TIERS[tier](rules, "lio", 2 * seed), sae: TIERS[tier](rules, "sae", 2 * seed + 1) };
        const { end } = playOpening(newSixRegionMapGame(seed), players);
        expect(battlegroundsHeld(end, "lio").length).toBeGreaterThan(0);
        expect(battlegroundsHeld(end, "sae").length).toBeGreaterThan(0);
      }
    },
    WHOLE_GAMES_MS,
  );

  it(
    "in the tutorial's game the tutorial's Easy AI (SAE) and Easy both contest a battleground from SAE's opening list",
    () => {
      const contested = new Set<CountryId>();
      for (let seed = 1; seed <= 20; seed++) {
        for (const make of [createTutorialPlayer, createEasyPlayer]) {
          const { end } = playOpening(tutorialGame(seed), { lio: firstLegal, sae: make(rules, "sae", seed) });
          const held = battlegroundsHeld(end, "sae");
          expect(held.length).toBeGreaterThan(0);
          held.forEach((id) => contested.add(id));
        }
      }
      // SAE's opening countries that are era 1 battlegrounds (six-region-map.json): Kazakhstan, Serbia, North Korea, Cuba.
      for (const id of contested) expect(["kazakhstan", "serbia", "north-korea", "cuba"]).toContain(id);
    },
    WHOLE_GAMES_MS,
  );
});
