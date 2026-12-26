// e3-sae-005 The Leaks through the host: LIO's hand reaches SAE's frame only, and only when LIO says no.
import { SIX_REGION_MAP_SCENARIO } from "@terminal-dusk/content";
import { scenarioSetup } from "@terminal-dusk/content/first-deck";
import { legalAnswers, pendingFor, SIDES } from "@terminal-dusk/engine";
import type { AnswerValue, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { firstDeckRuleset } from "./firstDeck.ts";
import { hostCreate } from "./hostCreate.ts";
import { hostSubmit } from "./hostSubmit.ts";
import { leaksFor } from "./test/secretLeaks.ts";
import type { HostResult } from "./types.ts";

const LEAKS = "e3-sae-005";
const NOW = 1_700_000_000_000;
const VIEWERS = ["lio", "sae", "spectator"] as const;
const cardsOf = (affiliation: string, from: number, count: number): string[] =>
  firstDeckRuleset.cards
    .filter((card) => card.affiliation === affiliation && card.id !== LEAKS)
    .slice(from, from + count)
    .map((card) => card.id);

function started(): HostResult {
  const { map, contingency } = scenarioSetup(SIX_REGION_MAP_SCENARIO);
  const board = { ...map! };
  delete board.opening;
  const made = hostCreate(
    firstDeckRuleset,
    {
      matchId: "leaks",
      players: { lio: "alice", sae: "bob" },
      setup: {
        hands: { lio: cardsOf("lio", 0, 4), sae: [LEAKS, ...cardsOf("sae", 0, 3)] },
        deck: cardsOf("neutral", 0, 2),
        turns: 1,
        playsPerTurn: 2,
        handSize: 3,
        firstEra: "era-1",
        map: board,
        contingency: contingency!,
      },
    },
    "leaks-seed",
    NOW,
  );
  if (!made.ok) throw new Error(`hostCreate failed: ${made.error.code} ${made.error.message}`);
  return made.value;
}

/** Plays until LIO has answered The Leaks' question with `yes`: every step, the last being that answer. */
function untilAnswered(yes: boolean): HostResult[] {
  const steps = [started()];
  for (let guard = 0; guard < 40; guard++) {
    const host = steps[steps.length - 1]!;
    const { state } = host.secret;
    const side = SIDES.find((s) => pendingFor(state, s) !== null)!;
    const decision = pendingFor(state, side)!;
    const hand = state.private[side].hand;
    let value: AnswerValue = legalAnswers(firstDeckRuleset, state, side)[0]!;
    // The Leaks is kept for SAE's own turn: it leads with another card and plays this one for its event.
    if (decision.kind === "chooseCard") value = { kind: "chooseCard", card: hand.find((card) => card !== LEAKS)! };
    if (decision.kind === "playCardAs") {
      value =
        side === "sae" && hand.includes(LEAKS)
          ? { kind: "playCardAs", card: LEAKS, as: "event" }
          : { kind: "playCardAs", card: hand.find((card) => card !== LEAKS)!, as: "points" };
    }
    if (decision.kind === "yesNo") value = { kind: "yesNo", yes };
    const next = hostSubmit(
      firstDeckRuleset,
      host.record,
      host.secret,
      { player: host.record.players[side], expectedSeq: host.record.seq, decisionId: decision.id, value },
      NOW + steps.length,
    );
    if (!next.ok) throw new Error(`hostSubmit failed: ${next.error.code}`);
    steps.push(next.value);
    if (decision.kind === "yesNo") return steps;
  }
  throw new Error("The Leaks' question never came up");
}

/** The cards of LIO's hand that `viewer`'s frame names. */
const namedIn = (step: HostResult, viewer: Side | "spectator"): string[] => {
  const text = JSON.stringify(step.frames[viewer]);
  return step.secret.state.private.lio.hand.filter((card) => text.includes(JSON.stringify(card)));
};

describe("e3-sae-005 The Leaks through the host", () => {
  it("on no, SAE's frame names LIO's whole hand and the spectator's names none of it", () => {
    const steps = untilAnswered(false);
    const answered = steps[steps.length - 1]!;
    const hand = answered.secret.state.private.lio.hand;
    expect(hand.length).toBeGreaterThan(0);
    expect(namedIn(answered, "sae")).toEqual(hand);
    expect(answered.frames.sae.events.some((e) => e.kind === "handRevealed")).toBe(true);
    expect(namedIn(answered, "spectator")).toEqual([]);
    expect(namedIn(steps[steps.length - 2]!, "sae")).toEqual([]);
  });

  it("on yes, neither SAE's frame nor the spectator's names any of it", () => {
    const answered = untilAnswered(true).at(-1)!;
    expect(answered.secret.state.private.lio.hand.length).toBeGreaterThan(0);
    for (const viewer of ["sae", "spectator"] as const) expect(namedIn(answered, viewer)).toEqual([]);
  });

  it.each([true, false])("at every step, no frame or record holds a card its reader may not see (yes: %s)", (yes) => {
    for (const step of untilAnswered(yes)) {
      for (const viewer of VIEWERS) {
        expect(leaksFor(JSON.stringify(step.frames[viewer]), step.secret, viewer), viewer).toEqual([]);
      }
      expect(leaksFor(JSON.stringify(step.record), step.secret, "spectator")).toEqual([]);
    }
  });
});
