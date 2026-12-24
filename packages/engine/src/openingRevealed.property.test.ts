// Property test (#812): in random games, every finished turn tells exactly one openingRevealed, naming the cards the
// two sides picked, in resolve order (more ops first, leadTieFirst's side on a tie); every viewer sees it as it is; and the
// answer that picks first shows no one but the picker which card it picked, in events or in their view. Under Quantum
// Computing the picks come one by one (turn.ts pickOpening): the first card goes face up for every viewer a step
// before the reveal, which then tells the same event, once, with the cards and pickers that were answered.
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { eventsFor, leadTieFirst, legalAnswers, viewFor } from "./index.ts";
import type { CardId, GameEvent, GameState, Ruleset, Side } from "./index.ts";
import { applied, asks, setupPlus, sideCard, startGame, withCards } from "./test/game.ts";
import { raceSetup, withRace } from "./test/techRace.ts";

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
const opsIn = (ruleset: Ruleset, card: CardId): number => ruleset.cards.find((c) => c.id === card)?.ops ?? 0;
const ops = (card: CardId): number => opsIn(rs, card);

/** Every string anywhere in a value, so a card ID is found wherever it is carried. */
function strings(value: unknown, out: Set<string> = new Set()): Set<string> {
  if (typeof value === "string") out.add(value);
  else if (Array.isArray(value)) for (const item of value) strings(item, out);
  else if (value && typeof value === "object") for (const item of Object.values(value)) strings(item, out);
  return out;
}

/** The picks a reveal must tell for the cards answered: more ops first, on a tie the pick of the side `tie` (leadTieFirst). */
function expectedPicks(picked: Picks, opsOf: (card: CardId) => number, tie: Side): Revealed["picks"] {
  const lio = { card: picked.lio!, by: "lio" as const };
  const sae = { card: picked.sae!, by: "sae" as const };
  const lead = opsOf(sae.card) - opsOf(lio.card);
  return lead > 0 || (lead === 0 && tie === "sae") ? [sae, lio] : [lio, sae];
}

/**
 * What every viewer is told and sees once a reveal came: the event is public and the same for each, and tells exactly
 * the cards answered with their pickers in resolve order; the view has what is still in play in that order, with the
 * same pickers.
 */
function checkTold(
  event: Revealed,
  picked: Picks,
  opsOf: (card: CardId) => number,
  tie: Side,
  after: GameState,
  events: GameEvent[],
): void {
  expect(event.visibility).toBe("public");
  expect(event.picks).toEqual(expectedPicks(picked, opsOf, tie));
  for (const viewer of viewers) {
    expect(eventsFor(events, viewer).filter((e) => e.kind === "openingRevealed")).toEqual([event]);
    const seen = viewFor(after, viewer).public;
    // A card that asks nothing has finished by now, so what is in play is the tail of the picks, in that order.
    const left = seen.inPlay.length;
    expect(seen.inPlay).toEqual(event.picks.slice(2 - left).map((p) => p.card));
    expect(seen.inPlayBy).toEqual(event.picks.slice(2 - left).map((p) => p.by));
  }
}

/** A reveal of two simultaneous picks: told as above, from hands that held the cards before and lack them after. */
function checkReveal(event: Revealed, picked: Picks, before: GameState, after: GameState, events: GameEvent[]): void {
  checkTold(event, picked, ops, leadTieFirst(before.public), after, events);
  for (const p of event.picks) {
    expect(before.private[p.by].hand).toContain(p.card);
    expect(after.private[p.by].hand).not.toContain(p.card);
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

// Under Quantum Computing (docs/design/tech-race.md): the tech race game over three turns, every card asking a
// question so it stays in play after the reveal. The holder is LIO or SAE by the marker.
const raceHands = raceSetup(3, 1).hands;
const quantumRules = withCards(
  ...[...raceHands.lio.map((id) => [id, "lio"] as const), ...raceHands.sae.map((id) => [id, "sae"] as const)].map(
    ([id, side], i) => sideCard(id, 1 + (i % 3), asks(side, id)),
  ),
  ...["z1", "z2", "z3"].map((id) => sideCard(id, 1, asks("lio", id))),
);

/** Plays each first legal answer until the first of Quantum Computing's one-by-one picks is open. */
function toQuantumPick(marker: number): GameState {
  let s = withRace(startGame(3, 1, quantumRules, raceSetup(3, 1)), { marker });
  for (let step = 0; step < 300; step++) {
    const d = s.public.pending[0]!;
    if (d.kind === "chooseCard" && d.simultaneousGroup === undefined) return s;
    const value = legalAnswers(quantumRules, s, d.side)[0]!;
    s = applied(s, { decisionId: d.id, side: d.side, value }, quantumRules).state;
  }
  throw new Error("Quantum Computing's picks never came");
}

describe("openingRevealed under Quantum Computing's one-by-one picks", () => {
  it("shows the first card face up to everyone, then tells both once, as answered", () => {
    fc.assert(
      fc.property(fc.constantFrom(-4, 4), fc.array(fc.nat(), { minLength: 1, maxLength: 60 }), (marker, moves) => {
        let s = toQuantumPick(marker);
        const opsOf = (card: CardId): number => opsIn(quantumRules, card);
        let firstPick: { side: Side; card: CardId } | null = null;
        let reveals = 0;
        for (const move of moves) {
          if (s.public.status.kind === "over") break;
          const d = s.public.pending[move % s.public.pending.length]!;
          const legal = legalAnswers(quantumRules, s, d.side);
          const value = legal[move % legal.length]!;
          const result = applied(s, { decisionId: d.id, side: d.side, value }, quantumRules);
          const told = result.events.filter((e): e is Revealed => e.kind === "openingRevealed");
          const quantumPick = value.kind === "chooseCard" && d.simultaneousGroup === undefined;
          if (!quantumPick) {
            expect(told).toEqual([]);
          } else if (firstPick === null) {
            // The first pick: no reveal; the card left its hand and lies face up in play, for every viewer.
            expect(told).toEqual([]);
            expect(s.private[d.side].hand).toContain(value.card);
            expect(result.state.private[d.side].hand).not.toContain(value.card);
            for (const viewer of viewers) {
              const seen = viewFor(result.state, viewer).public;
              expect(seen.inPlay).toEqual([value.card]);
              expect(seen.inPlayBy).toEqual([d.side]);
              expect(eventsFor(result.events, viewer).filter((e) => e.kind === "openingRevealed")).toEqual([]);
            }
            firstPick = { side: d.side, card: value.card };
          } else {
            // The second pick: one reveal, of the two cards as answered, whose first card was already out of its hand.
            expect(told).toHaveLength(1);
            const picked: Picks = { [firstPick.side]: firstPick.card, [d.side]: value.card };
            expect(d.side).not.toBe(firstPick.side);
            checkTold(told[0]!, picked, opsOf, leadTieFirst(s.public), result.state, result.events);
            // Every card here asks, so both are still in play, in the order told.
            expect(result.state.public.inPlay).toEqual(told[0]!.picks.map((p) => p.card));
            expect(s.private[firstPick.side].hand).not.toContain(firstPick.card);
            expect(s.private[d.side].hand).toContain(value.card);
            for (const p of told[0]!.picks) expect(result.state.private[p.by].hand).not.toContain(p.card);
            firstPick = null;
            reveals++;
          }
          s = result.state;
        }
        // The walk began on the first pick of a turn, so a pick it made has either been told or is the one waiting.
        expect(reveals + (firstPick === null ? 0 : 1)).toBeGreaterThanOrEqual(1);
      }),
    );
  });
});
