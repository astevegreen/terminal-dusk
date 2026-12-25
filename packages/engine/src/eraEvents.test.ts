// An era's event (#1106; docs/design/cards/overhaul-era-2.md): it happens by itself at the start of the era's first
// turn, once the era's cards are in and both hands are filled, before the lead cards. Nobody plays it.
import { describe, expect, it } from "vitest";
import { apply, createGame, hiddenPart, legalAnswers, reconstruct, seedHash, viewFor } from "./index.ts";
import type { GameEvent, GameState, Ruleset, Setup, SetupMap, Side, Step } from "./index.ts";
import { startProgram } from "./stack.ts";
import { SCORING } from "./test/credibility.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import { applied, asks, choose as ask, makeSetup, marker, markers, playAnswers, rulesetWith } from "./test/game.ts";
import { answerYesNo, ruleset } from "./test/game.ts";
import { testMap } from "./test/map.ts";
import { choose, countOf, interveneIn, spend } from "./test/mapGame.ts";
import { TECH_RACE, withRace } from "./test/techRace.ts";

/** The test ruleset with four era 2 cards, and the era 2 event x1, which does `effect`. */
const rulesFor = (effect: Step[]): Ruleset => {
  const base = rulesetWith([...ruleset.cards.map((card) => card.id), "e1", "e2", "e3", "e4"]);
  const cards = base.cards.map((card) => (card.id.startsWith("e") ? { ...card, era: "era-2" } : card));
  return deepFreeze({ ...base, cards, eraEvents: [{ id: "x1", era: "era-2", effect }] });
};
const ERA_2 = { era: "era-2", turn: 2, cards: ["e1", "e2", "e3", "e4"], eraEvent: "x1" };
const BATTLEGROUNDS = ["era-1", "era-2"].map((era) => ({ era, countries: ["charlie", "delta"] }));
/** Three turns of one play a side, era 2 starting on turn 2 with its event. Hands need cards at each turn's start. */
const setupFor = (map?: SetupMap): Setup => ({
  ...makeSetup(1),
  turns: 3,
  deck: ["z1", "z2", "z3", "l3", "l4", "l5", "l6", "s3", "s4", "s5", "s6"],
  eras: [ERA_2],
  ...(map === undefined ? {} : { map: { ...map, battlegrounds: BATTLEGROUNDS }, firstEra: "era-1" }),
});

type Played = { state: GameState; events: GameEvent[] };
/** The game just before the answer that ends turn 1, changed by `change`. */
function lastAnswerOfTurn1(rs: Ruleset, map?: SetupMap): GameState {
  const setup = { ...setupFor(map), seedHash: seedHash("seed-1") };
  const r = createGame(rs, setup, "seed-1");
  if (!r.ok) throw new Error(`createGame failed: ${r.error.code} ${r.error.message}`);
  return playAnswers(r.value.state, 3, rs);
}
/** That game, its last answer given: turn 2 starts, and era 2 with it. */
function intoEra2(rs: Ruleset, map?: SetupMap, change: (s: GameState) => GameState = (s) => s): Played {
  const before = deepFreeze(change(lastAnswerOfTurn1(rs, map)));
  const d = before.public.pending[0]!;
  const next = applied(before, { decisionId: d.id, side: d.side, value: legalAnswers(rs, before, d.side)[0]! }, rs);
  const extra = next.state.public.pending[0];
  if (extra?.kind !== "extraPlay") return next;
  return applied(next.state, { decisionId: extra.id, side: extra.side, value: { kind: "pass" } }, rs);
}
const kinds = (events: readonly GameEvent[]) => events.map((e) => e.kind);
const waiting = (state: GameState) => state.public.pending.map((d) => `${d.side} ${d.kind}`);
const BOTH_PICK = ["lio chooseCard", "sae chooseCard"];
const scored = (): SetupMap => ({ ...testMap(), scoring: SCORING });
/** The test map whose regions score nothing, so only a card or an event moves the score. */
const noPoints = (): SetupMap => {
  const regions = SCORING.regions.map((r) => ({ ...r, present: 0, ahead: 0, all: 0 }));
  return { ...testMap(), scoring: { ...SCORING, regions } };
};
const withScore = (score: number) => (s: GameState) => ({ ...s, public: { ...s.public, score } });

