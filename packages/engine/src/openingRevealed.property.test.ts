// Property test (#812): in random games, every finished turn tells exactly one openingRevealed, naming one card each
// side picked from its own hand; every viewer sees it as it is; and the answer that picks first tells no viewer but
// the picker which card it picked.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { eventsFor, legalAnswers } from "./index.ts";
import type { AnswerValue, GameEvent, GameState, Side } from "./index.ts";
import { applied, asks, setupPlus, sideCard, startGame, withCards } from "./test/game.ts";

const rs = withCards(
  sideCard("l2", 2, asks("lio", "l2")),
  sideCard("s2", 3, asks("sae", "s2")),
  sideCard("s9", 4, asks("sae", "s9")),
  sideCard("n1", 2, asks("lio", "n1")),
);
const setup = setupPlus({ lio: ["s9"], sae: ["l9"] }, 2, 2);
const viewers = ["lio", "sae", "spectator"] as const;
type Revealed = Extract<GameEvent, { kind: "openingRevealed" }>;

/** Every string anywhere in the events, so a card ID is found wherever an event carries it. */
function strings(value: unknown, out: Set<string> = new Set()): Set<string> {
  if (typeof value === "string") out.add(value);
  else if (Array.isArray(value)) for (const item of value) strings(item, out);
  else if (value && typeof value === "object") for (const item of Object.values(value)) strings(item, out);
  return out;
}

/** The reveal is public, names one card per side, each from its picker's hand before and gone from it after. */
function checkReveal(event: Revealed, before: GameState, after: GameState, events: readonly GameEvent[]): void {
  expect(event.visibility).toBe("public");
  expect(event.picks.map((p) => p.by).sort()).toEqual(["lio", "sae"]);
  for (const p of event.picks) {
    expect(before.private[p.by].hand).toContain(p.card);
    expect(after.private[p.by].hand).not.toContain(p.card);
  }
  for (const viewer of viewers) {
    expect(eventsFor(events, viewer).filter((e) => e.kind === "openingRevealed")).toEqual([event]);
  }
}

/** A first pick, with no reveal yet, names its card to no one but the picker. */
function checkFirstPickHidden(side: Side, value: AnswerValue, events: readonly GameEvent[]): void {
  if (value.kind !== "chooseCard") return;
  const card = value.card;
  for (const viewer of viewers.filter((v) => v !== side)) {
    expect(strings(eventsFor(events, viewer)).has(card)).toBe(false);
  }
}

describe("openingRevealed: one per turn, from the pickers' hands, public, and nothing told before it", () => {
  it("holds over random games", () => {
    fc.assert(
      fc.property(fc.array(fc.nat(), { minLength: 1, maxLength: 120 }), (picks) => {
        let s = startGame(2, 2, rs, setup);
        const perTurn = new Map<number, number>();
        for (const pick of picks) {
          if (s.public.status.kind === "over") break;
          const d = s.public.pending[pick % s.public.pending.length]!;
          const legal = legalAnswers(rs, s, d.side);
          const value = legal[pick % legal.length]!;
          const result = applied(s, { decisionId: d.id, side: d.side, value }, rs);
          const told = result.events.filter((e): e is Revealed => e.kind === "openingRevealed");
          expect(told.length).toBeLessThanOrEqual(1);
          if (told[0]) {
            perTurn.set(s.public.turn, (perTurn.get(s.public.turn) ?? 0) + 1);
            checkReveal(told[0], s, result.state, result.events);
          } else if (d.kind === "chooseCard") checkFirstPickHidden(d.side, value, result.events);
          s = result.state;
        }
        for (const [turn, count] of perTurn) expect([turn, count]).toEqual([turn, 1]);
        const finished = s.public.status.kind === "over" ? s.public.turn : s.public.turn - 1;
        for (let turn = 1; turn <= finished; turn++) expect([turn, perTurn.get(turn)]).toEqual([turn, 1]);
      }),
    );
  });
});
