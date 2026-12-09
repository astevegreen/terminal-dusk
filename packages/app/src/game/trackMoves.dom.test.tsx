// @vitest-environment happy-dom
// The score track and Escalation move when their events play (#889, step 5 of #883): scoreChanged slides the marker with
// "+2 LIO" beside it, and during an era's scoring each region's swing shows too; escalationChanged fills or empties one
// step at a time with a pulse; escalationCrisis puts up a banner that waits for a tap. All of it comes from the beat's
// event, never from two states: a jump shows the new values and starts nothing. At Instant and with reduced motion the
// new values show at once (reduced motion with a steady highlight).
import type { GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testScreen } from "../test/screen.ts";
import {
  moved,
  press,
  quiet,
  reducedMotion,
  screenAt,
  speedAt,
  tap,
  wait,
  yesNo,
} from "./movePlayer/test/moveFixture.tsx";
import { scored } from "./test/scoringFixture.ts";

const { screen: page, render } = testScreen();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** The quiet frame with the score at `score` and Escalation at `escalation`. */
function at(score: number, escalation: number, base: Frame = quiet()): Frame {
  return { ...base, view: { ...base.view, public: { ...base.view.public, score, escalation } } };
}

const score = (from: number, to: number): GameEvent => ({ kind: "scoreChanged", visibility: "public", from, to });
const esc = (from: number, to: number): GameEvent => ({ kind: "escalationChanged", visibility: "public", from, to });
const crisis: GameEvent = { kind: "escalationCrisis", visibility: "public", side: "sae", value: 4 };

const marker = (): HTMLElement | null => page.querySelector(".track-marker");
const swing = (): string | null => page.querySelector(".track-swing")?.textContent ?? null;
const left = (): number => Number.parseFloat(marker()!.style.left);
const segments = (): HTMLElement[] => [...page.querySelectorAll<HTMLElement>(".esc-segment")];
const lit = (): number => segments().filter((s) => s.dataset["on"] === "true").length;
const moving = (dir: string): number => segments().filter((s) => s.dataset["move"] === dir).length;
const banner = (): HTMLElement | null => page.querySelector('[data-testid="crisis-banner"]');
const beatLine = (): string | null => page.querySelector('[data-testid="beat-line"]')?.textContent ?? null;

/** The screen on `start`, then the frame whose events are `events` (and whose state is `end`), at Normal speed. */
async function plays(start: Frame, events: GameEvent[], end: Frame): Promise<void> {
  const settings = speedAt("normal");
  await render(screenAt(settings, start));
  await render(screenAt(settings, { ...moved(start, events), view: end.view }));
}

describe("the score track's marker", () => {
  it("slides from the event's old place with +2 LIO beside it, while its beat plays", async () => {
    const start = at(0, 2);
    await plays(start, [score(0, -2)], at(-2, 2));
    // The screen still holds the frame before, but the event says where the marker goes.
    expect(left()).toBeCloseTo(45, 3);
    expect(marker()?.dataset["slide"]).toBeDefined();
    expect(marker()?.style.getPropertyValue("--from")).toBe("50%");
    expect(swing()).toBe("+2 LIO");
    await wait(2000);
    expect(marker()?.dataset["slide"]).toBeUndefined();
    expect(swing()).toBeNull();
    expect(left()).toBeCloseTo(45, 3);
  });

  it("draws a new marker for each slide in a row, so each one's animation starts again", async () => {
    await plays(at(0, 2), [score(0, -2), score(-2, -5)], at(-5, 2));
    const first = marker();
    expect(swing()).toBe("+2 LIO");
    await wait(800);
    expect(swing()).toBe("+3 LIO");
    expect(marker()).not.toBe(first);
    expect(marker()?.style.getPropertyValue("--from")).toBe("45%");
  });

  it("names SAE when the score moves its way", async () => {
    await plays(at(0, 2), [score(0, 3)], at(3, 2));
    expect(swing()).toBe("+3 SAE");
  });

  it("takes no room in the strip: the swing lies over the label", async () => {
    await plays(at(0, 2), [score(0, -2)], at(-2, 2));
    expect(page.querySelector(".track-swing")?.getAttribute("aria-hidden")).toBe("true");
    expect(page.querySelector(".track-score .sr-only")).not.toBeNull();
  });

  it("starts nothing when a frame simply shows a new score, as a replay's jump does", async () => {
    await render(screenAt(null, at(0, 2)));
    await render(screenAt(null, at(5, 2)));
    expect(marker()?.dataset["slide"]).toBeUndefined();
    expect(swing()).toBeNull();
    expect(left()).toBeCloseTo(62.5, 3);
  });

  it("shows the new place at once, with nothing moving, at Instant", async () => {
    const settings = speedAt("instant");
    const start = at(0, 2);
    await render(screenAt(settings, start));
    await render(screenAt(settings, { ...moved(start, [score(0, -2)]), view: at(-2, 2).view }));
    expect(left()).toBeCloseTo(45, 3);
    expect(beatLine()).toBeNull();
    expect(marker()?.dataset["slide"]).toBeUndefined();
    expect(swing()).toBeNull();
  });

  it("shows the new place at once with reduced motion, the marker kept highlighted", async () => {
    reducedMotion(true);
    await plays(at(0, 2), [score(0, -2)], at(-2, 2));
    expect(beatLine()).toBeNull();
    expect(left()).toBeCloseTo(45, 3);
    expect(marker()?.dataset["slide"]).toBeUndefined();
    expect(marker()?.dataset["changed"]).toBe("true");
  });

  it("is not highlighted when the frame's events did not move the score", async () => {
    reducedMotion(true);
    await plays(at(0, 2), [], at(0, 2));
    expect(marker()?.dataset["changed"]).toBeUndefined();
  });
});

