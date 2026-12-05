// The points a card in the viewer's hand gives now (#914): worked out from the frame alone, for the viewer's own side.
import type { PublicState } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { firstDeckRuleset, sixRegionMapConfig } from "./firstDeck.ts";
import { handPointsIn } from "./handPoints.ts";
import { hostCreate } from "./hostCreate.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import type { Frame } from "./types.ts";

const created = hostCreate(firstDeckRuleset, sixRegionMapConfig(), "s", 0);
if (!created.ok) throw new Error(created.error.code);
const { frames } = created.value;

const minusOneForSae: PublicState["modifiers"][number] = {
  source: "e1-lio-006",
  mod: { hook: "opsValue", side: "sae", add: -1 },
  expires: { kind: "turnEnd", turn: 1 },
};

/** `frame` with `pub` changed as given. */
const withPublic = (frame: Frame, pub: Partial<PublicState>): Frame =>
  deepFreeze({ ...frame, view: { ...frame.view, public: { ...frame.view.public, ...pub } } });

describe("handPointsIn", () => {
  it("gives the printed value with no parts when nothing changes it", () => {
    expect(handPointsIn(frames.lio)("any", 2)).toEqual({ total: 2, parts: [] });
  });

  it("applies a modifier for the viewer's own side: 2, -1 Desert Storm Coalition gives SAE 1", () => {
    const pub = { modifiers: [minusOneForSae] };
    expect(handPointsIn(withPublic(frames.sae, pub))("any", 2)).toEqual({
      total: 1,
      parts: [{ kind: "modifier", card: "e1-lio-006", add: -1 }],
    });
    expect(handPointsIn(withPublic(frames.lio, pub))("any", 2)).toEqual({ total: 2, parts: [] });
  });

  it("adds the viewer's ready Unified command: 2, +1 Unified command gives SAE 3", () => {
    const abilities: PublicState["abilities"] = {
      lio: { id: "resilientInstitutions", perTurn: 1, used: 0 },
      sae: { id: "unifiedCommand", bonus: 1, ready: true, used: 0 },
    };
    expect(handPointsIn(withPublic(frames.sae, { abilities }))("any", 2)).toEqual({
      total: 3,
      parts: [{ kind: "unifiedCommand", add: 1 }],
    });
  });

  it("gives nothing for a spectator, who has no hand", () => {
    expect(handPointsIn(withPublic(frames.spectator, { modifiers: [minusOneForSae] }))("any", 2)).toBeNull();
  });
});
