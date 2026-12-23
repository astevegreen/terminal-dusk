// @vitest-environment happy-dom
// The rival's move on its countries (#887) on the game screen: each placement shows its "+1" on its country in turn,
// the plaque ticks, the banner counts the points down, an intervention shows its draw before its result, and the
// countries the move touched stay outlined once it ends. The beats' timing is the move player's (movePlayer.dom.test).
import type { GameEvent } from "@terminal-dusk/engine";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testScreen } from "../../test/screen.ts";
import { moved, placed, quiet, readers, screenAt, speedAt, tap, wait, yesNo } from "./test/moveFixture.tsx";

const { screen: page, render } = testScreen();
const { lit } = readers(page);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const spent: GameEvent = { kind: "pointsSpent", visibility: "public", side: "sae", amount: 3 };
const after = [
  { country: "e2", lio: 0, sae: 1 },
  { country: "e1", lio: 1, sae: 3 },
];
const rises = (): string[] =>
  [...page.querySelectorAll<HTMLElement>(".dm-rise")].map((r) => {
    const country = r.closest<HTMLElement>(".dm-marker")?.dataset.country;
    return `${country}:${r.dataset.side}:${r.textContent}`;
  });
const numbers = (country: string): string[] => [
  page.querySelector(`[data-country="${country}"] .dm-lio`)?.textContent ?? "",
  page.querySelector(`[data-country="${country}"] .dm-sae`)?.textContent ?? "",
];
const countdown = (): string | null => page.querySelector('[data-testid="beat-points"]')?.textContent ?? null;

async function rivalMoves(events: GameEvent[], influence = after) {
  const start = quiet();
  const speed = speedAt("normal");
  await render(screenAt(speed, start));
  await render(screenAt(speed, moved(start, events, yesNo, influence)));
}

describe("a rival placement shows on its country (#887)", () => {
  it("raises a +1 in SAE's colour on each country in turn, and the plaque's number ticks", async () => {
    await rivalMoves([placed("sae", "e2"), placed("sae", "e1")]);
    expect(rises()).toEqual(["e2:sae:+1"]);
    expect(numbers("e2")).toEqual(["0", "1"]);
    expect(page.querySelector('[data-country="e2"]')?.getAttribute("data-ticked")).toBe("sae");
    // A country whose beat has not come keeps the numbers of the frame before the move.
    expect(numbers("e1")).toEqual(["1", "2"]);
    await wait(700);
    expect(rises()).toEqual(["e1:sae:+1"]);
    expect(numbers("e1")[1]).toBe("3");
  });

  it("two placements in one country, one frame each, tick its plaque again: the animation's copy changes", async () => {
    const start = quiet();
    const speed = speedAt("normal");
    await render(screenAt(speed, start));
    const one = moved(start, [placed("sae", "e2")], null, [{ country: "e2", lio: 0, sae: 1 }]);
    await render(screenAt(speed, one));
    const copy = (): string | null => page.querySelector('[data-country="e2"]')?.getAttribute("data-fx") ?? null;
    const firstCopy = copy();
    const two = moved(one, [placed("sae", "e2")], yesNo, [{ country: "e2", lio: 0, sae: 2 }]);
    await render(screenAt(speed, two));
    await wait(700);
    expect(numbers("e2")).toEqual(["0", "2"]);
    expect(copy()).not.toBe(firstCopy);
    expect(page.querySelector('[data-country="e2"]')?.getAttribute("data-ticked")).toBe("sae");
  });

  it("the countries it touched stay outlined when the move ends, until the player acts", async () => {
    await rivalMoves([placed("sae", "e2"), placed("sae", "e1")]);
    await wait(700);
    await wait(700);
    expect(page.querySelector('[data-testid="move-beat"]')).toBeNull();
    expect(rises()).toEqual([]);
    expect(lit().sort()).toEqual(["e1", "e2"]);
    await wait(5000);
    expect(lit().sort()).toEqual(["e1", "e2"]);
  });

  it("Skip shows the new numbers and the outlines with nothing rising", async () => {
    await rivalMoves([placed("sae", "e2"), placed("sae", "e1")]);
    await tap(page.querySelector('[data-testid="move-skip"]'));
    await wait(1);
    expect(rises()).toEqual([]);
    expect(numbers("e2")).toEqual(["0", "1"]);
    expect(lit().sort()).toEqual(["e1", "e2"]);
  });
});

describe("the banner counts the points down (#887)", () => {
  it("shows SAE's points and how many are left, beside the event's line", async () => {
    await rivalMoves([spent, placed("sae", "e2"), placed("sae", "e1")]);
    expect(countdown()).toBe("SAE: 3 points, 3 left");
    await wait(700);
    expect(countdown()).toBe("SAE: 3 points, 2 left");
    await wait(700);
    expect(countdown()).toBe("SAE: 3 points, 1 left");
    await wait(700);
    expect(countdown()).toBeNull();
  });
});

