// @vitest-environment happy-dom
// The three Contingency decks on the hand strip and a draw turning its card over (#888, step 4 of #883): the stacks with
// their cards left, the list a tap opens, the draw's beat (the card, its number, what it decided, held a beat and a half
// longer than another event's, the count dropping), a reshuffle on its stack, and Skip, Instant, reduced motion and a
// replay's jump, which start nothing.
import type { ContingencyDeck, DeckId, GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { announceOpen } from "../openOne.ts";
import { testScreen } from "../../test/screen.ts";
import { drawn, drawnInstead, reshuffled, tech as techAttempt } from "./test/deckFixture.ts";
import { receive, start, beatNow } from "./moveQueue.ts";
import {
  moved,
  placed,
  press,
  quiet,
  readers,
  reducedMotion,
  screenAt,
  speedAt,
  tap,
  wait,
  yesNo,
} from "./test/moveFixture.tsx";

const { screen: page, render } = testScreen();
const { line, skip } = readers(page);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const tech = (draw: number, from: number, to: number): GameEvent => techAttempt(draw, from, to, "sae");

/** `frame` with `deck` holding the cards `left`. */
function withLeft(frame: Frame, deck: DeckId, left: number[]): Frame {
  const pub = frame.view.public;
  const old: ContingencyDeck = pub.contingency[deck];
  const contingency = { ...pub.contingency, [deck]: { cards: old.cards, left } };
  return { ...frame, view: { ...frame.view, public: { ...pub, contingency } } };
}

const count = (deck: DeckId): string | null | undefined =>
  page.querySelector(`[data-testid="deck-count-${deck}"]`)?.textContent;
const card = (): HTMLElement | null => page.querySelector('[data-testid="deck-draw"]');
const text = (id: string): string | null | undefined => page.querySelector(`[data-testid="${id}"]`)?.textContent;

/** Normal speed, the quiet frame, then a move whose frame has `events` and the decks as `after` makes them. */
async function played(
  events: GameEvent[],
  after: (frame: Frame) => Frame = (f) => f,
  speed: "normal" | "instant" = "normal",
) {
  const settings = speedAt(speed);
  const first = quiet();
  await render(screenAt(settings, first));
  const next = after(moved(first, events, yesNo));
  await render(screenAt(settings, next));
  return next;
}

describe("the stacks on the hand strip", () => {
  it("shows LIO's, SAE's and the World deck, in that order, before the cards, each with its cards left", async () => {
    await render(screenAt(speedAt("instant"), withLeft(quiet(), "world", [2, 4, 6])));
    const stacks = [...page.querySelectorAll<HTMLElement>(".strip-deck")];
    expect(stacks.map((el) => el.dataset["deck"])).toEqual(["lio", "sae", "world"]);
    expect([count("lio"), count("sae"), count("world")]).toEqual(["6", "6", "3"]);
    const strip = page.querySelector('[data-testid="hand"]')!;
    expect(strip.firstElementChild?.classList.contains("strip-decks")).toBe(true);
    expect(stacks[2]?.getAttribute("aria-label")).toContain("World deck, 3 cards left");
  });

  it("lists the cards left and the cards drawn since the last shuffle when a stack is tapped", async () => {
    await render(screenAt(speedAt("instant"), withLeft(quiet(), "sae", [1, 3, 6])));
    await tap(page.querySelector('[data-testid="deck-sae"]'));
    expect(text("deck-left")).toBe("3 cards left: 1, 3, 6");
    expect(text("deck-drawn")).toBe("Drawn since the last shuffle: 2, 4, 5");
    expect(page.querySelector('[data-testid="deck-list"]')?.getAttribute("aria-label")).toBe("SAE Contingency deck");
  });

  it("closes the list on Escape, on Close and on a tap on another stack's button twice, but not on an Escape taken before", async () => {
    await render(screenAt(speedAt("instant"), quiet()));
    const open = (): Promise<void> => tap(page.querySelector('[data-testid="deck-lio"]'));
    await open();
    expect(page.querySelector('[data-testid="deck-list"]')).not.toBeNull();
    const taken = (event: KeyboardEvent): void => event.preventDefault();
    document.addEventListener("keydown", taken, true);
    await press("Escape");
    document.removeEventListener("keydown", taken, true);
    expect(page.querySelector('[data-testid="deck-list"]')).not.toBeNull();
    await press("Escape");
    expect(page.querySelector('[data-testid="deck-list"]')).toBeNull();
    await open();
    await tap(page.querySelector(".deck-close"));
    expect(page.querySelector('[data-testid="deck-list"]')).toBeNull();
    await open();
    await open();
    expect(page.querySelector('[data-testid="deck-list"]')).toBeNull();
  });

  it("closes the list on a tap outside it, but not on a tap on the stacks or the list itself", async () => {
    await render(screenAt(speedAt("instant"), quiet()));
    const list = (): Element | null => page.querySelector('[data-testid="deck-list"]');
    const pointerdown = async (on: Element | null): Promise<void> => {
      await act(() => {
        on?.dispatchEvent(new Event("pointerdown", { bubbles: true, cancelable: true }));
      });
    };
    await tap(page.querySelector('[data-testid="deck-lio"]'));
    await pointerdown(page.querySelector('[data-testid="deck-sae"]'));
    await pointerdown(list());
    expect(list()).not.toBeNull();
    await pointerdown(document.body);
    expect(list()).toBeNull();
  });

  it("closes the list when anything else on the screen opens, but not when it hears its own kind", async () => {
    await render(screenAt(speedAt("instant"), quiet()));
    const list = (): Element | null => page.querySelector('[data-testid="deck-list"]');
    await tap(page.querySelector('[data-testid="deck-lio"]'));
    await act(() => announceOpen(document, "decks"));
    expect(list()).not.toBeNull();
    await act(() => announceOpen(document, "panel"));
    expect(list()).toBeNull();
    await tap(page.querySelector('[data-testid="deck-lio"]'));
    await act(() => announceOpen(document, "card"));
    expect(list()).toBeNull();
  });

  it("switches the open list from one stack to another and keeps the keyboard's way back to the new stack", async () => {
    await render(screenAt(speedAt("instant"), quiet()));
    const title = (): string | null | undefined => page.querySelector(".deck-sheet-title")?.textContent;
    await tap(page.querySelector('[data-testid="deck-lio"]'));
    expect(title()).toBe("LIO Contingency deck");
    const world = page.querySelector<HTMLElement>('[data-testid="deck-world"]');
    await tap(world);
    expect(title()).toBe("World deck");
    expect(page.querySelectorAll('[data-testid="deck-list"]')).toHaveLength(1);
    expect(world?.getAttribute("aria-expanded")).toBe("true");
    expect(page.querySelector('[data-testid="deck-lio"]')?.getAttribute("aria-expanded")).toBe("false");
    await press("Escape");
    expect(page.querySelector('[data-testid="deck-list"]')).toBeNull();
    expect(document.activeElement).toBe(world);
  });

  it("puts the keyboard back on the stack's button when the list closes by Escape or by Close", async () => {
    await render(screenAt(speedAt("instant"), quiet()));
    const stack = page.querySelector<HTMLElement>('[data-testid="deck-world"]');
    await tap(stack);
    await press("Escape");
    expect(document.activeElement).toBe(stack);
    await tap(stack);
    const close = page.querySelector<HTMLElement>(".deck-close");
    close?.focus();
    await tap(close);
    expect(page.querySelector('[data-testid="deck-list"]')).toBeNull();
    expect(document.activeElement).toBe(stack);
  });
});

describe("a draw's beat", () => {
  const afterDraw = (frame: Frame): Frame => withLeft(frame, "lio", [1, 2, 3, 5, 6]);

  it("turns the card over with its number and what it decided, and drops the stack's count while the frame is held", async () => {
    await played([drawn("lio", 4), tech(4, 0, 1)], afterDraw);
    expect(card()?.getAttribute("data-deck")).toBe("lio");
    expect(text("deck-draw-number")).toBe("4");
    expect(text("deck-draw-decided")).toBe("the attempt succeeds");
    expect(count("lio")).toBe("5");
    expect(count("sae")).toBe("6");
    expect(line()).toBe("A contingency was drawn from the LIO Contingency deck: 4.");
  });

  it("holds longer than another event's beat, then lands: the card goes and the next event plays", async () => {
    await played([drawn("lio", 4), tech(4, 0, 1)], afterDraw);
    await wait(700);
    expect(card()).not.toBeNull();
    await wait(1049);
    expect(card()).not.toBeNull();
    await wait(2);
    expect(card()).toBeNull();
    expect(line()).toMatch(/tech race attempt with .+ draws 4/);
    expect(count("lio")).toBe("5");
  });

  it("shows no decision when the next event is not the draw's own, only the number", async () => {
    await played([drawn("world", 2), placed("sae", "e2")], (f) => withLeft(f, "world", [1, 3, 4, 5, 6]));
    expect(text("deck-draw-number")).toBe("2");
    expect(page.querySelector('[data-testid="deck-draw-decided"]')).toBeNull();
    expect(count("world")).toBe("5");
  });

  it("names the World deck and why when a draw from a rival's card took the place of its owner's deck (#923)", async () => {
    await played([drawnInstead(2, "lio"), placed("sae", "e2")], (f) => withLeft(f, "world", [1, 3, 4, 5, 6]));
    expect(card()?.getAttribute("data-deck")).toBe("world");
    expect(text("deck-draw-deck")).toBe("World deck");
    expect(text("deck-draw-why")).toBe("because SAE played LIO's card");
    expect(text("deck-draw-number")).toBe("2");
    expect(line()).toBe("A contingency was drawn from the World deck, because SAE played LIO's card: 2.");
  });

  it("shows a draw from the deck its card names as before: its deck, no reason (#923)", async () => {
    await played([drawn("lio", 4), tech(4, 0, 1)], afterDraw);
    expect(text("deck-draw-deck")).toBe("LIO Contingency deck");
    expect(page.querySelector('[data-testid="deck-draw-why"]')).toBeNull();
  });

  it("keeps the dropped count through the beats after the draw, and leaves the frame's own count at the end", async () => {
    await played([drawn("lio", 4), placed("sae", "e2")], afterDraw);
    await wait(1751);
    expect(line()).toContain("placed 1 influence");
    expect(count("lio")).toBe("5");
    await wait(700);
    expect(line()).toBeNull();
    expect(count("lio")).toBe("5");
  });

  it("shows a reshuffle on its stack and gives the deck its cards back, with nothing for the draw before it", async () => {
    const low = (): Frame => withLeft(quiet(), "sae", [1, 2, 3]);
    const settings = speedAt("normal");
    const first = low();
    await render(screenAt(settings, first));
    const next = withLeft(moved(first, [drawn("sae", 3), reshuffled("sae")], yesNo), "sae", [1, 2, 3, 4, 5, 6]);
    await render(screenAt(settings, next));
    expect(count("sae")).toBe("2");
    await wait(1751);
    expect(page.querySelector('[data-testid="deck-shuffle"]')).not.toBeNull();
    expect(card()).toBeNull();
    expect(count("sae")).toBe("6");
    expect(line()).toBe("SAE's Contingency deck was shuffled back together.");
    await wait(700);
    expect(page.querySelector('[data-testid="deck-shuffle"]')).toBeNull();
    expect(count("sae")).toBe("6");
  });
});

describe("what starts nothing", () => {
  const afterDraw = (frame: Frame): Frame => withLeft(frame, "lio", [1, 2, 3, 5, 6]);

  it("Skip shows the end at once: no card, the frame's own counts", async () => {
    await played([drawn("lio", 4), tech(4, 0, 1)], afterDraw);
    await tap(skip());
    await wait(1);
    expect(card()).toBeNull();
    expect(page.querySelector('[data-testid="deck-shuffle"]')).toBeNull();
    expect(count("lio")).toBe("5");
  });

  it("Instant shows no card, only the new count", async () => {
    await played([drawn("lio", 4), tech(4, 0, 1)], afterDraw, "instant");
    expect(card()).toBeNull();
    expect(count("lio")).toBe("5");
  });

  it("reduced motion shows no card, only the new count", async () => {
    reducedMotion(true);
    await played([drawn("lio", 4), tech(4, 0, 1)], afterDraw);
    expect(card()).toBeNull();
    expect(count("lio")).toBe("5");
  });

  it("a replay's jump plays no beat, so no card and no shuffle", () => {
    const options = { pace: "step", walks: false, instant: false } as const;
    const first = quiet();
    const jump = { ...moved(first, [drawn("lio", 4), reshuffled("lio")]), seq: first.seq + 5 };
    const state = receive(start(first), jump, options);
    expect(beatNow(state)).toBeUndefined();
    expect(state.shown).toBe(jump);
  });
});