describe("an era's event", () => {
  it("happens after the era's cards are in and both hands are filled, before the lead cards", () => {
    const { state, events } = intoEra2(rulesFor([marker("ran")]));
    const order = kinds(events);
    const at = order.indexOf("eraEventStarted");
    expect(events[at]).toEqual({ kind: "eraEventStarted", visibility: "public", era: "era-2", event: "x1" });
    expect(order.indexOf("eraStarted")).toBeLessThan(order.indexOf("cardDrawn"));
    expect(order.lastIndexOf("cardDrawn")).toBeLessThan(at);
    expect(order.slice(at)).toEqual(["eraEventStarted", "marker"]);
    expect(waiting(state)).toEqual(BOTH_PICK);
    expect([state.private.lio.hand.length, state.private.sae.hand.length]).toEqual([2, 2]);
    expect("eraEvent" in state.public).toBe(false);
  });

  it("comes after the last era's scoring", () => {
    const order = kinds(intoEra2(rulesFor([marker("ran")]), scored()).events);
    expect(order.lastIndexOf("regionScored")).toBeGreaterThanOrEqual(0);
    expect(order.lastIndexOf("regionScored")).toBeLessThan(order.indexOf("eraStarted"));
    expect(order.indexOf("eraStarted")).toBeLessThan(order.indexOf("eraEventStarted"));
  });

  it("the lead cards wait until everything it asks is answered, by one side or by both at once", () => {
    const rs = rulesFor([...asks("sae", "sae said"), ask("b", "both"), marker("both said", "b")]);
    const first = intoEra2(rs).state;
    expect(waiting(first)).toEqual(["sae yesNo"]);
    expect(first.public.eraEvent).toBe("x1");
    const second = answerYesNo(first, true, rs);
    expect([markers(second.events), waiting(second.state)]).toEqual([["sae said:true"], ["lio yesNo", "sae yesNo"]]);
    const half = answerYesNo(second.state, false, rs, "lio").state;
    const done = answerYesNo(half, true, rs, "sae");
    expect(markers(done.events)).toEqual(['both said:{"lio":false,"sae":true}']);
    expect(waiting(done.state)).toEqual(BOTH_PICK);
    expect("eraEvent" in done.state.public).toBe(false);
  });

  it("comes before the early lead card under Quantum Computing, whether or not it asks anything", () => {
    const race = { ...testMap(), techRace: TECH_RACE };
    const lioHolds = (s: GameState) => withRace(s, { marker: -4 });
    const asked = rulesFor(asks("lio", "said"));
    const paused = intoEra2(asked, race, lioHolds).state;
    expect(waiting(paused)).toEqual(["lio yesNo"]);
    expect(waiting(answerYesNo(paused, true, asked).state)).toEqual(["sae chooseCard"]);
    expect(waiting(intoEra2(rulesFor([marker("ran")]), race, lioHolds).state)).toEqual(["sae chooseCard"]);
  });

  it("is nobody's: its own changes name it and no side", () => {
    const effect: Step[] = [
      { op: "addInfluence", side: "sae", country: "foxtrot", amount: 1 },
      { op: "moveScore", towards: "lio", by: 1 },
    ];
    const { state, events } = intoEra2(rulesFor(effect), scored(), withScore(0));
    const made = events.slice(kinds(events).indexOf("eraEventStarted") + 1);
    expect(made).toMatchObject([
      { kind: "influenceChanged", side: "sae", country: "foxtrot", change: 1, source: "x1" },
      { kind: "scoreChanged", source: "x1" },
    ]);
    for (const event of made) expect("by" in event).toBe(false);
    expect(countOf(state, "foxtrot", "sae")).toBe(1);
  });

  it("each side places its own points; points a side can't place are lost", () => {
    const rs = rulesFor([
      spend("sae", 2, { in: { countries: ["echo"] }, placeOnly: true }),
      spend("lio", 3, { in: { countries: ["foxtrot"] }, placeOnly: true }),
    ]);
    const first = intoEra2(rs, testMap()).state;
    expect(waiting(first)).toEqual(["sae placeInfluence"]);
    // LIO can't reach Foxtrot, so once SAE has placed, LIO's points are lost and the lead cards open.
    const done = playAnswers(first, 2, rs);
    expect(countOf(done, "echo", "sae")).toBe(countOf(first, "echo", "sae") + 2);
    expect(waiting(done)).toEqual(BOTH_PICK);
  });

  it.each<[string, number, Step[], Side]>([
    ["LIO behind", 3, [], "lio"],
    ["SAE behind", -3, [], "sae"],
    ["level on an even turn", 0, [], "sae"],
    ["level until the event itself moves the score to SAE", 0, [{ op: "moveScore", towards: "sae", by: 1 }], "lio"],
  ])("the side behind places first: %s", (_what, score, moves, first) => {
    const place = (side: Side): Step => spend(side, 1, { in: { countries: ["delta"] }, placeOnly: true });
    const [lio, sae] = [place("lio"), place("sae")];
    const gives = (side: Side): Step => ({ op: "addInfluence", side, country: "delta", amount: 1 });
    const order: Step = { op: "if", cond: { op: "goesFirst", side: "lio" }, then: [lio, sae], else: [sae, lio] };
    const rs = rulesFor([gives("lio"), gives("sae"), ...moves, order]);
    const { state } = intoEra2(rs, noPoints(), withScore(score));
    expect(waiting(state)).toEqual([`${first} placeInfluence`]);
    const second = first === "lio" ? "sae" : "lio";
    expect(waiting(playAnswers(state, 1, rs))).toEqual([`${second} placeInfluence`]);
  });

  it.each([
    ["set", ["tag"], 3, 1],
    ["not set", [], 2, 0],
  ])("may pause inside a branch: a lasting marker %s", (_what, set, points, extra) => {
    const place = (n: number): Step => spend("sae", n, { in: { countries: ["echo"] }, placeOnly: true });
    const also: Step = { op: "addInfluence", side: "sae", country: "foxtrot", amount: 1 };
    const shows: Step = { op: "revealHand", side: "lio" };
    const base = rulesFor([
      { op: "if", cond: { op: "has", marker: "tag" }, then: [also, place(3), shows], else: [place(2)] },
      marker("after"),
    ]);
    const tags: Step = { op: "marker", label: "tag", lasting: true };
    const rs = { ...base, cards: base.cards.map((card) => (card.id === "e1" ? { ...card, effect: [tags] } : card)) };
    const tagged = (s: GameState) => ({ ...s, public: { ...s.public, markers: [...set] } });
    let step = intoEra2(rs, testMap(), tagged);
    const before = countOf(step.state, "echo", "sae");
    expect(countOf(step.state, "foxtrot", "sae")).toBe(extra);
    const seen: string[] = [];
    for (let i = 0; i < points; i++) {
      expect(waiting(step.state)).toEqual(["sae placeInfluence"]);
      const answer = legalAnswers(rs, step.state, "sae")[0]!;
      step = applied(step.state, { decisionId: step.state.public.pending[0]!.id, side: "sae", value: answer }, rs);
      seen.push(...kinds(step.events));
    }
    expect(countOf(step.state, "echo", "sae")).toBe(before + points);
    expect([seen.includes("handRevealed"), markers(step.events)]).toEqual([extra === 1, ["after"]]);
    expect(waiting(step.state)).toEqual(BOTH_PICK);
  });

  it("in a game without a map does what it can, and the lead cards follow", () => {
    const { state, events } = intoEra2(
      rulesFor([
        { op: "escalate", by: -1 },
        { op: "addInfluence", side: "lio", country: "alpha", amount: 1 },
        spend("lio", 3, { placeOnly: true }),
        marker("ran"),
      ]),
    );
    expect(markers(events)).toEqual(["ran"]);
    expect(waiting(state)).toEqual(BOTH_PICK);
  });

  it("happens once, and is never in a hand, the deck, play or the discards", () => {
    const rs = rulesFor([marker("ran")]);
    let { state } = intoEra2(rs);
    const seen: string[] = [];
    while (state.public.status.kind === "active") {
      const d = state.public.pending[0]!;
      const next = applied(state, { decisionId: d.id, side: d.side, value: legalAnswers(rs, state, d.side)[0]! }, rs);
      seen.push(...kinds(next.events));
      state = next.state;
      expect(JSON.stringify(state)).not.toContain('"x1"');
    }
    expect(state.public.turn).toBe(3);
    expect(seen).not.toContain("eraEventStarted");
  });
});