describe("an intervention shows its draw, then its result (#887)", () => {
  const intervened: GameEvent = {
    kind: "intervened",
    visibility: "public",
    side: "sae",
    country: "e2",
    stability: 2,
    points: 3,
    draw: 4,
    result: 3,
    removed: 0,
    added: 3,
  };

  it("shows the draw beside the country with the old numbers, and 280 ms later the new numbers rise", async () => {
    await rivalMoves([intervened], [{ country: "e2", lio: 0, sae: 3 }, after[1]!]);
    const chip = page.querySelector('[data-country="e2"] .dm-draw');
    expect(chip?.textContent).toBe("4");
    // The number alone is not enough to a screen reader: its name says what the number is (#1027).
    expect(chip?.getAttribute("aria-label")).toBe("Contingency draw 4");
    expect(chip?.getAttribute("aria-hidden")).toBeNull();
    expect(rises()).toEqual([]);
    expect(numbers("e2")).toEqual(["0", "0"]);
    await wait(280);
    expect(rises()).toEqual(["e2:sae:+3"]);
    expect(numbers("e2")).toEqual(["0", "3"]);
  });

  it("after a Contingency draw of its number, the country shows no chip: the draw card has shown it", async () => {
    const drawn = { kind: "contingencyDrawn", visibility: "public", deck: "world", value: 4 } as unknown as GameEvent;
    await rivalMoves([drawn, intervened], [{ country: "e2", lio: 0, sae: 3 }, after[1]!]);
    await wait(1750);
    expect(page.querySelector('[data-country="e2"] .dm-draw')).toBeNull();
    expect(rises()).toEqual(["e2:sae:+3"]);
  });

  it("after the draw card, an intervention with a tech step keeps only '+ 1 tech' on the country, and its result lands at once", async () => {
    const drawn = { kind: "contingencyDrawn", visibility: "public", deck: "world", value: 4 } as unknown as GameEvent;
    const withTech = { ...intervened, tech: 1 } as GameEvent;
    await rivalMoves([drawn, withTech], [{ country: "e2", lio: 0, sae: 3 }, after[1]!]);
    // The card's own beat first; then the country's, with no draw of its own to wait for.
    await wait(1750);
    const chip = page.querySelector('[data-country="e2"] .dm-draw');
    expect(chip?.textContent).toBe("+ 1 tech");
    expect(chip?.getAttribute("aria-label")).toBe("Plus 1 tech");
    expect(rises()).toEqual(["e2:sae:+3"]);
    expect(numbers("e2")).toEqual(["0", "3"]);
  });
});

describe("a realignment shows both totals, then the loser's loss and the control's sweep (#887)", () => {
  const realigned: GameEvent = {
    kind: "realigned",
    visibility: "public",
    side: "lio",
    country: "e1",
    totals: { lio: 5, sae: 3 },
    loser: "sae",
    removed: 2,
  };
  const outcome = [{ country: "e1", lio: 1, sae: 0 }];
  const marker = (): Element | null => page.querySelector('[data-country="e1"]');

  it("puts the totals beside the country at once, and on landing the marker carries the sweep from the old controller", async () => {
    await rivalMoves([realigned], outcome);
    expect(marker()?.querySelector(".dm-draw")?.textContent).toBe("LIO 5 v SAE 3");
    expect(marker()?.hasAttribute("data-sweep")).toBe(false);
    await wait(280);
    expect(marker()?.getAttribute("data-sweep")).toBe("true");
    expect(marker()?.getAttribute("data-from")).toBe("sae");
    expect(numbers("e1")).toEqual(["1", "0"]);
  });

  it("holds the same markup in the badge form, which the stylesheet's badge rules read, and drops it when the beat ends", async () => {
    await rivalMoves([realigned], outcome);
    page.querySelector(".dm-world")?.setAttribute("data-form", "badge");
    await wait(280);
    expect(page.querySelector('.dm-world[data-form="badge"]')).not.toBeNull();
    expect(marker()?.getAttribute("data-sweep")).toBe("true");
    expect(marker()?.querySelector(".dm-badge .dm-badge-n")).not.toBeNull();
    expect(marker()?.querySelector(".dm-draw")).not.toBeNull();
    // The player's own result, decided by a draw, stays about 2 seconds at Normal (owner, 23 Dec 2026).
    await wait(1600);
    expect(marker()?.querySelector(".dm-draw")?.textContent).toBe("LIO 5 v SAE 3");
    await wait(200);
    expect(marker()?.hasAttribute("data-sweep")).toBe(false);
    expect(marker()?.hasAttribute("data-from")).toBe(false);
    expect(marker()?.querySelector(".dm-draw")).toBeNull();
  });
});