describe("the score track during an era's scoring", () => {
  it("shows each region's swing on the track while its card is up, and nothing after", async () => {
    const start = at(0, 2);
    await render(screenAt(null, start));
    await render(screenAt(null, scored(start, null, { score: -4 })));
    expect(page.querySelector('[data-testid="scoring-card"]')).not.toBeNull();
    expect(swing()).toBe("+4 LIO");
    // The region header steps aside during the walk (#785), so the card says the swing too, after its sentence.
    const onCard = page.querySelector('[data-testid="scoring-swing"]');
    expect(onCard?.textContent).toBe("+4 LIO");
    expect(page.querySelector(".scoring-move")?.textContent).toContain("The score track moves from even to LIO 4.");
    expect(marker()?.dataset["slide"]).toBeDefined();
    expect(marker()?.style.getPropertyValue("--from")).toBe("50%");
    expect(left()).toBeCloseTo(40, 3);
    const next = [...page.querySelectorAll("button")].find((b) => b.textContent === "Show the total");
    await tap(next ?? null);
    expect(swing()).toBeNull();
    expect(page.querySelector('[data-testid="scoring-swing"]')).toBeNull();
    expect(marker()?.dataset["slide"]).toBeUndefined();
    expect(left()).toBeCloseTo(40, 3);
  });
});

describe("Escalation", () => {
  it("fills one step at a time with a pulse, while its beat plays", async () => {
    await plays(at(0, 2), [esc(2, 4)], at(0, 4));
    expect(lit()).toBe(5);
    expect(moving("up")).toBe(2);
    expect(segments()[3]?.style.animationDelay).toBe("150ms");
    expect(segments()[4]?.style.animationDelay).toBe("300ms");
    expect(page.querySelector(".esc-segments")?.getAttribute("data-pulse")).not.toBeNull();
    await wait(2000);
    expect(moving("up")).toBe(0);
    expect(page.querySelector(".esc-segments")?.getAttribute("data-pulse")).toBeNull();
    expect(lit()).toBe(5);
  });

  it("empties one step at a time, the top step first", async () => {
    await plays(at(0, 6), [esc(6, 3)], at(0, 3));
    expect(lit()).toBe(4);
    expect(moving("down")).toBe(3);
    expect(segments()[6]?.style.animationDelay).toBe("150ms");
    expect(segments()[4]?.style.animationDelay).toBe("450ms");
  });

  it("starts nothing when a frame simply shows a new level", async () => {
    await render(screenAt(null, at(0, 2)));
    await render(screenAt(null, at(0, 5)));
    expect(lit()).toBe(6);
    expect(moving("up")).toBe(0);
    expect(page.querySelector(".esc-segments")?.getAttribute("data-pulse")).toBeNull();
  });

  it("shows the new level at once at Instant, and with reduced motion with a steady highlight", async () => {
    const settings = speedAt("instant");
    const start = at(0, 2);
    await render(screenAt(settings, start));
    await render(screenAt(settings, { ...moved(start, [esc(2, 4)]), view: at(0, 4).view }));
    expect(lit()).toBe(5);
    expect(moving("up")).toBe(0);
    reducedMotion(true);
    await plays(at(0, 2), [esc(2, 4)], at(0, 4));
    expect(beatLine()).toBeNull();
    expect(lit()).toBe(5);
    expect(page.querySelector(".esc-segments")?.getAttribute("data-changed")).toBe("true");
  });
});

