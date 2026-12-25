// TEST-ONLY FIXTURES, never game content: events that happen by themselves when an era starts (#1106; the engine's
// eraEvents.ts), for random games. A ruleset of its own, so the games other suites record keep their decisions. Its
// events use every kind of step an era's event may have, on the content test map's countries and one it lacks.
import type { Condition, EraEventDef, Ruleset, Setup, Side, Step } from "@terminal-dusk/engine";
import { deepFreeze } from "./deepFreeze.ts";
import { ruleset } from "./play.ts";

const border = { countries: ["test-b2", "test-c1", "test-c2", "test-f1"] };
const place = (side: Side): Step => ({ op: "spendPoints", side, amount: 3, in: border, placeOnly: true });
const act = (side: Side): Step => ({ op: "spendPoints", side, amount: 3 });
const TAG = "fuzz era event";
const ifSo = (cond: Condition, steps: Step[], otherwise: Step[] = []): Step => ({
  op: "if",
  cond,
  // The step schema's if/then/else, never awaited, so not a thenable.
  then: steps, // NOSONAR (typescript:S7739)
  else: otherwise,
});

const EFFECTS: Step[][] = [
  [
    { op: "escalate", by: -1 },
    { op: "addInfluence", side: "lio", country: "test-c1", amount: 1 },
    { op: "addInfluence", side: "sae", country: "test-c1", amount: 1 },
    ifSo({ op: "goesFirst", side: "lio" }, [place("lio"), place("sae")], [place("sae"), place("lio")]),
  ],
  [
    { op: "choose", who: "both", decision: { kind: "yesNo" }, bind: "v" },
    ifSo({ op: "yes", var: "v", side: "lio" }, [{ op: "revealHand", side: "lio" }]),
    { op: "moveScore", towards: "sae", by: 2 },
    { op: "modifier", mod: { hook: "opsValue", side: "both", add: 1 }, duration: { kind: "turnEnd" } },
  ],
  [
    { op: "forEach", over: ["first", "second"], bind: "x", do: [{ op: "marker", label: "round", var: "x" }] },
    act("sae"),
    act("lio"),
  ],
  [
    { op: "marker", label: TAG, lasting: true },
    { op: "removeInfluence", side: "sae", country: "test-c1", amount: 1 },
    { op: "removeInfluence", side: "lio", country: "nowhere", amount: 1 },
    { op: "choose", who: "sae", decision: { kind: "yesNo" }, bind: "w" },
    ifSo({ op: "yes", var: "w" }, [{ op: "moveScore", towards: "lio", by: 1 }]),
    ifSo({ op: "has", marker: TAG }, [place("sae")]),
  ],
];
/** The random games' eras all bear one name (play.ts, randomEras), so every event belongs to it. */
const eraEvents: EraEventDef[] = EFFECTS.map((effect, i) => ({ id: `x${i}`, era: "fuzz", effect }));

/** The fuzz cards, with the events. */
export const eraEventRuleset: Ruleset = deepFreeze({ ...ruleset, id: "fuzz-era-events-ruleset", eraEvents });

/** `setup` with an event for each of its eras (at most three, so none twice); which ones depends on `game`. */
export const withEraEvents = (setup: Setup, game: number): Setup =>
  setup.eras === undefined
    ? setup
    : {
        ...setup,
        eras: setup.eras.map((entry, i) => ({ ...entry, eraEvent: eraEvents[(game + i) % eraEvents.length]!.id })),
      };

/**
 * `setup`, on a map, with a tech race of one step that every attempt reaches: its last step is Quantum Computing, so an
 * era often starts while a side holds it.
 */
export function withQuickRace(setup: Setup): Setup {
  if (setup.map === undefined) throw new Error("a tech race needs a map");
  const techRace = { steps: [{ name: "Quantum Computing", cost: 1 }], success: 1, escalateAt: 1 };
  return { ...setup, map: { ...setup.map, techRace } };
}
