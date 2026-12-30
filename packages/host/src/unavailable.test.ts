// Why a choice cannot be sent (#916): "Not enough points" for a placing the points left do not pay for, and a closed
// region's line for a realignment or an intervention there, worked out from the frame alone; and the countries a placing
// cannot reach, with their line.
import { apply, placementCost } from "@terminal-dusk/engine";
import type { CountryId, Decision, GameState, PublicState, Step } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { firstDeckRuleset, sixRegionMapConfig } from "./firstDeck.ts";
import { copyJson } from "./frames.ts";
import { hostCreate } from "./hostCreate.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import type { Frame } from "./types.ts";
import {
  closedChoices,
  closedLine,
  NOT_ENOUGH_POINTS,
  NOT_IN_REACH_YET,
  OUT_OF_REACH,
  outOfReachChoices,
  unavailableIn,
} from "./unavailable.ts";

const created = hostCreate(firstDeckRuleset, sixRegionMapConfig(), "s", 0);
if (!created.ok) throw new Error(created.error.code);
const start = created.value.frames.lio;
const map = start.view.public.map!;
const [first, second, third] = map.closingOrder;
const inRegion = (region: string | undefined): CountryId => map.countries.find((c) => c.region === region)!.id;
const openRegion = map.regions.find((r) => !map.closingOrder.includes(r.id))!.id;

/** The start frame's public state with the opening before turn 1 (#1073) over, so a placing is a turn's placing. */
const turnPublic: PublicState = (() => {
  const pub = { ...start.view.public };
  delete pub.opening;
  return pub;
})();

/** The learner's start frame with `decision` waiting, Escalation at `escalation`, and `pub` changed as given. */
function frameWith(decision: Decision, escalation: number, pub: Partial<PublicState> = {}): Frame {
  return deepFreeze({
    ...start,
    decision,
    view: { ...start.view, public: { ...turnPublic, escalation, ...pub } },
  });
}

const decide = (kind: Decision["kind"], options: Decision["options"]): Decision =>
  ({ id: "d1", side: "lio", kind, options }) as Decision;

describe("a placing the points left do not pay for", () => {
  const country = inRegion(openRegion);
  // LIO has 1 there, so it can place there at all (a placing lists only such countries); SAE controls it.
  const rivalHolds = { influence: [{ country, lio: 1, sae: 9 }] } as Partial<PublicState>;
  const placing = (points: number) => decide("placeInfluence", { points, countries: [country] });

  it("says Not enough points when the rival controls it and 1 point is left", () => {
    const why = unavailableIn(frameWith(placing(1), 0, rivalHolds))({ kind: "placeInfluence", country });
    expect(why).toBe(NOT_ENOUGH_POINTS);
    expect(why).toBe("Not enough points");
  });

  it("says nothing with 2 points left, or where the rival does not control it", () => {
    expect(unavailableIn(frameWith(placing(2), 0, rivalHolds))({ kind: "placeInfluence", country })).toBeNull();
    expect(unavailableIn(frameWith(placing(1), 0))({ kind: "placeInfluence", country })).toBeNull();
  });

  it("says nothing with 1 point left when the card's points place at a flat cost", () => {
    const flat = decide("placeInfluence", { points: 1, countries: [country], flatCost: true });
    expect(unavailableIn(frameWith(flat, 0, rivalHolds))({ kind: "placeInfluence", country })).toBeNull();
  });
});

describe("a region Escalation closed", () => {
  const realign = decide("realign", { attempts: 2, targets: [] });
  const menu = decide("chooseAction", { points: 3, actions: ["place", "intervene"], targets: [] });

  it("names the level that closed each region: 3, 4 and 5 in the map's closing order", () => {
    const why = unavailableIn(frameWith(realign, 5));
    expect(why({ kind: "realign", country: inRegion(first) })).toBe("Closed while Escalation is 3 or more");
    expect(why({ kind: "realign", country: inRegion(second) })).toBe(closedLine(4));
    expect(why({ kind: "realign", country: inRegion(third) })).toBe(closedLine(5));
    expect(why({ kind: "realign", country: inRegion(openRegion) })).toBeNull();
    expect(why({ kind: "realign", country: null })).toBeNull();
  });

  it("says why for an intervention there, and nothing below Escalation 3", () => {
    const at3 = unavailableIn(frameWith(menu, 3));
    expect(at3({ kind: "chooseAction", action: "intervene", country: inRegion(first) })).toBe(closedLine(3));
    expect(at3({ kind: "chooseAction", action: "place" })).toBeNull();
    const at2 = unavailableIn(frameWith(menu, 2));
    expect(at2({ kind: "chooseAction", action: "intervene", country: inRegion(first) })).toBeNull();
  });

  it("lists the closed countries, in map order, for a realignment or an intervention only", () => {
    const listed = closedChoices(frameWith(realign, 4));
    const expected = map.countries.filter((c) => c.region === first || c.region === second).map((c) => c.id);
    expect(listed.map((c) => c.country)).toEqual(expected);
    expect(new Set(listed.map((c) => c.why))).toEqual(new Set([closedLine(3), closedLine(4)]));
    expect(closedChoices(frameWith(menu, 3)).length).toBeGreaterThan(0);
    expect(closedChoices(frameWith(decide("placeInfluence", { points: 2, countries: [] }), 5))).toEqual([]);
    expect(closedChoices(frameWith(realign, 2))).toEqual([]);
  });

  it("lists none that the card's own limit leaves out: they would stay closed to it at any Escalation", () => {
    const limited: Step = { op: "spendPoints", side: "lio", amount: 2, in: { countries: [inRegion(second)] } };
    const stack: Frame["view"]["public"]["stack"] = [{ kind: "program", steps: [limited], next: 0, vars: [] }];
    const listed = closedChoices(frameWith(realign, 4, { stack }));
    expect(listed).toEqual([{ country: inRegion(second), why: closedLine(4) }]);
  });
});

