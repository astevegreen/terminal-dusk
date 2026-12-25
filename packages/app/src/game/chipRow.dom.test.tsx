// @vitest-environment happy-dom
// The one row of lasting chips in a stand-in page (#1106), which has no layout: each test gives the row its room and
// each chip 100 px. "+N more" says how many are out of the row, its list tells every change, and it closes on a second
// tap, Close, Escape, a tap outside, anything else that opens, a new decision, and when everything fits again.
import type { GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { acted, testScreen } from "../test/screen.ts";
import { MoveNotes } from "./lastingChips.tsx";
import { MoveBeat } from "./movePlayer/movePlaying.ts";
import type { MoveBeatValue } from "./movePlayer/movePlaying.ts";
import { onOpenCardAsked } from "./openCard.ts";
import { announceOpen } from "./openOne.ts";

const { screen: page, render } = testScreen();
const expires = { kind: "turnEnd", turn: 1 } as const;
const mod = { hook: "opsValue", side: "both", add: -1 } as const;

/** The dock's room and "+N more"'s width in px; every chip is 100. */
let room = 350;
let resized: (() => void)[] = [];
beforeEach(() => {
  [room, resized] = [350, []];
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this.matches(".lasting-dock")) return { width: room } as DOMRect;
    return { width: this.querySelector(".lasting-more") === null ? 100 : 50 } as DOMRect;
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(told: () => void) {
        resized.push(told);
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.restoreAllMocks();
});

const frameWith = (cards: string[], markers: string[] = [], decision: string | null = "d1"): Frame =>
  ({
    decision: decision === null ? null : { id: decision },
    view: {
      public: { modifiers: cards.map((source) => ({ source, mod, expires })), triggers: [], markers },
    },
  }) as unknown as Frame;
const FIVE = frameWith(["a", "b", "c", "d", "e"]);
const show = (frame: Frame, beat: GameEvent | null = null, panelsFor: string | null = null) =>
  render(
    <MoveBeat value={beat === null ? null : ({ events: [beat] } as unknown as MoveBeatValue)}>
      <MoveNotes frame={frame} label={(id) => id} panelsFor={panelsFor} />
      <button type="button">elsewhere</button>
    </MoveBeat>,
  );

const inRow = (): string[] =>
  [...page.querySelectorAll<HTMLElement>("li:not([data-out]) > .lasting-chip")].map((c) => c.textContent ?? "");
const more = (): HTMLElement => page.querySelector<HTMLElement>(".lasting-more")!;
const moreShows = (): boolean => more().closest<HTMLElement>("li")!.style.visibility !== "hidden";
const list = (): HTMLElement | null => page.querySelector(".lasting-list");
const open = async (): Promise<void> => {
  more().focus();
  await acted(() => more().click());
  expect(list()).not.toBeNull();
};
const key = (name: string) => acted(() => void document.dispatchEvent(new KeyboardEvent("keydown", { key: name })));

describe("the row of lasting chips", () => {
  it("shows no button while every chip fits", async () => {
    await show(frameWith(["a", "b", "c"]));
    expect(inRow()).toEqual(["a", "b", "c"]);
    expect(moreShows()).toBe(false);
  });

  it("keeps the last made in their order, and the button says how many are out, to a screen reader too", async () => {
    await show(FIVE);
    expect(inRow()).toEqual(["c", "d", "e"]);
    expect(more().textContent).toBe("+2 more");
    expect(more().getAttribute("aria-label")).toMatch(/^\+2 more lasting changes out of sight/);
    for (const el of page.querySelectorAll<HTMLElement>("li[data-out]")) expect(el.style.visibility).toBe("hidden");
  });

  it("brings the chip of a change that is ending into the row for its beat", async () => {
    await show(FIVE, { kind: "modifierEnded", visibility: "public", source: "a", mod });
    expect(inRow()).toEqual(["a", "d", "e"]);
    expect(page.querySelector('.lasting-chip[data-beat="fade"]')?.textContent).toBe("a");
    await show(FIVE);
    expect(inRow()).toEqual(["c", "d", "e"]);
  });

  it("measures again when the row's room changes", async () => {
    await show(FIVE);
    room = 260;
    await acted(() => resized.forEach((told) => told()));
    expect(inRow()).toEqual(["d", "e"]);
    expect(more().textContent).toBe("+3 more");
    room = 600;
    await acted(() => resized.forEach((told) => told()));
    expect(inRow()).toHaveLength(5);
    expect(moreShows()).toBe(false);
  });

  it("moves the keyboard from a chip that leaves the row to the button, and leaves it alone elsewhere", async () => {
    await show(FIVE);
    page.querySelector<HTMLElement>('.lasting-chip[data-card="c"]')!.focus();
    await show(frameWith(["a", "b", "c", "d", "e", "f"]));
    expect(document.activeElement).toBe(more());
    const elsewhere = [...page.querySelectorAll("button")].at(-1)!;
    elsewhere.focus();
    await show(FIVE);
    expect(document.activeElement).toBe(elsewhere);
  });
});

describe("the list behind the button", () => {
  it("is a dialog that does not hold the screen, and tells every change, with the card a marker came from", async () => {
    await show(frameWith(["a", "b", "c", "d"], ["union founded"]));
    await open();
    expect(list()!.tagName).toBe("DIALOG");
    expect(list()!.getAttribute("aria-modal")).toBeNull();
    expect(more().getAttribute("aria-expanded")).toBe("true");
    const entries = [...page.querySelectorAll(".lasting-entry")].map((e) => e.textContent);
    expect(entries).toEqual(["a", "b", "c", "d", "Union founded from e1-lio-001"]);
  });

  it("closes on a second tap", async () => {
    await show(FIVE);
    await open();
    await acted(() => more().click());
    expect(list()).toBeNull();
  });

  it.each([
    ["Close", () => acted(() => page.querySelector<HTMLElement>(".lasting-list-close")!.click())],
    ["Escape", () => key("Escape")],
  ])("closes on %s and gives the keyboard back to the button", async (_, how) => {
    await show(FIVE);
    await open();
    page.querySelector<HTMLElement>(".lasting-list-close")!.focus();
    await how();
    expect(list()).toBeNull();
    expect(document.activeElement).toBe(more());
  });

  it("closes on a tap outside, and when anything else opens", async () => {
    await show(FIVE);
    await open();
    await acted(() => void page.dispatchEvent(new Event("pointerdown", { bubbles: true })));
    expect(list()).toBeNull();
    await open();
    await acted(() => announceOpen(document, "country"));
    expect(list()).toBeNull();
  });

  it("closes on a new decision, and does not open again by itself", async () => {
    await show(FIVE);
    await open();
    await show(frameWith(["a", "b", "c", "d", "e"], [], "d2"));
    expect(list()).toBeNull();
    await show(FIVE);
    expect(list()).toBeNull();
  });

  it("closes for the decision behind an era's scoring, whose held frame has none of its own", async () => {
    const held = frameWith(["a", "b", "c", "d", "e"], [], null);
    await show(held);
    await open();
    await show(held, null, "d2");
    expect(list()).toBeNull();
  });

  it("closes when everything fits again, the keyboard on the row's last chip, and stays closed", async () => {
    await show(FIVE);
    await open();
    page.querySelector<HTMLElement>(".lasting-list-close")!.focus();
    await show(frameWith(["a", "b"]));
    expect(list()).toBeNull();
    expect(moreShows()).toBe(false);
    expect(document.activeElement?.textContent).toBe("b");
    await show(FIVE);
    expect(list()).toBeNull();
  });

  it("opens a change's card, and the keyboard comes back to the button when the card closes", async () => {
    await show(FIVE);
    await open();
    const asked: string[] = [];
    let back = (): void => {};
    const stop = onOpenCardAsked(document, (card, giveBack) => {
      asked.push(card);
      back = giveBack;
    });
    await acted(() => page.querySelector<HTMLElement>(".lasting-entry")!.click());
    stop();
    expect(asked).toEqual(["a"]);
    expect(list()).toBeNull();
    back();
    expect(document.activeElement).toBe(more());
  });
});
