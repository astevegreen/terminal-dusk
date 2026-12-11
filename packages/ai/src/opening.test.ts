// The AI and the opening before turn 1 (#1073; docs/design/core-loop.md, "Before turn 1: the opening"): every tier
// answers the bid and the placements on the six-region map, and its bid varies, so two AIs never tie for ever.
import { apply, legalAnswers, pendingFor, viewFor } from "@terminal-dusk/engine";
import type { AnswerValue, Side } from "@terminal-dusk/engine";
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { describe, expect, it } from "vitest";
import { createEasyPlayer, createHardPlayer, createMediumPlayer } from "./player.ts";
import { withRivalPick, guessHidden } from "./guess.ts";
import { seededRandom } from "./random.ts";
import { newSixRegionMapGame } from "./test/mapGames.ts";
import { WHOLE_GAMES_MS } from "./test/shared.ts";
import type { TestState } from "./test/testGames.ts";

const rules = FIRST_DECK_RULESET;
const TIERS = { easy: createEasyPlayer, medium: createMediumPlayer, hard: createHardPlayer } as const;
type Tier = keyof typeof TIERS;

/** Plays the opening with `tier` on both sides (seeds `seed` and `seed + 1`); returns each answer given and the end. */
function playOpening(tier: Tier, seed: number): { answers: { side: Side; value: AnswerValue }[]; state: TestState } {
  const players = { lio: TIERS[tier](rules, "lio", seed), sae: TIERS[tier](rules, "sae", seed + 1) };
  let state = newSixRegionMapGame(seed);
  const answers: { side: Side; value: AnswerValue }[] = [];
  while (state.public.opening !== undefined) {
    if (answers.length > 400) throw new Error("the opening did not end");
    const side: Side = state.public.pending[0]!.side;
    const value = players[side](viewFor(state, side));
    expect(value).not.toBeNull();
    expect(legalAnswers(rules, state, side)).toContainEqual(value);
    answers.push({ side, value: value! });
    const r = apply(rules, state, { decisionId: pendingFor(state, side)!.id, side, value: value! });
    if (!r.ok) throw new Error(r.error.code);
    state = r.value.state;
  }
  return { answers, state };
}

const bidsOf = (answers: readonly { side: Side; value: AnswerValue }[], side: Side): number[] =>
  answers.flatMap((a) => (a.side === side && a.value.kind === "bidContingency" ? [a.value.value] : []));

describe("every AI tier plays the opening", () => {
  it.each(["easy", "medium", "hard"] as const)(
    "%s bids, places all its influence in its own list, and turn 1 starts",
    (tier) => {
      const { answers, state } = playOpening(tier, 11);
      expect(bidsOf(answers, "lio").length).toBeGreaterThan(0);
      const placed = answers.filter((a) => a.value.kind === "placeInfluence");
      expect(placed).toHaveLength(14);
      expect(state.public.pending.map((d) => d.kind)).toEqual(["chooseCard", "chooseCard"]);
    },
    WHOLE_GAMES_MS,
  );

  it.each(["easy", "medium", "hard"] as const)(
    "%s's bid varies: across seeds it bids more than one number",
    (tier) => {
      const first = new Set<number>();
      for (let seed = 1; seed <= 12; seed++) {
        const player = TIERS[tier](rules, "lio", seed);
        const state = newSixRegionMapGame(seed);
        const value = player(viewFor(state, "lio"));
        if (value?.kind === "bidContingency") first.add(value.value);
      }
      expect(first.size).toBeGreaterThan(1);
    },
    WHOLE_GAMES_MS,
  );
});

describe("a rival's secret bid can be guessed", () => {
  it("withRivalPick fills in a bid from the rival's own deck once the rival has bid, so a rebuilt state goes on", () => {
    const start = newSixRegionMapGame(3);
    const half = apply(rules, start, {
      decisionId: pendingFor(start, "sae")!.id,
      side: "sae",
      value: { kind: "bidContingency", value: 4 },
    });
    if (!half.ok) throw new Error(half.error.code);
    const view = viewFor(half.value.state, "lio");
    const random = seededRandom(5);
    const hidden = withRivalPick(guessHidden(rules, view, "lio", random), view, "lio", random);
    expect(hidden.opponent.picks).toHaveLength(1);
    const pick = hidden.opponent.picks[0]!;
    expect(pick.value.kind).toBe("bidContingency");
    expect(view.public.contingency.sae.left).toContain(pick.value.kind === "bidContingency" ? pick.value.value : 0);
    expect(pick.decisionId).toBe(pendingFor(start, "sae")!.id);
  });
});
