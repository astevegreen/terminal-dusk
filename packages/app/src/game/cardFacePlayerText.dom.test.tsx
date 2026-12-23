// @vitest-environment happy-dom
// The player text on the three faces that share the card-face code (cardFace.tsx): the decision card's asking card, the
// revealed hand's panel and the lead cards panel. Each shows the card's player text (#917) with its exact rules text
// behind "Full rules" (#918), the first deck's words for the card, not a stand-in.
import type { Decision, GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { firstDeckCardPlayerText, firstDeckCardRules, firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { pointsOf } from "../displayText.ts";
import { testScreen } from "../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import { moved, quiet, screenAt, speedAt, tap, yesNo } from "./movePlayer/test/moveFixture.tsx";
import { baseFrame, withMap } from "./test/mapFixture.ts";

const { screen: page, render } = testScreen();
const card = firstDeckRuleset.cards[0]!.id;
const other = firstDeckRuleset.cards[1]!.id;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
});

/** The face open on the screen must show the card's own player text, and its exact rules behind Full rules. */
function expectFace(root: ParentNode): void {
  const player = firstDeckCardPlayerText(card);
  expect(player, "every first-deck card has a player text (#917)").toBeDefined();
  expect(root.querySelector(".card-player-text")?.textContent).toBe(player);
  expect(root.querySelector("details.card-rules-full summary")?.textContent).toBe("Full rules");
  expect(root.querySelector("details.card-rules-full .hand-card-rules")?.textContent).toBe(firstDeckCardRules(card));
}

const props = {
  era: null,
  label: cardName,
  question: cardQuestion,
  affiliation: cardAffiliation,
  points: pointsOf(fixtureRuleset),
  rules: firstDeckCardRules,
  log: [],
} as const;

describe("the player text on the shared card face", () => {
  it("shows on the card that asks, opened from the decision card", async () => {
    const frame = withMap(baseFrame());
    const asking: Frame = {
      ...frame,
      decision: yesNo,
      view: {
        ...frame.view,
        public: {
          ...frame.view.public,
          stack: [{ kind: "program", source: card, steps: [], next: 0, vars: [] }],
          pending: [yesNo],
        },
      },
    };
    await render(<GameScreen frame={asking} {...props} onAnswer={() => {}} />);
    expect(page.querySelector(".asking-card"), "the card that asks is drawn").not.toBeNull();
    await tap(page.querySelector(".asking-card"));
    expect(page.querySelector('[data-testid="asking-card"]'), "it opens").not.toBeNull();
    expectFace(page.querySelector('[data-testid="asking-card"]')!);
  });

  it("is one button, not two, while the card in play asks for a realignment (playtest round 3)", async () => {
    const realign: Decision = {
      id: "realign",
      side: "lio",
      kind: "realign",
      options: { attempts: 1, targets: ["e1"] },
    };
    const frame = withMap(baseFrame());
    const asking: Frame = {
      ...frame,
      decision: realign,
      view: {
        ...frame.view,
        public: {
          ...frame.view.public,
          inPlay: [card],
          stack: [{ kind: "program", source: card, steps: [], next: 0, vars: [] }],
          pending: [realign],
        },
      },
    };
    await render(<GameScreen frame={asking} {...props} onAnswer={() => {}} />);
    const named = [...page.querySelectorAll("button")].filter((b) => b.textContent === cardName(card));
    expect(named.map((b) => b.className)).toEqual(["played-tab-name"]);
  });

  it("shows on a card of the hand shown to the viewer", async () => {
    const shown: GameEvent = {
      kind: "handRevealed",
      visibility: "lio",
      side: "sae",
      cards: [card],
      publicForm: { kind: "handRevealedHidden", visibility: "public", side: "sae", cards: 1 },
    };
    const settings = speedAt("normal");
    const start = quiet();
    await render(screenAt(settings, start, props));
    await render(screenAt(settings, moved(start, [shown], yesNo), props));
    await tap(page.querySelector(`.reveal-card[data-card="${card}"]`));
    expectFace(page.querySelector('[data-testid="reveal-panel"]')!);
  });

  it("shows on a card of the lead cards panel", async () => {
    const frame = withMap(baseFrame());
    const revealed: GameEvent = {
      kind: "openingRevealed",
      visibility: "public",
      picks: [
        { card, by: "lio" },
        { card: other, by: "sae" },
      ],
    };
    const picks: Frame = {
      ...frame,
      seq: 1,
      events: [revealed],
      decision: null,
      view: {
        ...frame.view,
        public: { ...frame.view.public, inPlay: [card, other], inPlayBy: ["lio", "sae"], playsMade: 0 },
      },
    };
    await render(<GameScreen frame={picks} {...props} endPanels={{}} />);
    await tap(page.querySelector('[data-testid="opening-panel"] li button'));
    expectFace(page.querySelector('[data-testid="opening-panel"]')!);
  });
});
