// The engine's part of the ruleset id (packages/engine/src/engineVersion.ts) is the fingerprint of the games played
// here, so a rules change cannot keep the old id: a saved or online game of the old rules is then never played on
// under the new ones (docs/workflow.md, "Releasing a rules change").
//
// The games use a frozen copy of the shipped cards and setups (engineVersionGames.json; its third setup brings the later
// eras in early, so short games meet every card), never the live ones: a card change is the content hash's job. The fingerprint reads a named list of facts about each move, never the whole
// state or the events, so a new step no card uses, or a new optional field, leaves it alone. (A new field that existing
// play fills in is different for a match in progress: give it a new version by naming it in the facts.) It is a plain value, not
// a snapshot, so `pnpm golden:update` cannot change it: put the value the failure prints into engineVersion.ts, and
// only for an intended rules change.
import { FIRST_DECK_RULESET } from "@terminal-dusk/content/first-deck";
import { era1FreeConfig, firstDeckConfig, scenario2025To2027Config } from "@terminal-dusk/host/first-deck";
import { ENGINE_VERSION, SIDES, apply, createGame, legalAnswers, seedHash } from "@terminal-dusk/engine";
import type { Answer, AnswerValue, GameEvent, GameState, Ruleset, Setup } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { seededRng } from "../fuzz/random.ts";
import type { Rng } from "../fuzz/random.ts";
import frozen from "./engineVersionGames.json" with { type: "json" };

const RULESET = { id: "engine-version", cards: frozen.cards, eraEvents: frozen.eraEvents } as unknown as Ruleset;
const SETUPS = [frozen.setups.base, frozen.setups.free, frozen.setups.future] as unknown as Omit<Setup, "seedHash">[];
/** The shipped map, and the same with an easy tech race, so some games reach the race's last powers. */
const { map } = frozen;
const easyRace = { ...map.techRace, success: 1, steps: map.techRace.steps.map((step) => ({ ...step, cost: 1 })) };
const MAPS = [map, { ...map, techRace: easyRace }] as unknown as NonNullable<Setup["map"]>[];
const GAMES = 90;
/** Every this many recorded facts, the game also tries each way the host itself can end it. */
const ENDINGS_EVERY = 45;
const TIME_LIMIT = 120_000;

/** Every legal answer as text, sorted, so a new order of the same answers is not a rules change. */
const legalTexts = (state: GameState, side: "lio" | "sae"): string[] =>
  legalAnswers(RULESET, state, side)
    .map((answer) => JSON.stringify(answer))
    .toSorted();

/** What sort of answer this is: its kind, with the action or the use of a card it picks. */
function sortOf(text: string): string {
  const { kind, action, as } = JSON.parse(text) as { kind: string; action?: string; as?: string };
  return [kind, action ?? "", as ?? ""].join("/");
}

/** One of `legal`: first its sort, then one of that sort, so rare choices are not drowned by the many placements. */
function pick(rng: Rng, legal: readonly string[]): string {
  const sorts = [...new Set(legal.map(sortOf))];
  const sort = sorts[rng.int(sorts.length)];
  const some = legal.filter((text) => sortOf(text) === sort);
  return some[rng.int(some.length)]!;
}

/** The facts of one position that say how the rules went. Named one by one, so a new field never joins by itself. */
function factsOf({ public: p, private: hidden, secret }: GameState): unknown {
  const { turn, playsMade, inPlay, inPlayBy, discard, removed, markers, escalation, score, era } = p;
  const { status, techRace: race, credibility, credibilityTurn: count } = p;
  return [
    [turn, playsMade, inPlay, inPlayBy, discard, removed, markers, escalation, score, era],
    status.kind === "over" ? [status.winner, status.reason] : status.kind,
    p.influence?.map(({ country, lio, sae }) => [country, lio, sae]),
    [race?.marker, race?.reached, race?.bonus, race?.attempted, credibility?.lio, credibility?.sae],
    [count?.highest, count?.answered, count?.target, count?.excused, p.modifiers.length, p.triggers.length],
    [hidden.lio.hand, hidden.lio.knowledge, hidden.sae.hand, hidden.sae.knowledge, secret.deck],
  ];
}

/** Every answer the host itself can give: either side resigning, and each way a deadline can end a game. */
const SYSTEM_ANSWERS: readonly Answer[] = [
  ...SIDES.map((side): Answer => ({ system: "resign", side })),
  ...SIDES.map((side): Answer => ({ system: "timeout", side })),
  { system: "timeout", side: "both" },
  ...SIDES.map((side): Answer => ({ system: "timeout", side: "both", covered: side })),
  ...SIDES.map((side): Answer => ({ system: "timeout", side: "both", stuck: side })),
];

/** How each system answer would end the game from `state`, or the code it is refused with. The game goes on. */
const endingsAt = (state: GameState): unknown[] =>
  SYSTEM_ANSWERS.map((answer) => {
    const ended = apply(RULESET, state, answer);
    return ended.ok ? factsOf(ended.value.state) : ended.error.code;
  });

type Played = { facts: string; events: Set<string>; eraEvents: Set<string> };

