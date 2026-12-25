// The run's match config: the chosen scenario (the first deck's base game, the test map scenario with the first
// deck's Era 1 cards, or the six-region map with the whole first deck), with the turns, plays per turn, hand size, era
// arrival turns and map numbers (numbers.mjs) the command line asked for. Only this run's config changes; the
// scenario files and the cards do not. The game rules about eras (turn 2 or later, not after the last turn,
// one era per turn) stay with the host.
import { scenarioSetup, SIX_REGION_MAP_SCENARIO, TEST_MAP_SCENARIO } from "@terminal-dusk/content";
import { firstDeckConfig, firstDeckRuleset, scenario2025To2027Config } from "@terminal-dusk/host/first-deck";
import { applyNumbers } from "./numbers.mjs";

/** The first era: its cards are in the draw pile from turn 1, so it cannot be moved or left out. */
export const FIRST_ERA = "era-1";
/** The scenarios a run can play, the default first. */
export const SCENARIOS = ["first-deck", "test-map", "six-region", "2025-2027"];
export const DEFAULT_SCENARIO = SCENARIOS[0];

/**
 * A fresh match config of `scenario` as its file has it. "test-map" is the first deck's config (empty hands, the
 * Era 1 draw pile) with the test map scenario's own numbers, map and starting influence in place of the TEST
 * base game's (content's scenarioSetup); that scenario has no later eras, so only Era 1 cards play. "six-region" is
 * the first deck's config with the six-region map scenario's own numbers, map and starting influence; it keeps the
 * first deck's eras (their cards and arrival turns), since the map scenario has a battleground list for each of
 * them but no cards of its own. "2025-2027" is the host's config for that game (#601): 11 turns, the future cards on turns
 * 10 and 11, on the six-region map.
 */
export function scenarioConfig(scenario = DEFAULT_SCENARIO) {
  const config = firstDeckConfig();
  if (scenario === "first-deck") return config;
  if (scenario === "2025-2027") return scenario2025To2027Config();
  const { hands, deck, eras } = config.setup;
  if (scenario === "six-region") {
    const setup = { hands, deck, ...scenarioSetup(SIX_REGION_MAP_SCENARIO), eras };
    return { ...config, matchId: "six-region", setup };
  }
  if (scenario !== "test-map") throw new Error(`Unknown scenario "${scenario}".`);
  return { ...config, matchId: "test-map", setup: { hands, deck, ...scenarioSetup(TEST_MAP_SCENARIO) } };
}

/** Every era `scenario` has, first era first, the later ones in the scenario's order. */
export const eraIdsOf = (scenario = DEFAULT_SCENARIO) => [
  FIRST_ERA,
  ...(scenarioConfig(scenario).setup.eras ?? []).map((entry) => entry.era),
];
/** Every era the first-deck setup has (the default scenario's eras). */
export const ERA_IDS = eraIdsOf(DEFAULT_SCENARIO);

/** `config` with `numbers` laid over its map. A 2025-2027 map is checked by the host again, as its numbers changed. */
function withNumbers(config, numbers, scenario) {
  const changed = applyNumbers(config, numbers);
  return scenario === "2025-2027" ? scenario2025To2027Config(changed.setup.map) : changed;
}

/** The entries of the future cards (#1106), the older cards' first: "--era future@…" speaks for both. */
const FUTURE_ENTRIES = ["future-early", "future"];

/**
 * Throws when 2025-2027's future cards would join while another era is in play: they extend the era before them
 * (#601), which then does not score on its own and is scored from the "future" list, which is Era 3's. Both of their
 * entries follow Era 3 on later turns, the older cards' first.
 */
