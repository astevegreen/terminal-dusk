// Every level of the computer player answers an era's event (#1106): points to place in a few countries while no card is
// in play and nobody played what is running. The event is a test one, on the six-region map with the real deck.
import { ERA_1_CARDS, FIRST_DECK_RULESET, FIRST_DECK_SCENARIO, scenarioSetup } from "@terminal-dusk/content/first-deck";
import { SIX_REGION_MAP_SCENARIO } from "@terminal-dusk/content";
import { createGame, seedHash } from "@terminal-dusk/engine";
import type { AnswerValue, PlayerView, Ruleset, Setup, Side, Step } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { easyAnswer } from "./easy.ts";
import { hardAnswer } from "./hard.ts";
import { mediumAnswer } from "./medium.ts";
import { seededRandom } from "./random.ts";
import { pastOpening } from "./test/mapGames.ts";
import { playEasy } from "./test/playEasy.ts";
import { WHOLE_GAMES_MS } from "./test/shared.ts";
import type { TestState } from "./test/testGames.ts";
import { EASY_WEIGHTS } from "./weights/easy.ts";
import { HARD_WEIGHTS } from "./weights/hard.ts";
import { MEDIUM_WEIGHTS } from "./weights/medium.ts";

const BORDER = ["poland", "ukraine", "turkey", "kazakhstan"];
const place = (side: Side): Step => ({
  op: "spendPoints",
  side,
  amount: 3,
  in: { countries: BORDER },
  placeOnly: true,
});
const effect: Step[] = [
  { op: "escalate", by: -1 },
  { op: "addInfluence", side: "lio", country: "ukraine", amount: 1 },
  { op: "addInfluence", side: "sae", country: "ukraine", amount: 1 },
  { op: "choose", who: "both", decision: { kind: "yesNo" }, bind: "v" },
  {
    op: "if",
    cond: { op: "goesFirst", side: "lio" },
    then: [place("lio"), place("sae")],
    else: [place("sae"), place("lio")],
  },
];

/** The first deck's game cut to two turns of two plays a side, its second era on turn 2 with the test event. */
function eventGame(seed: number): { rules: Ruleset; start: TestState } {
  const scenario = scenarioSetup(FIRST_DECK_SCENARIO);
  const second = scenario.eras![0]!;
  const rules: Ruleset = { ...FIRST_DECK_RULESET, eraEvents: [{ id: "test-event", era: second.era, effect }] };
  const name = `ai-era-event-${seed}`;
  const setup: Setup = {
    seedHash: seedHash(name),
    hands: { lio: [], sae: [] },
    deck: ERA_1_CARDS.map((card) => card.id),
    ...scenario,
    turns: 2,
    playsPerTurn: 2,
    eras: [{ ...second, turn: 2, eraEvent: "test-event" }],
    map: scenarioSetup(SIX_REGION_MAP_SCENARIO).map!,
  };
  const made = createGame(rules, setup, name);
  if (!made.ok) throw new Error(`createGame refused: ${made.error.message}`);
  return { rules, start: pastOpening(rules, made.value.state) };
}

type Answerer = (
  rules: Ruleset,
  view: PlayerView,
  side: Side,
  weights: never,
  random: () => number,
) => AnswerValue | null;
const LEVELS: [string, Answerer, object][] = [
  ["Easy", easyAnswer as Answerer, EASY_WEIGHTS],
  ["Medium", mediumAnswer as Answerer, MEDIUM_WEIGHTS],
  ["Hard", hardAnswer as Answerer, { ...HARD_WEIGHTS, guesses: 2, candidates: 2 }],
];

describe("the computer player in an era's event", () => {
  it.each(LEVELS)(
    "%s answers for both sides, places all its points in the event's countries, and plays on",
    (_name, answerWith, weights) => {
      const placed: Record<Side, string[]> = { lio: [], sae: [] };
      const asked = new Set<string>();
      const { rules, start } = eventGame(1);
      const final = playEasy(rules, start, weights as never, seededRandom(1), {
        answerWith,
        applied: (before, _after, _events, answer) => {
          if (before.public.eraEvent === undefined || !("value" in answer)) return;
          asked.add(answer.value.kind);
          if (answer.value.kind === "placeInfluence") placed[answer.side].push(answer.value.country);
        },
      });
      expect(final.public.status.kind).toBe("over");
      expect(final.public.turn).toBe(2);
      expect([...asked]).toEqual(["yesNo", "placeInfluence"]);
      for (const side of ["lio", "sae"] as const) {
        expect(placed[side].length, side).toBeGreaterThan(0);
        for (const country of placed[side]) expect(BORDER).toContain(country);
      }
    },
    WHOLE_GAMES_MS,
  );
});