/** Adds to `started` the era events that `events` tells of. */
function noteEraEvents(events: readonly GameEvent[], started: Set<string>): void {
  for (const e of events) if (e.kind === "eraEventStarted") started.add(e.event);
}

/** Plays game `n` to its end with answers picked by a fixed seeded picker, and returns its facts as text. */
function play(n: number): Played {
  const seed = `engine-version-${n}`;
  const board = MAPS[Math.floor(n / SETUPS.length) % MAPS.length]!;
  const setup = { ...SETUPS[n % SETUPS.length]!, map: board, seedHash: seedHash(seed) };
  const created = createGame(RULESET, setup, seed);
  if (!created.ok) throw new Error(`createGame failed: ${created.error.code}`);
  const rng = seededRng(n);
  let state = created.value.state;
  const events = new Set<string>();
  const eraEvents = new Set<string>();
  const facts: unknown[] = [factsOf(state)];
  while (state.public.status.kind === "active") {
    const decision = state.public.pending[0];
    if (decision === undefined) throw new Error("the game is active but waits for no one");
    const { id, side, kind } = decision;
    const legal = legalTexts(state, side);
    const chosen = pick(rng, legal);
    if (facts.length % ENDINGS_EVERY === 1) facts.push(endingsAt(state));
    const answer: Answer = { decisionId: id, side, value: JSON.parse(chosen) as AnswerValue };
    // In some games the host answers for LIO at the opening, which excuses nothing, and on every other turn, which does.
    const { opening, turn } = state.public;
    const covered = n % 5 === 4 && side === "lio" && (opening !== undefined || turn % 2 === 0);
    const next = apply(RULESET, state, covered ? { ...answer, standIn: true } : answer);
    if (!next.ok) throw new Error(`answer refused: ${next.error.code}`);
    state = next.value.state;
    noteEraEvents(next.value.events, eraEvents);
    state.public.inPlay.forEach((card, i) => state.public.inPlayBy[i] && events.add(card));
    facts.push([id, side, kind, seedHash(legal.join("\n")), chosen, factsOf(state)]);
  }
  return { facts: JSON.stringify(facts), events, eraEvents };
}

/**
 * Every step, step option and option value in `value`, such as "discardFromHand.chosenBy=owner": what a card asks the
 * engine to do, without its amounts, countries, labels and variable names.
 */
function partsOf(value: unknown, path = ""): string[] {
  if (Array.isArray(value)) return value.flatMap((item) => partsOf(item, path));
  if (value === null || typeof value !== "object") return [];
  const object = value as Record<string, unknown>;
  const at = typeof object["op"] === "string" ? object["op"] : path;
  const named = ["kind", "hook", "chosenBy", "side", "who", "id"];
  return Object.entries(object).flatMap(([key, v]) => [
    named.includes(key) && typeof v === "string" ? `${at}.${key}=${v}` : `${at}.${key}`,
    ...partsOf(v, `${at}.${key}`),
  ]);
}

/** Every option of a setup, by its path, with a side's ability named; not the ids of its countries and regions. */
const optionsOf = (setup: Partial<Setup>): string[] =>
  partsOf(setup).map((part) => (part.startsWith(".abilities") ? part : part.replace(/=.*/, "")));

describe("the engine version", () => {
  it(
    "comes from games that run every frozen card's event and every frozen era's event, and is the fingerprint of the fixed games: a change to how existing cards play needs the new value",
    () => {
      const played = Array.from({ length: GAMES }, (_, n) => play(n));
      const events = new Set(played.flatMap((game) => [...game.events]));
      expect(RULESET.cards.map((card) => card.id).filter((id) => !events.has(id))).toEqual([]);
      const started = new Set(played.flatMap((game) => [...game.eraEvents]));
      expect(RULESET.eraEvents!.map((event) => event.id).filter((id) => !started.has(id))).toEqual([]);
      const version = seedHash(played.map((game) => game.facts).join("\n")).slice(0, 12);
      expect(version, `if this rules change is intended, set ENGINE_VERSION to "${version}"`).toBe(ENGINE_VERSION);
    },
    TIME_LIMIT,
  );

  it("covers every step and option a shipped card or era's event uses: a first use adds it to engineVersionGames.json", () => {
    const programs = ({ cards, eraEvents = [] }: Ruleset) => [
      ...cards.map((card) => [card.effect, { flags: card.flags }]),
      ...eraEvents.map((event) => [event.effect]),
    ];
    const covered = new Set(partsOf(programs(RULESET)));
    const used = partsOf(programs(FIRST_DECK_RULESET));
    expect([...new Set(used)].filter((part) => !covered.has(part))).toEqual([]);
  });

  it("covers every option a shipped setup uses: a first use adds it to engineVersionGames.json", () => {
    const covered = new Set([...SETUPS, { map }].flatMap((setup) => optionsOf(setup)));
    const used = [firstDeckConfig(), era1FreeConfig(), scenario2025To2027Config()].flatMap(({ setup }) =>
      optionsOf(setup),
    );
    expect([...new Set(used)].filter((option) => !covered.has(option))).toEqual([]);
  });
});
