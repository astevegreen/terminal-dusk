// The card face's text (#918): a card with a player text shows it, with its exact rules text behind one "Full rules"
// control; a card without one shows its rules text as before; a game with no rules text shows neither. Showing and
// hiding the exact text by tap, click and keyboard, at 844x390 and 1280x800, is in e2e/cardFace.e2e.ts.
import { firstDeckCardPlayerText, firstDeckCardRules, firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CardFace } from "./cardFace.tsx";
import type { StripChip } from "./handCards.tsx";

const chip = (card: string): StripChip => ({ card, name: `Name of ${card}`, points: 2, side: "lio" });
const rules = (card: string): string => `Exact rules of ${card}.`;
const playerText = (card: string): string | undefined => (card === "plain" ? undefined : `Plain words for ${card}.`);

const face = (card: string, withRules = true): string =>
  renderToStaticMarkup(
    <CardFace chip={chip(card)} rules={withRules ? rules : undefined} playerText={playerText}>
      <button type="button">Play</button>
    </CardFace>,
  );

describe("a face with a player text (#918)", () => {
  const html = face("short");
  it("shows the player text on the face", () => {
    expect(html).toContain('<p class="card-player-text">Plain words for short.</p>');
  });
  it("puts the exact rules text behind one Full rules control, closed at first", () => {
    expect(html).toContain(
      '<details name="card-more-short" class="card-rules-full"><summary>Full rules</summary><p class="hand-card-rules">Exact rules of short.</p></details>',
    );
    expect(html.match(/<details/g)).toHaveLength(1);
  });
  it("sizes the face by the player text and its open rules by the rules text", () => {
    expect(html).toMatch(/<div class="card-face" data-length="short" data-rules-length="short">/);
  });
  it("keeps the card's buttons under the text", () => {
    expect(html.indexOf("</details>")).toBeLessThan(html.indexOf("<button"));
  });
});

describe("a face without a player text (#918)", () => {
  const html = face("plain");
  it("shows the rules text as before, with no Full rules control", () => {
    expect(html).toContain('<p class="hand-card-rules">Exact rules of plain.</p>');
    expect(html).not.toContain("card-player-text");
    expect(html).not.toContain("<details");
  });
});

describe("a game with no rules text (#918)", () => {
  it("shows neither the player text nor a Full rules control", () => {
    const html = face("short", false);
    expect(html).not.toContain("card-player-text");
    expect(html).not.toContain("<details");
    expect(html).not.toContain("hand-card-rules");
  });
});

describe("the first deck's faces (#918)", () => {
  it("show each card's own player text, with its exact rules text behind Full rules, by default", () => {
    const [card] = firstDeckRuleset.cards;
    const html = renderToStaticMarkup(<CardFace chip={chip(card!.id)} rules={firstDeckCardRules} />);
    const player = firstDeckCardPlayerText(card!.id);
    expect(player, "every first-deck card has a player text (#917)").toBeDefined();
    const escape = (s: string): string => renderToStaticMarkup(<>{s}</>);
    expect(html).toContain(`<p class="card-player-text">${escape(player!)}</p>`);
    expect(html).toContain(`<p class="hand-card-rules">${escape(firstDeckCardRules(card!.id)!)}</p>`);
  });
});

describe("what the face says about the card (#1106)", () => {
  const about = () => ({ era: "Some Era", history: "What happened.", badges: ["Once only", "Lasting"] as const });
  const html = renderToStaticMarkup(
    <CardFace chip={chip("short")} rules={rules} playerText={playerText} about={about} />,
  );

  it("shows the era's name and one badge each, in words", () => {
    expect(html).toContain("Some Era");
    expect(html).toContain("<li>Once only</li><li>Lasting</li>");
  });

  it("keeps the history note closed behind History, beside Full rules, only one of the two open at a time", () => {
    const history = '<details name="card-more-short" class="card-history"><summary>History</summary>';
    expect(html).toContain(`${history}<p class="card-history-text">What happened.</p></details>`);
    expect(html).toContain('<details name="card-more-short" class="card-rules-full"><summary>Full rules</summary>');
  });

  it("offers History on a card whose face shows its rules in full", () => {
    const plain = renderToStaticMarkup(<CardFace chip={chip("plain")} rules={rules} about={about} />);
    expect(plain).toContain("<summary>History</summary>");
  });

  it("comes from the first deck by default", () => {
    const [first] = firstDeckRuleset.cards;
    const shown = renderToStaticMarkup(<CardFace chip={chip(first!.id)} rules={firstDeckCardRules} />);
    expect(shown).toContain("<summary>History</summary>");
    expect(shown).toContain("The Thaw (Era 1)");
  });
});
