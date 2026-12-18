// noSafeCard (forcedChoice.ts): a card choice where every legal answer is the side's own Escalation crisis, as Medium's
// safety check sees it. The balance tool's tier checks count only the crises Medium could have avoided by it.
import { viewFor } from "@terminal-dusk/engine";
import type { Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { noSafeCard } from "./forcedChoice.ts";
import { escalationEffect } from "./unseen.ts";
import { escalationRuleset, newMapGame } from "./test/mapGames.ts";
import type { TestState } from "./test/testGames.ts";

const rules = escalationRuleset;

/** LIO's opening pick in a test-map game, at Escalation `escalation`, with LIO holding `hand` if given. */
function opening(escalation: number, hand?: string[]): TestState {
  const start = newMapGame(2);
  const lio = hand === undefined ? start.private.lio : { ...start.private.lio, hand };
  return { ...start, public: { ...start.public, escalation }, private: { ...start.private, lio } };
}

/** SAE's cards whose event raises Escalation: each runs its event when LIO picks or plays it. */
const saeRaisers = rules.cards.filter((c) => c.affiliation === "sae" && escalationEffect(c).up > 0).map((c) => c.id);

describe("noSafeCard", () => {
  it("is true when every card LIO may pick is the rival's and raises Escalation from 5 to 6", () => {
    expect(saeRaisers.length).toBeGreaterThanOrEqual(2);
    const state = opening(5, saeRaisers.slice(0, 2));
    expect(noSafeCard(rules, viewFor(state, "lio"), "lio")).toBe(true);
  });

  it("is false at Escalation 0, where no pick can reach 6, and for a side with nothing pending", () => {
    const state = opening(0, saeRaisers.slice(0, 2));
    expect(noSafeCard(rules, viewFor(state, "lio"), "lio")).toBe(false);
    const idle: Side[] = (["lio", "sae"] as Side[]).filter((s) => !state.public.pending.some((d) => d.side === s));
    for (const side of idle) expect(noSafeCard(rules, viewFor(state, side), side)).toBe(false);
  });

  it("is false when the hand holds cards that are safe to pick and play", () => {
    const safe = rules.cards.filter((c) => c.affiliation !== "sae" && escalationEffect(c).up === 0).map((c) => c.id);
    expect(safe.length).toBeGreaterThanOrEqual(3);
    const state = opening(5, [saeRaisers[0]!, ...safe.slice(0, 3)]);
    expect(noSafeCard(rules, viewFor(state, "lio"), "lio")).toBe(false);
  });
});
