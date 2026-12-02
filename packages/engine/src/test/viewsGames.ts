// Shared random-game generators and helpers of the views property tests (views.property.test.ts and
// views.publicParts.property.test.ts): random games with random hands, draw piles, maps and programs on the stack.
import fc from "fast-check";
import { apply, createGame, legalAnswers, seedHash, SIDES, viewFor } from "../index.ts";
import type { Answer, GameState, MapScoring, Ruleset, Setup, SetupMap, Side, Step } from "../index.ts";
import { startProgram } from "../stack.ts";
import { deepFreeze } from "./deepFreeze.ts";
import { choose, forEach, ifSaid, ifYes, marker, rulesetWith } from "./game.ts";
import { testMap } from "./map.ts";

/** An answer move answers the open decision at index `which` (mod the number open), with `yes` or the card at `pick`. */
type Move =
  | { kind: "answer"; yes: boolean; which: number; pick: number }
  | { kind: "resign"; side: Side }
  | { kind: "program"; steps: Step[] };
export type Game = { setup: Setup; seed: string; moves: Move[] };

/**
 * A small random block, nested up to `depth` levels. Every `if` follows the `choose` that binds its
 * variable (naming a side when both sides chose), and markers name only a variable in scope, so every
 * program is valid.
 */
function blockArb(depth: number): fc.Arbitrary<Step[]> {
  const parts: fc.Arbitrary<Step[]>[] = [fc.constant([marker("m")])];
  if (depth > 0) {
    const who = fc.constantFrom<Side | "both">(...SIDES, "both");
    const over = fc.array(fc.constantFrom("a", "b", "c"), { maxLength: 3 });
    parts.push(
      fc
        .tuple(who, fc.constantFrom(...SIDES), blockArb(depth - 1), blockArb(depth - 1))
        .map(([chooser, side, then, otherwise]) => [
          choose("c", chooser),
          chooser === "both" ? ifSaid(side, "c", then, otherwise) : ifYes("c", then, otherwise),
          marker("v", "c"),
        ]),
      fc.tuple(over, blockArb(depth - 1)).map(([items, body]) => [forEach(items, "x", [marker("i", "x"), ...body])]),
    );
  }
  return fc.array(fc.oneof(...parts), { maxLength: 3 }).map((blocks) => blocks.flat());
}
const programArb = blockArb(3);

const moveArb: fc.Arbitrary<Move> = fc.oneof(
  {
    arbitrary: fc
      .record({ yes: fc.boolean(), which: fc.nat(), pick: fc.nat() })
      .map((a): Move => ({ kind: "answer", ...a })),
    weight: 6,
  },
  { arbitrary: programArb.map((steps): Move => ({ kind: "program", steps })), weight: 3 },
  { arbitrary: fc.constantFrom(...SIDES).map((side): Move => ({ kind: "resign", side })), weight: 1 },
);

/** Most turns any random game has, and most plays per turn: each side needs up to 3 x (1 + 2) = 9 cards. */
const MAX_TURNS = 3;
const MAX_PLAYS = 2;
const MOST_NEEDED = MAX_TURNS * (1 + MAX_PLAYS);
/** The rulesetWith affiliation of the nth card: "l..." is LIO's, "s..." SAE's, "n..." neutral. */
const PREFIXES = ["l", "s", "n"];

/**
 * A Contingency deck as a setup gives it: 3-8 cards from 1 to 20, in any order, repeats allowed. The
 * numbers stay far below 2^16, so the leak check below never mistakes one for a generator word.
 */
const deckArb = fc.array(fc.integer({ min: 1, max: 20 }), { minLength: 3, maxLength: 8 });

/**
 * Era-end scoring for the test map's regions, in a random order, with a small track (end 1-5) so that games reach its
 * ends, a start strictly inside it, and amounts from 0 to 4.
 */
const scoringArb: fc.Arbitrary<MapScoring> = fc.integer({ min: 1, max: 5 }).chain((end) =>
  fc.record({
    track: fc.record({ end: fc.constant(end), start: fc.integer({ min: 1 - end, max: end - 1 }) }),
    regions: fc
      .shuffledSubarray(
        testMap().regions.map((r) => r.id),
        { minLength: testMap().regions.length },
      )
      .chain((ids) =>
        fc.tuple(
          ...ids.map((region) =>
            fc.record({ region: fc.constant(region), present: fc.nat(4), ahead: fc.nat(4), all: fc.nat(4) }),
          ),
        ),
      ),
  }),
);

/**
 * No map in about half the games; in the rest, the test map with random starting influence (0-9 each side) for
 * a random selection of its countries, and era-end scoring in about half of those.
 */
const mapArb: fc.Arbitrary<SetupMap | null> = fc.option(
  fc
    .tuple(
      fc
        .subarray(testMap().countries.map((c) => c.id))
        .chain((countries) =>
          fc.tuple(
            ...countries.map((country) => fc.record({ country: fc.constant(country), lio: fc.nat(9), sae: fc.nat(9) })),
          ),
        ),
      fc.option(scoringArb),
    )
    .map(([startingInfluence, scoring]) => ({
      ...testMap(),
      startingInfluence,
      ...(scoring === null ? {} : { scoring }),
    })),
  { freq: 2 },
);

