// @vitest-environment happy-dom
// The log's card names (#775): each card a log line names is a button that opens the card, with the same face as the
// hand and the Discard sheet and Close only; a hidden draw names none. The game screen is mounted in a stand-in page.
// Sizes, taps and a pinned log in a real browser are in e2e/cardFace.e2e.ts.
import type { CardId, GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eraText, mapNames, pointsOf } from "../displayText.ts";
import { logEntry } from "../eventPresentation.ts";
import type { LogLine } from "../eventPresentation.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import { baseFrame, withMap } from "./test/mapFixture.ts";

const points = pointsOf(fixtureRuleset);
const rules = (card: CardId): string => `Rules of ${card}.`;

let page: HTMLElement;
let root: Root;

/** LIO's first test-mode frame, asking nothing, with `discard` in the Discard pile. */
function quietWith(discard: CardId[]): Frame {
  const frame = withMap(baseFrame());
  return { ...frame, decision: null, view: { ...frame.view, public: { ...frame.view.public, discard } } };
}

/** The log the screen gets for `events`, as the sessions write it. */
const logOf = (frame: Frame, events: GameEvent[]): LogLine[] =>
  events.map((event) => logEntry(event, { card: cardName, era: eraText, ...mapNames(frame.view.public) }));

async function show(frame: Frame, log: readonly LogLine[]): Promise<void> {
  await act(async () =>
    root.render(
      <GameScreen
        frame={frame}
        log={log}
        era={null}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        points={points}
        rules={rules}
        onAnswer={() => {}}
      />,
    ),
  );
}

const found = <T extends Element = HTMLElement>(selector: string): T => {
  const element = page.querySelector<T>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
};
const logDrawer = () => found('[aria-label="Game log"]');
const logButton = () => found(".game-log-button");
const logCards = (): HTMLButtonElement[] => [...logDrawer().querySelectorAll<HTMLButtonElement>(".log-card")];
const logLines = (): HTMLElement[] => [...logDrawer().querySelectorAll<HTMLElement>("li")];
const lifted = (): HTMLElement[] => [...page.querySelectorAll<HTMLElement>(".game-lifted:not([hidden])")];
/** The open card's face, without its buttons. */
const face = (): string => {
  const copy = lifted()[0]!.querySelector(".card-face")!.cloneNode(true) as HTMLElement;
  copy.querySelectorAll(".lifted-choices, .card-close-row").forEach((b) => b.remove());
  return copy.outerHTML;
};

const click = async (element: HTMLElement): Promise<void> => {
  await act(async () => element.click());
};
const escape = async (): Promise<void> => {
  await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  page = document.body.appendChild(document.createElement("div"));
  root = createRoot(page);
});

afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
  vi.unstubAllGlobals();
});

describe("a card name in the log opens the card (#775)", () => {
  const setUp = async (): Promise<{ frame: Frame; inHand: CardId; discarded: CardId }> => {
    const base = quietWith([]);
    const inHand = base.view.mine!.hand[0]!;
    const discarded = base.view.mine!.hand[1]!;
    const frame = quietWith([discarded]);
    await show(
      frame,
      logOf(frame, [
        { kind: "cardDrawnHidden", visibility: "public", side: "sae" },
        {
          kind: "cardDrawn",
          visibility: "lio",
          side: "lio",
          card: inHand,
          publicForm: { kind: "cardDrawnHidden", visibility: "public", side: "lio" },
        },
        { kind: "cardsDiscarded", visibility: "public", side: "lio", by: "lio", cards: [discarded] },
      ]),
    );
    return { frame, inHand, discarded };
  };

  it("names each card a line names as a button, named for the screen reader; a hidden draw has none", async () => {
    const { inHand, discarded } = await setUp();
    // Oldest first, the newest last (#877).
    const [hiddenLine, drawLine, discardLine] = logLines();
    expect(hiddenLine!.textContent).toBe("SAE drew a card.");
    expect(hiddenLine!.querySelector(".log-card")).toBeNull();
    expect(drawLine!.textContent).toBe(`LIO drew ${cardName(inHand)}.`);
    expect(discardLine!.textContent).toBe(`LIO discarded ${cardName(discarded)}.`);
    expect(logCards().map((b) => b.getAttribute("aria-label"))).toEqual([
      `${cardName(inHand)}: open the card`,
      `${cardName(discarded)}: open the card`,
    ]);
    expect(logCards().every((b) => b.type === "button" && b.getAttribute("aria-haspopup") === "dialog")).toBe(true);
  });

  it("opens the same face as the hand and the Discard sheet, with Close only, and closes the log drawer", async () => {
    const { inHand, discarded } = await setUp();
    await click(found(".strip-chip"));
    const fromHand = face();
    await escape();
    await click(found('.strip-pile[data-pile="discard"]'));
    await click(found(".game-pile-sheet .pile-card"));
    const fromSheet = face();
    await escape();
    expect(lifted()).toEqual([]);

    await click(logButton());
    expect(logDrawer().hidden).toBe(false);
    const [handName, discardName] = logCards();
    await click(handName!);
    expect(logDrawer().hidden).toBe(true);
    expect(lifted()).toHaveLength(1);
    expect(lifted()[0]!.getAttribute("role")).toBe("dialog");
    expect(lifted()[0]!.getAttribute("aria-label")).toBe(cardName(inHand));
    expect(face()).toBe(fromHand);
    expect([...lifted()[0]!.querySelectorAll("button")].map((b) => b.textContent)).toEqual(["Close"]);
    expect(document.activeElement?.textContent).toBe("Close");

    // Close drops it, and the keyboard goes to the Log button, the log drawer having closed.
    await click(lifted()[0]!.querySelector<HTMLElement>("button")!);
    expect(lifted()).toEqual([]);
    expect(document.activeElement).toBe(logButton());

    await click(logButton());
    await click(discardName!);
    expect(lifted()[0]!.getAttribute("aria-label")).toBe(cardName(discarded));
    expect(face()).toBe(fromSheet);
  });

  it("Escape closes it, and a tap elsewhere does too", async () => {
    await setUp();
    await click(logButton());
    await click(logCards()[0]!);
    expect(lifted()).toHaveLength(1);
    await escape();
    expect(lifted()).toEqual([]);
    expect(document.activeElement).toBe(logButton());

    await click(logButton());
    await click(logCards()[0]!);
    await act(async () => found('[data-testid="map-area"]').dispatchEvent(new Event("pointerdown", { bubbles: true })));
    expect(lifted()).toEqual([]);
  });

  it("a plain line, as a page may still give, is drawn as its words", async () => {
    await show(quietWith([]), ["The game began."]);
    expect(logLines().map((li) => li.textContent)).toEqual(["The game began."]);
    expect(logCards()).toEqual([]);
  });
});