describe("a country out of reach for placing", () => {
  const [home, ...others] = map.countries.map((c) => c.id);
  const near = others[0]!;
  const placing = (options: object = {}) => decide("placeInfluence", { points: 2, countries: [home!], ...options });
  const countriesOf = (frame: Frame): CountryId[] => outOfReachChoices(frame).map((c) => c.country);

  const beyond = (ids: readonly CountryId[]): CountryId[] => ids.filter((id) => !map.homeBox.lio.includes(id));

  /** The map with 1 LIO influence in each of `ids` and nothing anywhere else. */
  const onlyIn = (...ids: CountryId[]): Partial<PublicState> => ({
    influence: map.countries.map(({ id }) => ({ country: id, lio: ids.includes(id) ? 1 : 0, sae: 0 })),
  });

  it("lists every country the placing leaves out, in map order, with a line saying it is out of reach", () => {
    const listed = outOfReachChoices(frameWith(placing(), 0, onlyIn()));
    expect(listed.map((c) => c.country)).toEqual(others);
    const far = map.countries.find((c) => c.neighbours.length > 0 && !map.homeBox.lio.includes(c.id) && c.id !== home)!;
    expect(listed.find((c) => c.country === far.id)!.why).toBe(OUT_OF_REACH);
    expect(OUT_OF_REACH).toBe("Out of reach: place next to your influence");
  });

  it("says a country beside one this play has just placed in is not in reach yet", () => {
    const beside = map.countries.find((c) => c.neighbours.some((n) => !map.homeBox.lio.includes(n)))!;
    const neighbour = beside.neighbours.find((n) => !map.homeBox.lio.includes(n))!;
    const listed = outOfReachChoices(frameWith(placing({ countries: [beside.id] }), 0, onlyIn(beside.id)));
    expect(listed.find((c) => c.country === neighbour)!.why).toBe(NOT_IN_REACH_YET);
    expect(NOT_IN_REACH_YET).toBe("Not in reach yet: you placed next to it just now");
    expect(listed.map((c) => c.why)).toContain(OUT_OF_REACH);
  });

  it("and the same play's next placing does reach it, so the line names no later play", () => {
    const from = map.countries.find((c) => map.homeBox.lio.includes(c.id) && beyond(c.neighbours).length > 0)!;
    const neighbour = beyond(from.neighbours)[0]!;
    // One card's event that gives LIO two placings, one after the other.
    const spend: Step = { op: "spendPoints", side: "lio", amount: 2, placeOnly: true };
    const countries = map.homeBox.lio;
    const first = placing({ countries });
    const state: GameState = copyJson(created.value.secret.state);
    delete state.public.opening;
    Object.assign(state.public, onlyIn(), {
      stack: [{ kind: "program", steps: [spend, spend], next: 0, vars: [] }],
      pending: [first],
    });
    const place = (at: GameState): GameState => {
      const value = { kind: "placeInfluence", country: from.id } as const;
      const next = apply(firstDeckRuleset, at, { decisionId: at.public.pending[0]!.id, side: "lio", value });
      if (!next.ok) throw new Error(next.error.message);
      return next.value.state;
    };
    const whyNow = (at: GameState): string | undefined =>
      outOfReachChoices(frameWith(at.public.pending[0]!, 0, at.public)).find((c) => c.country === neighbour)?.why;
    expect(whyNow(state)).toBe(OUT_OF_REACH);
    const once = place(state);
    expect(whyNow(once)).toBe(NOT_IN_REACH_YET);
    const twice = place(once);
    expect(twice.public.pending[0]).toMatchObject({ kind: "placeInfluence", side: "lio" });
    expect(twice.public.stack[0]).toMatchObject({ next: 1 });
    expect(whyNow(twice)).toBeUndefined();
    expect(twice.public.pending[0]).toMatchObject({ options: { countries: expect.arrayContaining([neighbour]) } });
  });

  it("leaves out a country that took its one influence from this card already: it is in reach", () => {
    const once = placing({ oncePerCountry: true, flatCost: true });
    const placed = onlyIn(near);
    expect(countriesOf(frameWith(once, 0, placed))).toEqual(others.slice(1));
  });

  it("lists none that the card's own limit leaves out: no influence would open them to it", () => {
    const limited: Step = { op: "spendPoints", side: "lio", amount: 2, in: { countries: [home!, near] } };
    const stack: Frame["view"]["public"]["stack"] = [{ kind: "program", steps: [limited], next: 0, vars: [] }];
    expect(countriesOf(frameWith(placing(), 0, { ...onlyIn(), stack }))).toEqual([near]);
  });

  it("lists none in the opening before turn 1, which has a list of its own, nor for another decision", () => {
    const opening = start.view.public.opening!;
    expect(countriesOf(frameWith(placing(), 0, { ...onlyIn(), opening }))).toEqual([]);
    const attempts = decide("realign", { attempts: 2, targets: [home!] });
    expect(countriesOf(frameWith(attempts, 0, onlyIn()))).toEqual([]);
  });

  it("agrees with the engine on a real placing's countries", () => {
    const reached = map.countries.filter((c) => placementCost(turnPublic, "lio", c.id) !== null).map((c) => c.id);
    expect(reached.length).toBeGreaterThan(0);
    const outside = map.countries.filter((c) => !reached.includes(c.id)).map((c) => c.id);
    expect(countriesOf(frameWith(placing({ countries: reached }), 0))).toEqual(outside);
  });
});
