// @vitest-environment happy-dom
// A card that asks each side its own question (#1106, P1), on the yes/no prompt: each side reads its own question and
// its own Yes and No lines, never the rival's, and nothing of what the rival answers. A game, and a hot-seat game,
// draw this prompt for the side of the waiting decision. The card is the made-up one of the two-questions deck.
import "@terminal-dusk/host/test/two-questions-deck";
import type { Decision } from "@terminal-dusk/engine";
import { firstDeckCardName, firstDeckCardQuestion, firstDeckCardRules } from "@terminal-dusk/host/first-deck";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { answerLines } from "./answerLines.ts";
import { decisionPrompts } from "./decisionPrompts.tsx";
import { decision } from "./test/decisionPromptsKit.tsx";
import { testCountryName } from "./test/promptProps.ts";

const CARD = "test-two-questions";

/** What the prompt shows `side` while both sides are asked, as text. */
function shown(side: "lio" | "sae", card: string = CARD): string {
  const asked: Decision = { ...decision("yesNo", {}), side, simultaneousGroup: "g1" };
  const html = renderToStaticMarkup(
    <decisionPrompts.yesNo
      decision={asked}
      hand={[]}
      known={[]}
      label={firstDeckCardName}
      country={testCountryName}
      stack={[{ kind: "program", steps: [], next: 0, vars: [], source: card }]}
      question={firstDeckCardQuestion}
      rules={firstDeckCardRules}
      affiliation={() => "neutral"}
      onAnswer={() => {}}
    />,
  );
  return new DOMParser().parseFromString(html, "text/html").body.textContent ?? "";
}

describe("a card that asks each side its own question", () => {
  it("asks LIO its own question, with its own lines, and nothing of SAE's", () => {
    const text = shown("lio");
    expect(text).toContain("LIO, Test AI Race: Publish the models?");
    expect(text).toContain("LIO (you) spends 2 points on one action.");
    expect(text).toContain("LIO (you) keeps the models closed.");
    expect(text).not.toContain("Copy them?");
    expect(text).not.toContain("published");
    expect(text).toContain("SAE answers at the same time, in secret.");
  });

  it("asks SAE its own question, with its own lines, and nothing of LIO's", () => {
    const text = shown("sae");
    expect(text).toContain("SAE, Test AI Race: Copy them?");
    expect(text).toContain("If LIO (your rival) published");
    expect(text).toContain("SAE (you) spends 1 point on actions.");
    expect(text).not.toContain("Publish the models?");
    expect(text).not.toContain("keeps the models closed");
    expect(text).toContain("LIO answers at the same time, in secret.");
  });

  it("says what each side's spend is worth now on that side's own line only", () => {
    const now = { modifiers: [{ mod: { hook: "opsValue" as const, side: "both" as const, add: 1 } }], together: true };
    const lines = (side: "lio" | "sae") => answerLines(CARD, side, firstDeckCardRules(CARD), now)!;
    expect(lines("lio").yes).toContain("LIO (you) spends 2 points (worth 3 now) on one action.");
    expect(lines("sae").no).toContain("SAE (you) spends 1 point (worth 2 now) on actions.");
  });
});

describe("a card that asks one shared question, with each side's own answers", () => {
  const SHARED = "test-shared-question";

  it("asks LIO the shared question, with LIO's lines and none of SAE's", () => {
    const text = shown("lio", SHARED);
    expect(text).toContain("LIO, Test Reactor: Press on?");
    expect(text).toContain("the score moves 1 towards LIO (you). If not, SAE (your rival) spends 1 point");
    expect(text).toContain("If SAE (your rival) presses on, SAE (your rival) spends 2 points on one action.");
    expect(text).not.toContain("towards LIO (your rival)");
    expect(text).not.toContain("SAE (you)");
    expect(text).toContain("SAE answers at the same time, in secret.");
  });

  it("asks SAE the same question, with SAE's lines and none of LIO's", () => {
    const text = shown("sae", SHARED);
    expect(text).toContain("SAE, Test Reactor: Press on?");
    expect(text).toContain("the score moves 1 towards LIO (your rival). If not, SAE (you) spends 2 points");
    expect(text).toContain("If LIO (your rival) presses on, SAE (you) spends 1 point on actions.");
    expect(text).not.toContain("towards LIO (you)");
    expect(text).not.toContain("LIO (you)");
    expect(text).toContain("LIO answers at the same time, in secret.");
  });
});
