// Why a choice cannot be sent (#916): "Not enough points" for a placing the points left do not pay for, and a closed
// region's line for a realignment or an intervention there, worked out from the frame alone.
import type { CountryId, Decision, PublicState, Step } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { firstDeckRuleset, sixRegionMapConfig } from "./firstDeck.ts";
import { hostCreate } from "./hostCreate.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import type { Frame } from "./types.ts";
import { closedChoices, closedLine, NOT_ENOUGH_POINTS, unavailableIn } from "./unavailable.ts";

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