describe("the Escalation crisis banner", () => {
  it("shows in the middle, says who draws what, and waits for a tap however long it takes", async () => {
    await plays(at(0, 6), [crisis], at(0, 3));
    expect(banner()).not.toBeNull();
    expect(banner()!.textContent).toContain("SAE draws 4");
    await wait(60000);
    expect(banner()).not.toBeNull();
    expect(beatLine()).not.toBeNull();
    await tap(banner());
    await wait(10);
    expect(banner()).toBeNull();
    expect(beatLine()).toBeNull();
  });

  it("goes on to the next beat of the move on a tap, not to the end", async () => {
    await plays(at(0, 6), [crisis, esc(6, 3)], at(0, 3));
    await tap(banner());
    await wait(10);
    expect(banner()).toBeNull();
    expect(beatLine()).toContain("Escalation falls to 3");
    expect(lit()).toBe(4);
  });

  it("hands the keyboard back when tapped: to where it was while the move plays on, to the decision as it ends", async () => {
    const start = at(0, 6);
    const settings = speedAt("normal");
    await render(screenAt(settings, start));
    const menu = page.querySelector<HTMLElement>(".game-menu-button")!;
    menu.focus();
    await render(screenAt(settings, { ...moved(start, [crisis, esc(6, 3)], yesNo), view: at(0, 3).view }));
    expect(document.activeElement).toBe(banner());
    await tap(banner());
    await wait(10);
    expect(banner()).toBeNull();
    expect(document.activeElement).toBe(menu);
    await wait(1000);
    expect(beatLine()).toBeNull();
    expect(document.activeElement?.closest('[data-testid="decision"]')).not.toBeNull();
  });

  it("is passed by Skip and by Escape, which jump to the end of the move", async () => {
    await plays(at(0, 6), [crisis], at(0, 3));
    await press("Escape");
    expect(banner()).toBeNull();
    expect(beatLine()).toBeNull();
  });

  it("does not fight a revealed hand's panel (#886): a tap, Skip and Escape each pass one held beat and stop at the next", async () => {
    const shown: GameEvent = {
      kind: "handRevealed",
      visibility: "lio",
      side: "sae",
      cards: ["t7"],
      publicForm: { kind: "handRevealedHidden", visibility: "public", side: "sae", cards: 1 },
    };
    const panel = (): HTMLElement | null => page.querySelector('[data-testid="reveal-panel"]');
    // A tap on the banner goes on to the hand's panel, which holds in its turn.
    await plays(at(0, 6), [crisis, shown], at(0, 6));
    expect(banner()).not.toBeNull();
    expect(panel()).toBeNull();
    await tap(banner());
    await wait(10);
    expect(banner()).toBeNull();
    expect(panel()).not.toBeNull();
    // Escape on the banner jumps to the end of the move, which stops at the hand shown to the player (once).
    await render(screenAt(null, quiet()));
    await plays(at(0, 6), [crisis, shown], at(0, 6));
    await press("Escape");
    expect(banner()).toBeNull();
    expect(panel()).not.toBeNull();
    // Escape in the panel closes it, and nothing is left to hold.
    await press("Escape");
    expect(panel()).toBeNull();
    expect(beatLine()).toBeNull();
  });

  it("does not show at Instant", async () => {
    const settings = speedAt("instant");
    const start = at(0, 6);
    await render(screenAt(settings, start));
    await render(screenAt(settings, { ...moved(start, [crisis]), view: at(0, 3).view }));
    expect(banner()).toBeNull();
  });
});
