// Tests for the fuzz harness itself: each check catches what it should, so a green fuzz run means something.
// Invariants 4 to 6, the seed fingerprint, verifyGame and the failure reports are in harnessChecks.test.ts; the shared
// setup is harnessKit.ts.
import { apply, createGame, pendingFor, SIDES } from "@terminal-dusk/engine";
import type { Setup, Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { checkLive } from "./checks.ts";
import { FIXED_GAMES } from "./fixedGames.ts";
import { started } from "./harnessKit.ts";
import { byCodeUnit } from "./order.ts";
import { gameCount, mapGameCount, playFuzzGame, randomGame, ruleset } from "./play.ts";
import type { GameRecord } from "./play.ts";
import { seededRng } from "./random.ts";

// Whole games and deep searches take seconds here, and far longer on a loaded PC: past Vitest's 5-second default.
const WHOLE_GAMES_MS = 60_000;

/** The cards of all the setup's later eras. */
const eraCards = (setup: Setup) => (setup.eras ?? []).flatMap((entry) => entry.cards);

/** For each answer given while both sides had a decision open, the side that answered. */
function firstAnswerers(record: GameRecord): Side[] {
  const r = createGame(ruleset, record.setup, record.seed);
  if (!r.ok) throw new Error(`createGame failed: ${r.error.code}`);
  let state = r.value.state;
  const sides: Side[] = [];
  for (const answer of record.answers) {
    if (SIDES.every((side) => pendingFor(state, side) !== null) && "decisionId" in answer) sides.push(answer.side);
    const next = apply(ruleset, state, answer);
    if (!next.ok) throw new Error(`apply failed: ${next.error.code}`);
    state = next.value.state;
  }
  return sides;
}

describe("how many games the suite plays", () => {
  it("plays FUZZ_GAMES games, and 100 when the variable is unset", () => {
    expect(gameCount(undefined)).toBe(100);
    expect(gameCount("")).toBe(100);
    expect(gameCount("1000")).toBe(1000);
    expect(() => gameCount("lots")).toThrow(/FUZZ_GAMES/);
    expect(() => gameCount("0")).toThrow(/FUZZ_GAMES/);
  });

  it("plays a fifth as many of the slower map games, never fewer than min(FUZZ_GAMES, 200)", () => {
    expect(mapGameCount(undefined)).toBe(100);
    expect(mapGameCount("50")).toBe(50);
    expect(mapGameCount("1000")).toBe(200);
    expect(mapGameCount("10000")).toBe(2000);
    expect(() => mapGameCount("lots")).toThrow(/FUZZ_GAMES/);
  });
});

describe("the suite's own seeded generator", () => {
  it("gives the same numbers for the same seed, and different ones for another seed", () => {
    const draw = (seed: number) => {
      const rng = seededRng(seed);
      return Array.from({ length: 20 }, () => rng.int(1000));
    };
    expect(draw(7)).toEqual(draw(7));
    expect(draw(7)).not.toEqual(draw(8));
  });

  it("picks every whole number below n, and nothing else", () => {
    const rng = seededRng(1);
    const seen = new Set(Array.from({ length: 300 }, () => rng.int(3)));
    expect([...seen].sort((a, b) => a - b)).toEqual([0, 1, 2]);
  });
});

describe("random games", () => {
  it("each game has its own seed, random starting hands and a random draw pile, with no card twice", () => {
    const games = Array.from({ length: 50 }, (_, i) => randomGame(seededRng(i + 1), i + 1));
    expect(new Set(games.map((g) => g.seed)).size).toBe(50);
    expect(new Set(games.map((g) => JSON.stringify(g.setup))).size).toBe(50);
    expect(games.filter((g) => g.setup.hands.lio.length > 0 && g.setup.hands.sae.length > 0).length).toBeGreaterThan(
      30,
    );
    expect(games.filter((g) => g.setup.deck.length > 0).length).toBeGreaterThan(40);
    for (const { setup } of games) {
      const cards = [...setup.hands.lio, ...setup.hands.sae, ...setup.deck, ...eraCards(setup)];
      expect(new Set(cards).size).toBe(cards.length);
      expect(setup.turns).toBeGreaterThanOrEqual(1);
      expect(setup.playsPerTurn).toBeGreaterThanOrEqual(1);
    }
  });

  it("the fuzz ruleset holds every card the random setups and the fixed games use", () => {
    const known = new Set(ruleset.cards.map((card) => card.id));
    const setups = [
      ...Array.from({ length: 1000 }, (_, i) => randomGame(seededRng(i + 1), i + 1).setup),
      ...FIXED_GAMES.map((game) => game.record.setup),
    ];
    const unknown = setups.flatMap((setup) =>
      [...setup.hands.lio, ...setup.hands.sae, ...setup.deck, ...eraCards(setup)].filter((card) => !known.has(card)),
    );
    expect(unknown).toEqual([]);
  });

  it(
    "when both sides are waiting, the side that answers first is picked at random, so both orders get played",
    () => {
      const sides = Array.from({ length: 20 }, (_, i) => firstAnswerers(playFuzzGame(i + 1).record)).flat();
      expect(sides).toContain("lio");
      expect(sides).toContain("sae");
    },
    WHOLE_GAMES_MS,
  );

  it(
    "the random games pause opening events for a yes/no choice, and play one and two plays a turn",
    () => {
      let pausedEvents = 0;
      for (let game = 1; game <= 20; game++) {
        const { record } = playFuzzGame(game);
        let state = started(record.setup, record.seed);
        for (const answer of record.answers) {
          const next = apply(ruleset, state, answer);
          if (!next.ok) throw new Error(`apply failed: ${next.error.code}`);
          state = next.value.state;
          if (state.public.inPlay.length > 0 && state.public.pending.some((d) => d.kind === "yesNo")) pausedEvents++;
        }
      }
      expect(pausedEvents).toBeGreaterThan(5);
      const plays = Array.from({ length: 50 }, (_, i) => randomGame(seededRng(i + 1), i + 1).setup.playsPerTurn);
      expect(new Set(plays)).toEqual(new Set([1, 2]));
    },
    WHOLE_GAMES_MS,
  );

  it(
    "the random games play cards for their events and their points, and play rival cards with the event before and after",
    () => {
      const uses = new Set<string>();
      for (let game = 1; game <= 20; game++) {
        for (const answer of playFuzzGame(game).record.answers) {
          if (!("value" in answer)) continue;
          if (answer.value.kind === "playCardAs") uses.add(`play for ${answer.value.as}`);
          if (answer.value.kind === "rivalEventOrder") uses.add(`rival event ${answer.value.event}`);
        }
      }
      expect([...uses].sort(byCodeUnit)).toEqual([
        "play for event",
        "play for points",
        "rival event after",
        "rival event before",
      ]);
    },
    WHOLE_GAMES_MS,
  );

  it("every state from createGame and apply is deep-frozen, and so is the ruleset", () => {
    const { final } = playFuzzGame(1);
    expect(Object.isFrozen(ruleset)).toBe(true);
    expect(Object.isFrozen(final)).toBe(true);
    expect(Object.isFrozen(final.public.status)).toBe(true);
    expect(Object.isFrozen(final.private.lio.hand)).toBe(true);
    expect(Object.isFrozen(final.secret.rng)).toBe(true);
  });
});

describe("invariant 1: someone can always answer", () => {
  it("fails an active game where no side has a pending decision", () => {
    const s = started();
    expect(() => checkLive(ruleset, s)).not.toThrow();
    expect(() => checkLive(ruleset, { ...s, public: { ...s.public, pending: [] } })).toThrow(/no side has a decision/);
  });

  it("passes a finished game with no pending decision", () => {
    const s = started();
    const over = {
      ...s,
      public: { ...s.public, pending: [], status: { kind: "over" as const, winner: null, reason: "test" } },
    };
    expect(() => checkLive(ruleset, over)).not.toThrow();
  });
});
