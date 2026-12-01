// The decision's two places and the glowing countries on the game screen (L7, #487; #770): the question in the thin
// banner under the status strip, the choices that are not countries just above the hand strip; the countries the
// decision lists glow on the map, by name; nothing glows on a screen that cannot answer; and the sheet has no Play tab.
import type { Decision } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TAP_A_COUNTRY } from "../promptChoices.tsx";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import type { GameScreenProps } from "./GameScreen.tsx";
import { baseFrame, withMap } from "./test/mapFixture.ts";

const asking = (decision: Decision): Frame => ({ ...withMap(baseFrame()), decision });
const html = (frame: Frame, extra: Partial<GameScreenProps> = {}): string =>
  renderToString(
    <GameScreen
      frame={frame}
      log={[]}
      era={null}
      label={cardName}
      question={cardQuestion}
      affiliation={cardAffiliation}
      {...extra}
    />,
  );
/** The banner's html, up to the bottom edge after it. */
const bannerOf = (out: string): string => {
  const start = out.indexOf('<section aria-label="Decision" data-testid="decision" class="game-banner">');
  const end = out.indexOf('<div class="game-bottom"', start);
  if (start < 0 || end < 0) throw new Error("no banner between the map and the bottom edge");
  return out.slice(start, end);
};
/** The thin banner's html, under the status strip. */
const promptOf = (out: string): string =>
  /<section aria-label="Prompt" data-testid="prompt"[^]*?<\/section>/.exec(out)?.[0] ?? "";
const glowing = (out: string): string[] =>
  [...out.matchAll(/<li class="dm-marker" data-country="([^"]+)"[^>]*data-pick="glow"/g)].map((m) => m[1]!);

const placing: Decision = {
  id: "d9",
  side: "lio",
  kind: "placeInfluence",
  options: { points: 3, countries: ["w2", "e1"] },
};
const realign: Decision = { id: "d9", side: "lio", kind: "realign", options: { attempts: 2, targets: ["w3"] } };
const menu: Decision = {
  id: "d9",
  side: "lio",
  kind: "chooseAction",
  options: { points: 2, actions: ["place", "intervene"], targets: ["e2"] },
};

describe("the decision banner (L7, #487)", () => {
  it("asks in the thin banner with a hint to tap a glowing country, leaving the answers' region empty", () => {
    const out = html(asking(placing), { onAnswer: () => {} });
    expect(promptOf(out)).toContain("LIO: place 1 influence (3 points left)");
    expect(promptOf(out)).toContain(TAP_A_COUNTRY);
    expect(bannerOf(out)).toMatch(/^<section[^>]*><\/section>$/);
  });
  it("keeps the choices that are not countries as buttons: Stop realigning, another action", () => {
    expect(bannerOf(html(asking(realign), { onAnswer: () => {} }))).toMatch(/<button[^>]*>Stop realigning<\/button>/);
    const actions = bannerOf(html(asking(menu), { onAnswer: () => {} }));
    expect(actions).toMatch(/<button[^>]*>Place influence<\/button>/);
    expect(actions).not.toContain("Intervene in");
  });
  it("shows a refusal in the thin banner", () => {
    expect(promptOf(html(asking(placing), { onAnswer: () => {}, refusal: "too dear" }))).toContain("Refused: too dear");
  });
});

describe("the decision card shows only to the side that decides (#776)", () => {
  const yesNo: Decision = { id: "d9", side: "lio", kind: "yesNo", options: {} };
  it("draws for the deciding side and not for a screen that cannot answer", () => {
    expect(html(asking(yesNo), { onAnswer: () => {} })).toContain("decision-card");
    expect(html(asking(yesNo))).not.toContain("decision-card");
    expect(html(asking(realign))).not.toContain("decision-card");
  });
});

describe("the glowing countries on the game screen (L7, #487)", () => {
  it("glow exactly where the decision's options say: a placing, a realignment, an intervention", () => {
    expect(glowing(html(asking(placing), { onAnswer: () => {} })).sort()).toEqual(["e1", "w2"]);
    expect(glowing(html(asking(realign), { onAnswer: () => {} }))).toEqual(["w3"]);
    expect(glowing(html(asking(menu), { onAnswer: () => {} }))).toEqual(["e2"]);
  });
  it("are named after the choice and the country, never its id", () => {
    const out = html(asking(placing), { onAnswer: () => {} });
    expect(out).toContain('data-choice="Place in Cedaria"');
    expect(out).toContain('data-choice="Place in Birchmark"');
    expect(out).not.toMatch(/(Place|Intervene|Realign) in [we]\d/);
  });
  it("do not glow on a screen that cannot answer, which asks nothing and offers nothing (#770)", () => {
    const out = html(asking(placing));
    expect(glowing(out)).toEqual([]);
    expect(out).not.toContain("data-pick");
    expect(promptOf(out)).not.toContain("place 1 influence");
    expect(bannerOf(out)).not.toContain("Cedaria");
  });
  it("are not a tab: the decision has its own places, and since L10 (#490) no sheet or tab is left at all", () => {
    const out = html(asking(placing), { onAnswer: () => {} });
    expect(out).not.toContain('role="tab"');
    expect(out).not.toContain("game-sheet");
  });
});
