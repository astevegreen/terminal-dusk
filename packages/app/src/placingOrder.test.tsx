// Play prompts that say what happens (#1083, #1086): a rival card's spend button names the tech race's part, and
// the opening's placing prompt says who places first, from the order the bid's winner chose (#1097) in the frame's
// public state.
import { createElement } from "react";
import type { Decision } from "@terminal-dusk/engine";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { decisionPrompts } from "./decisionPrompts.tsx";
import { promptProps } from "./test/promptProps.ts";
import { buttonsOf } from "./testMode/promptTree.ts";

const placing = (side: Decision["side"]): Decision => ({
  id: "d4",
  side,
  kind: "placeInfluence",
  options: { points: 7, countries: ["alpha"] },
});
const opening = (winner: "lio" | "sae", first?: "lio" | "sae") => ({
  influence: 7,
  countries: { lio: ["alpha"], sae: ["bravo"] },
  winner,
  ...(first === undefined ? {} : { first }),
});
const html = (side: Decision["side"], winner: "lio" | "sae", first?: "lio" | "sae") =>
  renderToString(
    createElement(decisionPrompts.placeInfluence, { ...promptProps(placing(side)), opening: opening(winner, first) }),
  );

describe("the opening's placing prompt says who places first (#1086, #1097)", () => {
  it("tells the side placing first that it places first, whether it won the bid or not", () => {
    expect(html("lio", "sae", "lio")).toContain("LIO: place 1 influence (7 points left). LIO places first.");
    expect(html("sae", "sae", "sae")).toContain("SAE: place 1 influence (7 points left). SAE places first.");
  });

  it("tells the side placing second who placed first, so it knows it places second", () => {
    expect(html("sae", "sae", "lio")).toContain("SAE: place 1 influence (7 points left). LIO places first.");
    expect(html("lio", "sae", "sae")).toContain("LIO: place 1 influence (7 points left). SAE places first.");
  });

  it("adds nothing while the winner has not chosen yet", () => {
    expect(html("lio", "lio")).not.toContain("places first");
  });

  it("adds nothing to an ordinary placing, outside the opening", () => {
    const out = renderToString(createElement(decisionPrompts.placeInfluence, promptProps(placing("lio"))));
    expect(out).toContain("LIO: place 1 influence (7 points left)");
    expect(out).not.toContain("won the bid");
  });
});

describe("the spend button for a rival's card names the tech race (#1083)", () => {
  const play: Decision = {
    id: "d0",
    side: "lio",
    kind: "playCardAs",
    options: { from: "hand", uses: { own: ["event", "points"], rival: ["points"], neutral: [] } },
  };
  it("says the rival's event happens unless the points go to the tech race, which cancels it (the engine's rule)", () => {
    const props = {
      ...promptProps(play),
      hand: ["r"],
      place: { card: "r" },
      onAnswer: () => {},
      affiliation: () => "sae" as const,
    };
    expect(buttonsOf(createElement(decisionPrompts.playCardAs, props)).map((b) => b.text)).toEqual([
      "Play for its points (SAE's event happens unless you tech race)",
    ]);
  });
});
