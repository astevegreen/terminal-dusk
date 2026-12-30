// @vitest-environment happy-dom
// A revealed hand on the game screen (#886): the panel opens in the middle with the rival's cards, holds the move until it
// is closed, each card opens whole; the eye on the rival's hand count then lists the cards seen; the other side's notice
// says "SAE has seen your hand" and the hand strip glows for that beat.
import type { GameEvent } from "@terminal-dusk/engine";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testScreen } from "../../test/screen.ts";
import type { SeenHand } from "../seenHands.ts";
import { moved, placed, press, quiet, readers, screenAt, speedAt, tap, wait, yesNo } from "./test/moveFixture.tsx";

const { screen: page, render } = testScreen();
const { line } = readers(page);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const shownToMe = (cards: string[]): GameEvent => ({
  kind: "handRevealed",
  visibility: "lio",
  side: "sae",
  cards,
  publicForm: { kind: "handRevealedHidden", visibility: "public", side: "sae", cards: cards.length },
});
const sawMine: GameEvent = { kind: "handRevealedHidden", visibility: "public", side: "lio", cards: 3 };
const panel = (): HTMLElement | null => page.querySelector('[data-testid="reveal-panel"]');
const rowCards = (): string[] =>
  [...page.querySelectorAll<HTMLElement>(".reveal-card")].map((el) => el.dataset["card"] ?? "");
const TECH_STEPS = [
  { name: "Networks and Orbit", cost: 1 },
  { name: "AI", cost: 2 },
];
const SEEN: SeenHand[] = [{ seq: 1, side: "sae", cards: ["t7", "t8"], era: "era-1", turn: 3 }];

/** The screen at Normal, shown the quiet frame and then a move with `events`. */
async function played(events: GameEvent[], seen: SeenHand[] = []): Promise<void> {
  const settings = speedAt("normal");
  const start = quiet();
  await render(screenAt(settings, start, { seenHands: seen }));
  await render(screenAt(settings, moved(start, events, yesNo), { seenHands: seen }));
}

describe("a hand shown to the viewer (#886)", () => {
  it("opens a panel with the rival's cards in order, and keeps the move waiting however long it stays", async () => {
    await played([shownToMe(["t7", "t9"]), placed("sae", "e2")]);
    expect(panel()).not.toBeNull();
    expect(rowCards()).toEqual(["t7", "t9"]);
    await wait(60_000);
    expect(panel()).not.toBeNull();
    expect(line()).toContain("hand was shown to you");
  });

  it("closes with Close, then the move goes on to its next event", async () => {
    await played([shownToMe(["t7"]), placed("sae", "e2")]);
    await tap(page.querySelector('[data-testid="reveal-close"]'));
    expect(panel()).toBeNull();
    expect(line()).toBe("SAE placed 1 influence in Dunmoor for 1 point.");
  });

  it("opens each card whole when tapped, and Escape closes the card first and the panel next", async () => {
    await played([shownToMe(["t7", "t8"])]);
    await tap(page.querySelector('.reveal-card[data-card="t8"]'));
    expect(page.querySelector(".reveal-open .hand-card-name")?.textContent).toBe("Test card 8");
    await press("Escape");
    expect(panel()).not.toBeNull();
    expect(page.querySelector(".reveal-open")).toBeNull();
    await press("Escape");
    expect(panel()).toBeNull();
  });

  it("is not skipped by a tap elsewhere or by Escape in the move", async () => {
    await played([shownToMe(["t7"])]);
    await tap(page.querySelector('[data-testid="map-area"]'));
    await wait(10);
    expect(panel()).not.toBeNull();
  });

  it("shows no eye before any hand was seen, and the eye lists the cards seen with when, once the move is over", async () => {
    await played([placed("sae", "e2")]);
    expect(page.querySelector('[data-testid="seen-eye"]')).toBeNull();
    await wait(5000);
    await played([shownToMe(["t7", "t8"])], SEEN);
    await tap(page.querySelector('[data-testid="reveal-close"]'));
    await wait(5000);
    await tap(page.querySelector('[data-testid="seen-eye"]'));
    const sheet = page.querySelector<HTMLElement>('[data-pile="rivalHand"]');
    expect(sheet?.hidden).toBe(false);
    expect(sheet?.textContent).toContain("Cards you saw in SAE's hand");
    expect(sheet?.textContent).toContain("Era 1, turn 3");
    expect(sheet?.textContent).toContain("Test card 7");
    expect(sheet?.textContent).not.toContain("Test card 9");
  });

  it("tells the other side's viewer 'SAE has seen your hand' and glows the hand strip for that beat only", async () => {
    await played([sawMine, placed("sae", "e2")]);
    expect(line()).toBe("SAE has seen your hand.");
    expect(page.querySelector('[data-testid="hand"]')?.getAttribute("data-seen")).toBe("true");
    expect(panel()).toBeNull();
    await wait(700);
    expect(line()).toBe("SAE placed 1 influence in Dunmoor for 1 point.");
    expect(page.querySelector('[data-testid="hand"]')?.getAttribute("data-seen")).toBeNull();
  });

  it("leaves the panel open when Escape closes the menu opened over it, and closes it on the next Escape", async () => {
    await played([shownToMe(["t7"])]);
    await tap(page.querySelector(".game-menu-button"));
    expect(page.querySelector<HTMLElement>(".game-menu-body")?.hidden).toBe(false);
    await press("Escape");
    expect(page.querySelector<HTMLElement>(".game-menu-body")?.hidden).toBe(true);
    expect(panel()).not.toBeNull();
    await press("Escape");
    expect(panel()).toBeNull();
  });

  it.each([
    ["a tech race panel", ".tech-button", ".tech-panel"],
    ["a number deck's list", '[data-testid="deck-lio"]', ".deck-sheet"],
    ["an explain panel", ".explain-button", ".explain-panel"],
  ])("leaves the panel open when Escape closes %s opened over it", async (_what, button, over) => {
    const base = quiet();
    const map = { ...base.view.public.map!, techRace: { steps: TECH_STEPS, success: 4, escalateAt: 3 } };
    const techRace = { marker: 0, attempted: [], reached: [], bonus: [] };
    const start = { ...base, view: { ...base.view, public: { ...base.view.public, map, techRace } } };
    const settings = speedAt("normal");
    await render(screenAt(settings, start));
    await render(screenAt(settings, moved(start, [shownToMe(["t7"])], yesNo)));
    await tap(page.querySelector(button));
    expect(page.querySelector(over)).not.toBeNull();
    await press("Escape");
    expect(page.querySelector(over)).toBeNull();
    expect(panel()).not.toBeNull();
    await press("Escape");
    expect(panel()).toBeNull();
  });

  it("lists a hand seen with no cards as an empty hand under its heading, not as no hands seen", async () => {
    await played([shownToMe([])], [{ seq: 1, side: "sae", cards: [], era: "era-1", turn: 3 }]);
    await tap(page.querySelector('[data-testid="reveal-close"]'));
    await wait(5000);
    await tap(page.querySelector('[data-testid="seen-eye"]'));
    const sheet = page.querySelector<HTMLElement>('[data-pile="rivalHand"]');
    expect(sheet?.textContent).toContain("Era 1, turn 3");
    expect(sheet?.textContent).toContain("No cards");
    expect(sheet?.textContent).not.toContain("seen no cards");
  });
});
