// #812: the openingRevealed event tells everyone which two opening cards were revealed, in resolve order, and who
// picked each, so a screen need not compare piles between frames (Decision 6).
import { describe, expect, it } from "vitest";
import { apply, eventsFor } from "./index.ts";
import type { Answer, AnswerValue, GameEvent, GameState } from "./index.ts";
import { applied, marker, openWith, sideCard as card, setupPlus, startGame, withCards } from "./test/game.ts";
import { raceGame, raceRules } from "./test/techRace.ts";
import { playAnswer } from "./test/game.ts";

const revealed = (events: readonly GameEvent[]) => events.filter((e) => e.kind === "openingRevealed");

describe("openingRevealed: the opening cards in resolve order, with their pickers", () => {
  it.each([
    [
      "LIO's card first (more ops)",
      3,
      2,
      [
        ["l1", "lio"],
        ["s1", "sae"],
      ],
    ],
    [
      "SAE's card first (more ops)",
      2,
      3,
      [
        ["s1", "sae"],
        ["l1", "lio"],
      ],
    ],
    [
      "a tie on turn 1: the card LIO picked first",
      2,
      2,
      [
        ["l1", "lio"],
        ["s1", "sae"],
      ],
    ],
  ] as const)("%s", (_case, lioOps, saeOps, order) => {
    const rs = withCards(card("l1", lioOps, [marker("l1")]), card("s1", saeOps, [marker("s1")]));
    const { events } = openWith(startGame(2, 1, rs), "l1", "s1", rs);
    expect(revealed(events)).toEqual([
      { kind: "openingRevealed", visibility: "public", picks: order.map(([c, by]) => ({ card: c, by })) },
    ]);
  });

  it("turn 1's tie where LIO opened with an SAE card: LIO's pick first, by LIO", () => {
    const rs = withCards(card("s9", 2, [marker("s9")]), card("s1", 2, [marker("s1")]));
    const s = startGame(2, 1, rs, setupPlus({ lio: ["s9"] }));
    const { events } = openWith(s, "s9", "s1", rs);
    expect(revealed(events)).toMatchObject([
      {
        picks: [
          { card: "s9", by: "lio" },
          { card: "s1", by: "sae" },
        ],
      },
    ]);
  });

  it("comes before the first card's own events, and every viewer sees it as it is", () => {
    const rs = withCards(card("l1", 3, [marker("l1")]), card("s1", 2, [marker("s1")]));
    const { events } = openWith(startGame(2, 1, rs), "l1", "s1", rs);
    expect(events[0]?.kind).toBe("openingRevealed");
    for (const viewer of ["lio", "sae", "spectator"] as const) {
      expect(eventsFor(events, viewer).filter((e) => e.kind === "openingRevealed")).toEqual(revealed(events));
    }
  });
});

describe("openingRevealed under Quantum Computing's one-by-one picks", () => {
  const answer = (state: GameState, value: AnswerValue): Answer => {
    const d = state.public.pending[0]!;
    return { decisionId: d.id, side: d.side, value };
  };

  it("comes once, with the second pick, naming both cards and their pickers", () => {
    const start = raceGame({ marker: -4 });
    const lio = applied(start, playAnswer(start, "lio", "l3", "event"), raceRules).state;
    let state = applied(lio, playAnswer(lio, "sae", "s2", "event"), raceRules).state;
    if (state.public.pending[0]?.kind === "extraPlay")
      state = applied(state, answer(state, { kind: "pass" }), raceRules).state;
    const saeCard = state.private.sae.hand[0]!;
    const half = apply(raceRules, state, answer(state, { kind: "chooseCard", card: saeCard }));
    if (!half.ok) throw new Error("pick rejected");
    expect(revealed(half.value.events)).toEqual([]);
    const lioCard = half.value.state.private.lio.hand.find((c) => c !== "s9")!;
    const done = apply(raceRules, half.value.state, answer(half.value.state, { kind: "chooseCard", card: lioCard }));
    if (!done.ok) throw new Error("pick rejected");
    const [event] = revealed(done.value.events);
    if (event?.kind !== "openingRevealed") throw new Error("no event");
    expect(revealed(done.value.events)).toHaveLength(1);
    expect(event.picks.map((p) => p.card).sort()).toEqual([lioCard, saeCard].sort());
    expect(event.picks.find((p) => p.card === saeCard)?.by).toBe("sae");
    expect(event.picks.find((p) => p.card === lioCard)?.by).toBe("lio");
  });
});