/**
 * Card IDs are unique, quoted tokens ("l12z", "s40z", "n7z"), so a leak check cannot match part of
 * another value. Each side gets the non-neutral cards the game needs (rulesetWith reads the
 * affiliation from the prefix); the other cards, of any affiliation, are split between the two hands
 * and the draw pile.
 */
export const gameArb: fc.Arbitrary<Game> = fc
  .record({
    ids: fc.uniqueArray(fc.integer({ min: 0, max: 9999 }), {
      minLength: 2 * MOST_NEEDED,
      maxLength: 2 * MOST_NEEDED + 30,
    }),
    cutA: fc.nat(),
    cutB: fc.nat(),
    turns: fc.integer({ min: 1, max: MAX_TURNS }),
    playsPerTurn: fc.integer({ min: 1, max: MAX_PLAYS }),
    seed: fc.nat(),
    moves: fc.array(moveArb, { maxLength: 30 }),
    lioDeck: deckArb,
    saeDeck: deckArb,
    worldDeck: deckArb,
    map: mapArb,
  })
  .map(({ ids, cutA, cutB, turns, playsPerTurn, seed, moves, lioDeck, saeDeck, worldDeck, map }) => {
    const needed = turns * (1 + playsPerTurn);
    const lio = ids.slice(0, needed).map((n) => `l${n}z`);
    const sae = ids.slice(needed, 2 * needed).map((n) => `s${n}z`);
    const rest = ids.slice(2 * needed).map((n) => `${PREFIXES[n % 3]}${n}z`);
    const a = cutA % (rest.length + 1);
    const b = a + (cutB % (rest.length - a + 1));
    const setup: Setup = {
      seedHash: seedHash(`seed-${seed}-x`),
      hands: { lio: [...lio, ...rest.slice(0, a)], sae: [...sae, ...rest.slice(a, b)] },
      deck: rest.slice(b),
      turns,
      playsPerTurn,
      // The smallest hand size: the dealt hands never drop below it, so this test's games draw no cards.
      handSize: 1 + playsPerTurn,
      contingency: { lio: lioDeck, sae: saeDeck, world: worldDeck },
      ...(map === null ? {} : { firstEra: "era-1", map }),
    };
    return { setup, seed: `seed-${seed}-x`, moves };
  });

/** The answer a move gives to one of the open decisions: yes/no, or one of the legal cards. */
function answerFor(ruleset: Ruleset, s: GameState, move: Extract<Move, { kind: "answer" }>): Answer {
  const d = s.public.pending[move.which % s.public.pending.length]!;
  if (d.kind === "yesNo") return { decisionId: d.id, side: d.side, value: { kind: "yesNo", yes: move.yes } };
  const legal = legalAnswers(ruleset, s, d.side);
  return { decisionId: d.id, side: d.side, value: legal[move.pick % legal.length]! };
}

/** What `apply` is given for a move that is not a program: the resignation, or the answer. */
function answerOrResign(ruleset: Ruleset, s: GameState, move: Exclude<Move, { kind: "program" }>) {
  if (move.kind === "resign") return { system: "resign" as const, side: move.side };
  return answerFor(ruleset, s, move);
}

export const halfAnswered = (s: GameState): boolean => SIDES.some((side) => s.private[side].picks.length > 0);

/** Every state the game passes through. A program starts only when none is running and no pair is half answered. */
export function play(game: Game): GameState[] {
  const { hands, deck } = game.setup;
  const ruleset = rulesetWith([...hands.lio, ...hands.sae, ...deck]);
  const created = createGame(ruleset, game.setup, game.seed);
  if (!created.ok) throw new Error(`createGame failed: ${created.error.code}`);
  const states = [deepFreeze(created.value.state)];
  for (const move of game.moves) {
    const s = states.at(-1)!;
    if (s.public.status.kind === "over") break;
    if (move.kind === "program" && (s.public.stack.length > 0 || halfAnswered(s))) continue;
    const r =
      move.kind === "program"
        ? startProgram(ruleset, s, move.steps)
        : apply(ruleset, s, answerOrResign(ruleset, s, move));
    if (!r.ok) throw new Error(`move rejected: ${r.error.code}`);
    states.push(deepFreeze(r.value.state));
  }
  return states;
}

/** Hidden values found in a viewer's JSON: generator words, the seed, draw-pile cards and unseen hands. */
export function leaks(s: GameState, viewer: Side | "spectator", game: Game): string[] {
  const json = JSON.stringify(viewFor(s, viewer));
  const tokens = new Set(json.match(/-?\d+|"[^"]*"/g) ?? []);
  // Words below 2^16 cannot be told apart from small game counters, and occur about once in 65,000 words.
  const rngWords = s.secret.rng.filter((w) => w >= 65536).map(String);
  const unseenHands = SIDES.filter((side) => side !== viewer).flatMap((side) => s.private[side].hand);
  const cards = [...s.secret.deck, ...unseenHands].map((c) => `"${c}"`);
  const found = [...rngWords, ...cards].filter((t) => tokens.has(t));
  if (json.includes(game.seed)) found.push(game.seed);
  if (json.includes('"rng"')) found.push('"rng"');
  return found;
}