describe("an era's event and what each side sees", () => {
  it("until it happens only the secret part of the state names it", () => {
    const before = lastAnswerOfTurn1(rulesFor([marker("ran")]));
    expect(before.secret.eras).toEqual([ERA_2]);
    for (const viewer of ["lio", "sae", "spectator", "omniscient"] as const) {
      expect(JSON.stringify(viewFor(before, viewer))).not.toContain("x1");
    }
  });

  it("while it waits, each side's view and the rest of the state give the whole state back", () => {
    const { state } = intoEra2(rulesFor(asks("sae", "said")));
    for (const side of ["lio", "sae"] as const) {
      const view = viewFor(state, side);
      expect(view.public.eraEvent).toBe("x1");
      expect(reconstruct(view, hiddenPart(state, side))).toEqual(state);
    }
  });
});

describe("a game that ends during an era's event leaves nothing of it over", () => {
  const over = (state: GameState, winner: Side, reason: string) => {
    expect(state.public.status).toMatchObject({ kind: "over", winner, reason });
    expect(state.public).toMatchObject({ pending: [], stack: [], inPlay: [] });
    expect("eraEvent" in state.public).toBe(false);
  };

  it("by a score move at the track's end: no lead cards follow", () => {
    const rs = rulesFor([{ op: "moveScore", towards: "sae", by: 2 }, marker("after")]);
    const { state, events } = intoEra2(rs, noPoints(), withScore(9));
    over(state, "sae", "trackEnd");
    expect(markers(events)).toEqual([]);
  });

  it("by a crisis a side causes with the points it gives, or opens the lead cards when the crisis ends nothing", () => {
    const rs = rulesFor([spend("lio", 2, { in: { countries: ["charlie"] } }), marker("after")]);
    const crisisAt = (score: number): Played => {
      const { state } = intoEra2(rs, scored(), withScore(0));
      const tense = deepFreeze({ ...state, public: { ...state.public, escalation: 5, score } });
      return applied(tense, choose(tense, interveneIn("charlie")), rs);
    };
    const ended = crisisAt(9);
    expect(kinds(ended.events)).toContain("escalationCrisis");
    over(ended.state, "sae", "trackEnd");
    expect(markers(ended.events)).toEqual([]);
    const goesOn = crisisAt(0);
    expect(kinds(goesOn.events)).toContain("escalationCrisis");
    expect(markers(goesOn.events)).toEqual(["after"]);
    expect(waiting(goesOn.state)).toEqual(BOTH_PICK);
  });

  it("by a resignation or a time-out while a side has points to place", () => {
    const rs = rulesFor([spend("sae", 2, { in: { countries: ["echo"] }, placeOnly: true })]);
    const { state } = intoEra2(rs, testMap());
    for (const [system, reason] of [
      ["resign", "resigned"],
      ["timeout", "timeout"],
    ] as const) {
      const r = apply(rs, state, { system, side: "sae" });
      if (!r.ok) throw new Error(r.error.code);
      over(r.value.state, "lio", reason);
    }
  });
});

describe("only an era's event may run with no player", () => {
  it("a card's change of influence or score without its player is still invalidProgram, even then", () => {
    const { state } = intoEra2(rulesFor([marker("ran")]));
    const during = { ...state, public: { ...state.public, pending: [], stack: [], eraEvent: "x1" } };
    const move: Step = { op: "moveScore", towards: "lio", by: 1 };
    const rs = rulesFor([marker("ran")]);
    const code = (source: string) => {
      const r = startProgram(rs, during, [move], source);
      return r.ok ? "ran" : r.error.code;
    };
    expect([code("l2"), code("x1")]).toEqual(["invalidProgram", "ran"]);
  });
});
