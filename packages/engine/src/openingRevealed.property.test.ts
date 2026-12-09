// Property test (#812): in random games, every finished turn tells exactly one openingRevealed, naming the cards the
// two sides picked, in resolve order (more ops first, LIO's pick on a tie); every viewer sees it as it is; and the
// answer that picks first shows no one but the picker which card it picked, in events or in their view.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { eventsFor, legalAnswers, viewFor } from "./index.ts";
import type { CardId, GameEvent, GameState, Side } from "./index.ts";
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
type Picks = Partial<Record<Side, CardId>>;
const ops = (card: CardId): number => rs.cards.find((c) => c.id === card)?.ops ?? 0;

/** Every string anywhere in a value, so a card ID is found wherever it is carried. */
function strings(value: unknown, out: Set<string> = new Set()): Set<string> {
  if (typeof value === "string") out.add(value);
  else if (Array.isArray(value)) for (const item of value) strings(item, out);
  else if (value && typeof value === "object") for (const item of Object.values(value)) strings(item, out);
  return out;
}

/**
 * The reveal is public and seen the same by every viewer, names the card each side answered, from its hand before
 * and gone from it after, and puts them in resolve order: more ops first, LIO's pick on a tie.
 */
function checkReveal(event: Revealed, picked: Picks, before: GameState, after: GameState, events: GameEvent[]): void {
  expect(event.visibility).toBe("public");
  expect(event.picks.map((p) => p.by).sort()).toEqual(["lio", "sae"]);
  for (const p of event.picks) {
    expect(p.card).toBe(picked[p.by]);
    expect(before.private[p.by].hand).toContain(p.card);
    expect(after.private[p.by].hand).not.toContain(p.card);
  }
  const [first, second] = event.picks;
  const tie = ops(first.card) === ops(second.card);
  expect(tie ? first.by : ops(first.card) > ops(second.card)).toBe(tie ? "lio" : true);
  for (const viewer of viewers) {
    expect(eventsFor(events, viewer).filter((e) => e.kind === "openingRevealed")).toEqual([event]);
  }
}

/** A first pick, with no reveal yet, names its card to no one but the picker: not in their events, not in their view. */
function checkFirstPickHidden(side: Side, card: CardId, after: GameState, events: GameEvent[]): void {
  for (const viewer of viewers.filter((v) => v !== side)) {
    expect(strings(eventsFor(events, viewer)).has(card)).toBe(false);
    expect(strings(viewFor(after, viewer)).has(card)).toBe(false);
  }
}

describe("openingRevealed: one per turn, the cards answered in resolve order, public, and nothing told before it", () => {
  it("holds over random games", () => {
    fc.assert(
      fc.property(fc.array(fc.nat(), { minLength: 1, maxLength: 120 }), (moves) => {
        let s = startGame(2, 2, rs, setup);
        const perTurn = new Map<number, number>();
        let picked: Picks = {};
        for (const move of moves) {
          if (s.public.status.kind === "over") break;
          const d = s.public.pending[move % s.public.pending.length]!;
          const legal = legalAnswers(rs, s, d.side);
          const value = legal[move % legal.length]!;
          const result = applied(s, { decisionId: d.id, side: d.side, value }, rs);
          if (d.simultaneousGroup !== undefined && value.kind === "chooseCard") picked[d.side] = value.card;
          const told = result.events.filter((e): e is Revealed => e.kind === "openingRevealed");
          expect(told.length).toBeLessThanOrEqual(1);
          if (told[0]) {
            perTurn.set(s.public.turn, (perTurn.get(s.public.turn) ?? 0) + 1);
            checkReveal(told[0], picked, s, result.state, result.events);
            picked = {};
          } else if (value.kind === "chooseCard" && d.simultaneousGroup !== undefined) {
            checkFirstPickHidden(d.side, value.card, result.state, result.events);
          }
          s = result.state;
        }
        for (const [turn, count] of perTurn) expect([turn, count]).toEqual([turn, 1]);
        const finished = s.public.status.kind === "over" ? s.public.turn : s.public.turn - 1;
        for (let turn = 1; turn <= finished; turn++) expect([turn, perTurn.get(turn)]).toEqual([turn, 1]);
      }),
    );
  });
});
