// The parts of a state in the middle of an event that apply's working copy shares with the original (copyState,
// #1106): the steps of the programs running and of the reactions waiting, which are only read. All else is copied.
// And the lists every action menu reads in one pass are what the rule for one country gives (influence.ts).
import { describe, expect, it } from "vitest";
import { copyJson, copyState } from "./copy.ts";
import { reachable, placementCost, realignTargets } from "./influence.ts";
import { interveneTargets } from "./intervening.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import { mapGame } from "./test/mapGame.ts";
import type { Frame, GameState, PublicState, Step } from "./types.ts";

const spend: Step = { op: "spendPoints", side: "lio", amount: 2 };

/** A map game with two programs running and a reaction waiting for the turn's end. */
function inAnEvent(): GameState {
  const state = mapGame();
  const stack: Frame[] = [
    { kind: "program", steps: [spend, spend], next: 1, vars: [{ name: "d", value: 3 }], source: "l1", player: "lio" },
    { kind: "if", steps: [spend], next: 0, vars: [] },
  ];
  const triggers = [
    { hook: "turnEnd", do: [spend], duration: { kind: "turnEnd" }, source: "l1", player: "lio" },
  ] as unknown as PublicState["triggers"];
  return { ...state, public: { ...state.public, stack, triggers } };
}

describe("copyState in the middle of an event", () => {
  it("gives exactly copyJson's JSON, key order included", () => {
    const state = inAnEvent();
    expect(JSON.stringify(copyState(state))).toBe(JSON.stringify(copyJson(state)));
  });

  it("shares each program's and reaction's steps, and nothing that moves on as they run", () => {
    const state = deepFreeze(inAnEvent());
    const copy = copyState(state);
    for (const [i, frame] of state.public.stack.entries()) {
      const copied = copy.public.stack[i]!;
      expect(copied.steps).toBe(frame.steps);
      expect(copied).not.toBe(frame);
      expect(copied.vars).not.toBe(frame.vars);
    }
    expect(copy.public.stack[0]!.vars[0]).not.toBe(state.public.stack[0]!.vars[0]);
    expect(copy.public.triggers[0]!.do).toBe(state.public.triggers[0]!.do);
    expect(copy.public.triggers[0]).not.toBe(state.public.triggers[0]);
    // Running the copy on leaves the original where it was.
    const before = JSON.stringify(state);
    copy.public.stack[0]!.next += 1;
    copy.public.stack.pop();
    copy.public.triggers.pop();
    expect(JSON.stringify(state)).toBe(before);
  });
});

describe("the countries an action menu offers", () => {
  const ids = mapGame().public.map!.countries.map((c) => c.id);
  /** Boards with influence in a few countries at a time, at each Escalation level that may close a region. */
  const boards = ids.flatMap((id, i) =>
    [0, 3, 4, 5].map((escalation): PublicState => {
      const pub = mapGame({ [id]: { lio: 1 + (i % 2) }, [ids[(i + 3) % ids.length]!]: { sae: 2 } }).public;
      return { ...pub, escalation };
    }),
  );

  it("reaches exactly the countries where one placing has a cost", () => {
    for (const pub of boards) {
      for (const side of ["lio", "sae"] as const) {
        expect(reachable(pub, side)).toEqual(ids.filter((id) => placementCost(pub, side, id) !== null));
      }
    }
  });

  it("reaches each side's own opening list, and nothing else, before turn 1", () => {
    const countries = { lio: [ids[4]!, ids[1]!], sae: [ids[2]!] };
    const opening = { countries } as unknown as NonNullable<PublicState["opening"]>;
    const pub: PublicState = { ...mapGame().public, opening };
    expect(reachable(pub, "lio")).toEqual([ids[1], ids[4]]);
    expect(reachable(pub, "sae")).toEqual([ids[2]]);
    expect(reachable(pub, "lio")).toEqual(ids.filter((id) => placementCost(pub, "lio", id) !== null));
  });

  it("offers interventions and realignments only where the rival has influence, in regions still open", () => {
    const closed = (pub: PublicState): string[] => {
      const offered = new Set(interveneTargets({ ...pub, influence: everywhere(pub) }, "lio"));
      return ids.filter((id) => !offered.has(id));
    };
    const everywhere = (pub: PublicState) => pub.influence!.map((e) => ({ ...e, lio: 1, sae: 1 }));
    expect(boards.some((pub) => closed(pub).length > 0)).toBe(true);
    for (const pub of boards) {
      const open = ids.filter((id) => !closed(pub).includes(id));
      const rivals = pub.influence!.filter((e) => e.sae > 0).map((e) => e.country);
      const wanted = open.filter((id) => rivals.includes(id));
      expect(interveneTargets(pub, "lio")).toEqual(wanted);
      expect([...realignTargets(pub, "lio")].sort()).toEqual([...wanted].sort());
    }
  });
});
