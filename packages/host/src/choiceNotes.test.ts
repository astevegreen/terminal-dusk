// The notes on the map's choices before the tap (owner, 24 Dec 2026): 2 points where the rival controls the country, the
// draw an intervention needs, and a warning when it would cause a crisis. From the frame alone.
import { isBattleground } from "@terminal-dusk/engine";
import type { CountryId, Decision, PublicState } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { choiceNotesIn } from "./choiceNotes.ts";
import { firstDeckRuleset, sixRegionMapConfig } from "./firstDeck.ts";
import { hostCreate } from "./hostCreate.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import type { Frame } from "./types.ts";

const created = hostCreate(firstDeckRuleset, sixRegionMapConfig(), "s", 0);
if (!created.ok) throw new Error(created.error.code);
const start = created.value.frames.lio;
const countries = start.view.public.map!.countries;

function frameWith(decision: Decision, pub: Partial<PublicState> = {}): Frame {
  const open = { ...start.view.public, ...pub };
  delete open.opening;
  return deepFreeze({ ...start, decision, view: { ...start.view, public: open } });
}
const decide = (kind: Decision["kind"], options: Decision["options"]): Decision =>
  ({ id: "d1", side: "lio", kind, options }) as Decision;

describe("placing", () => {
  const country = countries[0]!.id;
  const note = (sae: number) =>
    choiceNotesIn(
      frameWith(decide("placeInfluence", { points: 3, countries: [country] }), {
        influence: [{ country, lio: 1, sae }],
      } as Partial<PublicState>),
    )({ kind: "placeInfluence", country });

  it("marks a country the rival controls as costing 2 points, and no other", () => {
    expect(note(9)).toEqual({ mark: "×2", says: "Costs 2 points: your rival controls it" });
    expect(note(1)).toBeNull();
  });

  it("marks nothing when the card's points place at a flat cost: 1 point there too", () => {
    const options = { points: 3, countries: [country], flatCost: true as const };
    const influence = [{ country, lio: 1, sae: 9 }];
    const notes = choiceNotesIn(frameWith(decide("placeInfluence", options), { influence } as Partial<PublicState>));
    expect(notes({ kind: "placeInfluence", country })).toBeNull();
  });
});

describe("intervening", () => {
  const menu = (points: number) => decide("chooseAction", { points, actions: ["place", "intervene"], targets: [] });
  const find = (stability: number, battleground: boolean): CountryId =>
    countries.find((c) => c.stability === stability && isBattleground(start.view.public, c.id) === battleground)!.id;
  const note = (country: CountryId, points: number, escalation = 0) =>
    choiceNotesIn(frameWith(menu(points), { escalation }))({ kind: "chooseAction", action: "intervene", country });

  it("names the draw it needs: draw + points - 2 x stability above 0", () => {
    expect(note(find(2, false), 2)).toEqual({ mark: "3+", says: "Needs a draw of 3 or more" });
    expect(note(find(2, false), 4)).toEqual({ mark: "1+", says: "Any draw works" });
    expect(note(find(4, false), 1)).toEqual({ mark: "no", says: "No draw is high enough" });
  });

  it("warns of a crisis in a battleground at Escalation 5, and nowhere else", () => {
    const [hot, quiet] = [find(3, true), find(2, false)];
    expect(note(hot, 3, 5)).toEqual({
      mark: "4+!",
      says: "Needs a draw of 4 or more. Causes a crisis, and you pay for it",
      crisis: true,
    });
    expect(note(hot, 3, 4)).not.toHaveProperty("crisis");
    expect(note(quiet, 3, 5)).not.toHaveProperty("crisis");
  });

  it("says nothing of the other actions, or with no decision waiting", () => {
    expect(choiceNotesIn(frameWith(menu(3)))({ kind: "chooseAction", action: "place" })).toBeNull();
    const idle = { ...frameWith(menu(3)), decision: null };
    expect(choiceNotesIn(idle)({ kind: "chooseAction", action: "place" })).toBeNull();
  });
});
