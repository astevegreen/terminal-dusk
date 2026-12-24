// @vitest-environment happy-dom
// The tech race track in the status strip (#882): it shows on a map with a tech race, reads "Tech LIO +1" on a phone and
// "LIO holds Networks and Orbit" on a large screen, opens a panel of the four steps on a tap, closes it on Escape with the
// keyboard back on the track, and the Details drawer lists the race too. The marker moves, or shakes with the draw shown,
// while the move player plays the attempt's event, and shows the new place at once at Instant or with reduced motion.
import type { GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { testScreen } from "../test/screen.ts";
import { moved, press, quiet, reducedMotion, screenAt, speedAt, tap, wait } from "./movePlayer/test/moveFixture.tsx";

const { screen: page, render } = testScreen();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const STEPS = [
  { name: "Networks and Orbit", cost: 1 },
  { name: "AI", cost: 2 },
  { name: "Hypersonics", cost: 3 },
  { name: "Quantum Computing", cost: 4 },
];

/** The quiet frame with a tech race of `steps`, the marker at `marker`. */
function raceAt(marker: number, base: Frame = quiet(), steps = STEPS): Frame {
  const pub = base.view.public;
  const map = { ...pub.map!, techRace: { steps, success: 4, escalateAt: 3 } };
  const techRace = { marker, attempted: [], reached: [], bonus: [] };
  return { ...base, view: { ...base.view, public: { ...pub, map, techRace } } };
}

const attempt = (from: number, to: number, draw: number): GameEvent => ({
  kind: "techRaceAttempted",
  visibility: "public",
  side: "sae",
  card: "s2",
  points: 1,
  cost: 1,
  draw,
  bonus: 0,
  from,
  to,
  first: false,
});

const track = (): HTMLElement | null => page.querySelector('[data-testid="tech-track"]');
const marker = (): HTMLElement | null => page.querySelector(".tech-marker");
const trackButton = (): HTMLButtonElement | null => page.querySelector(".tech-button");
const panel = (): HTMLElement | null => page.querySelector(".tech-panel");
const text = (selector: string): string => page.querySelector(selector)?.textContent ?? "";

describe("the tech race track in the strip", () => {
  it("shows beside the score track on a map with a tech race, with both a short and a long label", async () => {
    await render(screenAt(null, raceAt(-1)));
    expect(track()).not.toBeNull();
    expect(track()!.previousElementSibling?.className).toBe("track-score");
    expect(text(".tech-label .strip-short")).toBe("Tech LIO +1");
    expect(text(".tech-label .strip-long")).toBe("LIO holds Networks and Orbit");
  });

  it("draws nothing on a map with no tech race", async () => {
    await render(screenAt(null, quiet()));
    expect(track()).toBeNull();
  });

  it("puts the marker in the colour of the side it favours, LIO's end at the left", async () => {
    await render(screenAt(null, raceAt(-4)));
    expect(marker()?.dataset["side"]).toBe("lio");
    expect(marker()?.style.left).toBe("0%");
    await render(screenAt(null, raceAt(4)));
    expect(marker()?.dataset["side"]).toBe("sae");
    expect(Number.parseFloat(marker()!.style.left)).toBeCloseTo((8 / 9) * 100, 3);
    await render(screenAt(null, raceAt(0)));
    expect(marker()?.dataset["side"]).toBe("even");
  });

  it("is one button of at least a tap's size, named for a screen reader, with a stable test id for the coach", async () => {
    await render(screenAt(null, raceAt(2)));
    expect(trackButton()?.getAttribute("aria-label")).toContain("SAE is 2 ahead and holds Networks and Orbit and AI");
    expect(track()?.getAttribute("data-testid")).toBe("tech-track");
  });
});

describe("the panel of steps", () => {
  it("opens on a tap with the four steps, their costs, powers and holders, and closes on Escape with the focus back", async () => {
    await render(screenAt(null, raceAt(-2)));
    expect(panel()).toBeNull();
    await tap(trackButton());
    expect(panel()).not.toBeNull();
    expect(trackButton()?.getAttribute("aria-expanded")).toBe("true");
    const steps = [...panel()!.querySelectorAll(".tech-step")].map((li) => li.textContent);
    expect(steps).toHaveLength(4);
    expect(steps[0]).toContain("1. Networks and Orbit, cost 1: LIO holds it");
    expect(steps[0]).toContain("+1 to the side's total in each realignment it starts");
    expect(steps[1]).toContain("2. AI, cost 2: LIO holds it");
    expect(steps[2]).toContain("3. Hypersonics, cost 3: nobody holds it");
    expect(steps[3]).toContain("4. Quantum Computing, cost 4: nobody holds it");
    trackButton()!.focus();
    await press("Escape");
    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(trackButton());
  });

  it("shows each step's power by its place on the track, so a renamed step keeps the power the engine applies", async () => {
    const renamed = STEPS.map((step, i) => ({ ...step, name: `Track step ${i + 1}` }));
    await render(screenAt(null, raceAt(0, quiet(), renamed)));
    await tap(trackButton());
    const powers = [...panel()!.querySelectorAll(".tech-step")].map(
      (li) => li.querySelector(".tech-step-power")?.textContent,
    );
    expect(powers[0]).toBe("+1 to the side's total in each realignment it starts");
    expect(powers[1]).toBe("+1 to the result of each of the side's interventions");
    expect(powers[2]).toContain("One extra card play at the end of each turn");
    expect(powers[3]).toContain("The rival picks its lead card first");
  });

  it("says how a side tries for a step and what being ahead gives it (tap to explain, 24 Dec 2026)", async () => {
    await render(screenAt(null, raceAt(1)));
    await tap(trackButton());
    expect(panel()!.textContent).toContain("Each side has one try a turn, paid with a card.");
    expect(panel()!.textContent).toContain("The side ahead holds the marker's step and every step below it.");
  });

  it("closes on a tap outside it, and with its own Close button", async () => {
    await render(screenAt(null, raceAt(1)));
    await tap(trackButton());
    await tap(page.querySelector(".tech-close"));
    expect(panel()).toBeNull();
    await tap(trackButton());
    expect(panel()).not.toBeNull();
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await wait(0);
    expect(panel()).toBeNull();
  });

  it("closes when the menu or a drawer opens (one thing open at a time)", async () => {
    await render(screenAt(null, raceAt(1)));
    await tap(trackButton());
    await tap(page.querySelector(".game-menu-button"));
    expect(panel()).toBeNull();
  });
});

describe("the Details drawer", () => {
  it("lists the tech race too, with the same steps", async () => {
    await render(screenAt(null, raceAt(3)));
    const section = page.querySelector('[data-testid="tech-race-details"]');
    expect(section?.textContent).toContain("3. Hypersonics, cost 3: SAE holds it");
    expect(section?.textContent).toContain("4. Quantum Computing, cost 4: nobody holds it");
    expect(section?.querySelectorAll(".tech-step")).toHaveLength(4);
  });
});

describe("the marker while an attempt's event plays", () => {
  /** The screen on `from`, then the frame whose events are the attempt, at Normal speed. */
  async function attemptPlays(from: number, to: number, draw: number): Promise<void> {
    const settings = speedAt("normal");
    const start = raceAt(from);
    await render(screenAt(settings, start));
    await render(screenAt(settings, raceAt(to, moved(start, [attempt(from, to, draw)]))));
  }

  it("slides to the new place when the attempt succeeds, as its beat starts", async () => {
    await attemptPlays(0, 1, 5);
    // The screen still holds the frame before, but the event says where the marker goes.
    expect(marker()?.dataset["side"]).toBe("sae");
    expect(Number.parseFloat(marker()!.style.left)).toBeCloseTo((5 / 9) * 100, 3);
    expect(marker()?.dataset["failed"]).toBeUndefined();
    // The slide starts from the event's old place (parity, the fifth of nine) and only while this beat plays.
    expect(marker()?.dataset["slide"]).toBeDefined();
    expect(marker()?.style.getPropertyValue("--from")).toBe(`${(4 / 9) * 100}%`);
    // The number drawn shows over the label too, taking no more room than the label's own words.
    expect(text(".tech-draw")).toBe("Drew 5");
    await wait(2000);
    expect(page.querySelector(".tech-draw")).toBeNull();
    expect(marker()?.dataset["slide"]).toBeUndefined();
    expect(Number.parseFloat(marker()!.style.left)).toBeCloseTo((5 / 9) * 100, 3);
  });

  it("starts no slide when a frame simply shows a new place, as a replay's jump does", async () => {
    await render(screenAt(null, raceAt(0)));
    await render(screenAt(null, raceAt(3)));
    expect(marker()?.dataset["slide"]).toBeUndefined();
    expect(marker()?.dataset["failed"]).toBeUndefined();
  });

  it("keeps the marker at its new place through the beats that follow the attempt in the same move", async () => {
    const settings = speedAt("normal");
    const start = raceAt(2);
    await render(screenAt(settings, start));
    const rise: GameEvent = { kind: "escalationChanged", visibility: "public", from: 2, to: 3 };
    await render(screenAt(settings, raceAt(3, moved(start, [attempt(2, 3, 5), rise]))));
    const place = (): number => Number.parseFloat(marker()!.style.left);
    expect(place()).toBeCloseTo((7 / 9) * 100, 3);
    // The next beat is Escalation's rise: the screen still holds the old frame, but the marker stays where it went.
    await wait(700);
    expect(page.querySelector('[data-testid="beat-line"]')?.textContent).toContain("scalation");
    expect(place()).toBeCloseTo((7 / 9) * 100, 3);
    await wait(2000);
    expect(place()).toBeCloseTo((7 / 9) * 100, 3);
  });

  it("shakes the marker and shows the number drawn when the attempt fails", async () => {
    await attemptPlays(0, 0, 3);
    expect(marker()?.dataset["failed"]).toBeDefined();
    expect(text(".tech-draw")).toBe("Drew 3");
    expect(Number.parseFloat(marker()!.style.left)).toBeCloseTo((4 / 9) * 100, 3);
    await wait(2000);
    expect(marker()?.dataset["failed"]).toBeUndefined();
    expect(page.querySelector(".tech-draw")).toBeNull();
  });

  it("shows the new place at once, with no beat to move it, at Instant", async () => {
    const settings = speedAt("instant");
    const start = raceAt(0);
    await render(screenAt(settings, start));
    await render(screenAt(settings, raceAt(1, moved(start, [attempt(0, 1, 5)]))));
    expect(Number.parseFloat(marker()!.style.left)).toBeCloseTo((5 / 9) * 100, 3);
    expect(page.querySelector('[data-testid="beat-line"]')).toBeNull();
  });

  it("shows the new place at once with reduced motion, the marker kept highlighted", async () => {
    reducedMotion(true);
    const settings = speedAt("normal");
    const start = raceAt(0);
    await render(screenAt(settings, start));
    await render(screenAt(settings, raceAt(1, moved(start, [attempt(0, 1, 5)]))));
    expect(marker()?.dataset["changed"]).toBe("true");
    expect(page.querySelector('[data-testid="beat-line"]')).toBeNull();
    expect(Number.parseFloat(marker()!.style.left)).toBeCloseTo((5 / 9) * 100, 3);
  });
});
