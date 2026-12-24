// What the tutorial's words read from the board (owner, 24 Dec 2026), from a real tutorial game's first placing.
import type { CountryId, InfluenceEntry, PublicState } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { learnerFrameWhere } from "../test/tutorialGame.ts";
import type { Frame } from "../types.ts";
import { closedNames, credibilityOwed, crisisNext, inReach, isLastPlay } from "./liveBoard.ts";
import { payable } from "./livePoints.ts";

const placing = learnerFrameWhere((f) => f.decision?.kind === "placeInfluence" && f.view.public.opening === undefined);
const withPublic = (change: Partial<PublicState>, f: Frame = placing): Frame => ({
  ...f,
  view: { ...f.view, public: { ...f.view.public, ...change } },
});
/** The placing with `points` to spend in `countries`, and only the influence given. */
const board = (
  points: number,
  countries: CountryId[],
  held: Record<CountryId, Partial<InfluenceEntry>> = {},
  rule: { flatCost?: true; oncePerCountry?: true } = {},
): Frame => ({
  ...withPublic({
    influence: placing.view.public.influence!.map((e) => ({ ...e, lio: 0, sae: 0, ...held[e.country] })),
  }),
  decision: { ...placing.decision!, options: { points, countries, ...rule } as never },
});

// Mexico and Taiwan are battlegrounds of Era 1 with stability 2 and 3; Canada is not a battleground. LIO may place in
// Taiwan, far from its own countries, only while it has influence there.
describe("the battleground in reach", () => {
  const found = (f: Frame) => inReach(f, "lio", "mexico");

  it("is the preferred one, with how much more influence it takes, when the points can win it", () => {
    expect(found(board(4, ["canada", "taiwan", "mexico"]))).toEqual({ id: "mexico", name: "Mexico", needs: 2 });
    expect(found(board(4, ["mexico"], { mexico: { lio: 1 } }))!.needs).toBe(1);
  });

  it("counts SAE's influence, and the 2 points each influence costs where SAE controls", () => {
    expect(found(board(4, ["mexico"], { mexico: { sae: 1 } }))!.needs).toBe(3);
    // SAE controls Mexico with 2: the first influence costs 2 and frees it, and three more cost 1 each, so 5 in all.
    expect(found(board(4, ["mexico"], { mexico: { sae: 2 } }))).toBeNull();
    expect(found(board(5, ["mexico"], { mexico: { sae: 2 } }))!.needs).toBe(4);
  });

  it("is another battleground when the preferred one is won, too dear or not open, and never a country that is none", () => {
    expect(found(board(3, ["canada", "taiwan", "mexico"], { mexico: { lio: 2 }, taiwan: { lio: 1 } }))!.id).toBe(
      "taiwan",
    );
    expect(found(board(3, ["taiwan"], { taiwan: { lio: 1 } }))!.id).toBe("taiwan");
    expect(found(board(4, ["canada"]))).toBeNull();
  });

  it("counts 1 point each at a flat cost, and at most 1 influence when the card places once per country", () => {
    const held = { mexico: { sae: 2 } };
    expect(found(board(4, ["mexico"], held))).toBeNull();
    expect(found(board(4, ["mexico"], held, { flatCost: true }))!.needs).toBe(4);
    expect(found(board(4, ["mexico"], {}, { oncePerCountry: true }))).toBeNull();
    expect(found(board(4, ["mexico"], { mexico: { lio: 1 } }, { oncePerCountry: true }))!.needs).toBe(1);
  });

  it("a line's places the points can pay for: a flat cost pays for one SAE controls with 1 point", () => {
    const held = { mexico: { lio: 1, sae: 9 } };
    expect(payable(board(1, ["mexico"], held), "lio", ["Mexico"])).toEqual([]);
    expect(payable(board(1, ["mexico"], held, { flatCost: true }), "lio", ["Mexico"])).toEqual(["Mexico"]);
  });

  it("is none when the points are too few, or the side is not placing", () => {
    expect(found(board(1, ["taiwan", "mexico"]))).toBeNull();
    expect(found({ ...placing, decision: null })).toBeNull();
    expect(inReach(board(4, ["mexico"]), "sae", "mexico")).toBeNull();
  });
});

describe("Escalation, Credibility and the turn's plays", () => {
  it("names the regions closed at each level, and warns only one step below a crisis", () => {
    const at = (escalation: number) => withPublic({ escalation }).view;
    expect(closedNames(at(2))).toEqual([]);
    expect(closedNames(at(3))).toEqual(["Eastern Europe and Central Asia"]);
    expect(closedNames(at(5))).toEqual(["Eastern Europe and Central Asia", "East and South Asia", "Europe"]);
    expect([4, 5, 6].map((level) => crisisNext(at(level)))).toEqual([false, true, false]);
  });

  it("works out the intervention points still owed from the turn's highest Escalation", () => {
    const owed = (spent: number, escalation: number, highest = escalation) => {
      const credibilityTurn = { ...placing.view.public.credibilityTurn!, highest };
      const change = { escalation, credibilityTurn, credibility: { lio: spent, sae: 0 } };
      return credibilityOwed(withPublic(change).view, "lio");
    };
    expect(owed(0, 0)).toBe(2);
    expect(owed(1, 4)).toBe(1);
    expect(owed(3, 0)).toBe(0);
    expect(owed(0, 4, 5)).toBe(0);
  });

  it("knows each side's last play of the turn", () => {
    const { playsPerTurn } = placing.view.public;
    const last = (playsMade: number, side: "lio" | "sae") => isLastPlay(withPublic({ playsMade }).view, side);
    expect(last(2 * playsPerTurn - 2, "lio")).toBe(true);
    expect(last(2 * playsPerTurn - 4, "lio")).toBe(false);
    expect(last(2 * playsPerTurn - 1, "sae")).toBe(true);
  });
});
