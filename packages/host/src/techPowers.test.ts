// What each tech race step gives, for the screen: worked out from the public state alone, by each step's place on the
// track, through the engine's techStepPowers.
import type { PublicState } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { firstDeckRuleset, sixRegionMapConfig } from "./firstDeck.ts";
import { hostCreate } from "./hostCreate.ts";
import { techStepPowersIn } from "./techPowers.ts";

const created = hostCreate(firstDeckRuleset, sixRegionMapConfig(), "s", 0);
if (!created.ok) throw new Error(created.error.code);
const pub = created.value.frames.spectator.view.public;

/** `pub` with its map's tech race steps renamed `Step 1`, `Step 2`, ... */
const renamed = (p: PublicState): PublicState => ({
  ...p,
  map: {
    ...p.map!,
    techRace: { ...p.map!.techRace!, steps: p.map!.techRace!.steps.map((s, i) => ({ ...s, name: `Step ${i + 1}` })) },
  },
});

describe("techStepPowersIn", () => {
  it("gives the six-region map's four steps their powers, the first from parity first", () => {
    expect(techStepPowersIn(pub)).toEqual([["realign"], ["intervene"], ["extraPlay"], ["quantum"]]);
  });

  it("follows each step's place, not its name", () => {
    expect(techStepPowersIn(renamed(pub))).toEqual(techStepPowersIn(pub));
  });

  it("is empty on a map without a tech race, or with no map", () => {
    const noRace = { ...pub.map! };
    delete noRace.techRace;
    expect(techStepPowersIn({ ...pub, map: noRace })).toEqual([]);
    const noMap = { ...pub };
    delete noMap.map;
    expect(techStepPowersIn(noMap)).toEqual([]);
  });
});
