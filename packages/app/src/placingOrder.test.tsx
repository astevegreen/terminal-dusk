// Play prompts that say what happens (#1083, #1086): the rival-card order question names the tech race's part, and
// the opening's placing prompt says who places first, from the bid's winner in the frame's public state.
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
const opening = (winner?: "lio" | "sae") => ({
  influence: 7,
  countries: { lio: ["alpha"], sae: ["bravo"] },
  ...(winner === undefined ? {} : { winner }),
});
const html = (side: Decision["side"], winner?: "lio" | "sae") =>
  renderToString(
    createElement(decisionPrompts.placeInfluence, { ...promptProps(placing(side)), opening: opening(winner) }),
  );

describe("the opening's placing prompt says who places first (#1086)", () => {
  it("tells the side that lost the bid that it places first", () => {
    expect(html("lio", "sae")).toContain(
      "LIO: place 1 influence (7 points left). SAE won the bid, so LIO places first.",
    );
  });

  it("tells the side that won the bid that it places second, after the rival", () => {
    expect(html("sae", "sae")).toContain(
      "SAE: place 1 influence (7 points left). SAE won the bid and places second, after LIO.",
    );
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
      "Spend the points (SAE's event happens unless you tech race)",
    ]);
  });
});