export function checkFutureExtendsEra3(eras) {
  const order = eras.toSorted((a, b) => a.turn - b.turn);
  const held = FUTURE_ENTRIES.filter((era) => order.some((entry) => entry.era === era));
  if (held.length === 0) return;
  const from = order.findIndex((entry) => entry.era === "era-3");
  const follows = (era, i) => order[from + i + 1]?.era === era && order[from + i + 1].turn > order[from + i].turn;
  if (from < 0 || !held.every((era, i) => follows(era, i))) {
    throw new Error(
      "--era: on 2025-2027 the future cards must join while Era 3 is in play (after era-3, with no other era " +
        "between, the older cards first), or be left out with --era future@off.",
    );
  }
}

/**
 * The scenario's later era entries with the run's `--era` choices: a new arrival turn, or null to leave the era out.
 * "future" speaks for both entries of future cards: they are left out together, or moved by the same number of turns.
 * A choice that names "future-early" itself counts for that entry.
 */
export function withArrivals(entries, eras) {
  const future = entries.find((entry) => entry.era === "future");
  const turnOf = (entry) => {
    if (eras[entry.era] !== undefined) return eras[entry.era];
    if (entry.era !== "future-early" || eras.future === undefined || future === undefined) return entry.turn;
    return eras.future === null ? null : eras.future - (future.turn - entry.turn);
  };
  return entries.flatMap((entry) => {
    const turn = turnOf(entry);
    return turn === null ? [] : [{ ...entry, turn }];
  });
}

/**
 * The match config for a run of `scenario`. `turns`, `plays` and `hand` (the hand size) replace the scenario's numbers
 * when given; `eras`
 * maps an era id to its new arrival turn, or to null to leave its cards out. Eras not named keep the scenario's turns.
 * `numbers` (optional, a numbers file's content) replaces the map's stabilities, battleground lists and starting
 * influence (numbers.mjs). On 2025-2027, numbers or eras that would score another list for Era 3 are refused.
 */
export function balanceConfig({ scenario = DEFAULT_SCENARIO, turns, plays, hand, eras = {}, numbers } = {}) {
  const base = scenarioConfig(scenario);
  const config = numbers === undefined ? base : withNumbers(base, numbers, scenario);
  const setup = config.setup;
  if (turns !== undefined) setup.turns = turns;
  if (plays !== undefined) setup.playsPerTurn = plays;
  if (hand !== undefined) setup.handSize = hand;
  if (setup.eras !== undefined) setup.eras = withArrivals(setup.eras, eras);
  if (scenario === "2025-2027") checkFutureExtendsEra3(setup.eras);
  return config;
}

/**
 * The numbers a config of `scenario` actually uses: turns, plays per turn, and each era's arrival turn (null when
 * left out), keyed by era id in the scenario's era order.
 */
export function setupNumbers(config, scenario = DEFAULT_SCENARIO) {
  const { turns, playsPerTurn, eras = [] } = config.setup;
  const arrival = (id) => (id === FIRST_ERA ? 1 : (eras.find((entry) => entry.era === id)?.turn ?? null));
  return { turns, playsPerTurn, eras: Object.fromEntries(eraIdsOf(scenario).map((id) => [id, arrival(id)])) };
}

/**
 * The era information for balanceStats: for each era, its card ids taken from the ruleset (`card.era`), or null
 * when the run leaves it out.
 */
export function eraCards(numbers, ruleset = firstDeckRuleset) {
  return Object.keys(numbers.eras).map((era) => ({
    era,
    cards: numbers.eras[era] === null ? null : ruleset.cards.filter((card) => card.era === era).map((card) => card.id),
  }));
}

/** The setup part of the report title, for example "4 turns, 1 play per turn, era-1 on turn 1, era-3 left out". */
export function describeSetup(numbers) {
  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;
  const eras = Object.entries(numbers.eras).map(([era, turn]) =>
    turn === null ? `${era} left out` : `${era} on turn ${turn}`,
  );
  const hands = numbers.handSize === undefined ? [] : [`hands of ${numbers.handSize}`];
  const plays = `${plural(numbers.playsPerTurn, "play")} per turn`;
  return [plural(numbers.turns, "turn"), ...hands, plays, ...eras].join(", ");
}
