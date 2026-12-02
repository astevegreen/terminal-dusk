// @vitest-environment happy-dom
// The coach panel beside the piece the step explains (#781; docs/design/screen-layout.md, "Tutorial coach"): the ring
// on the named piece, the piece's name for a screen reader, and Skip and Next (owner's decision on #781: Next folds
// the panel to a "Coach" tab until the next step; Skip ends the coaching). The screen around it is a stand-in whose
// pieces have a phone's boxes, as happy-dom lays nothing out.
import { TUTORIAL_LESSONS } from "@terminal-dusk/host";
import type { TutorialPiece } from "@terminal-dusk/host";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeGame, setRect, setScreen } from "./test/fakeGame.ts";
import { TutorialCoach } from "./TutorialCoach.tsx";
import { NO_COACHING, type TutorialCoaching } from "./tutorialMatch.ts";

const lesson = TUTORIAL_LESSONS[0]!;
const map = {
  regions: [{ id: "europe", name: "Europe" }],
  countries: [{ id: "mexico", name: "Mexico" }],
} as unknown as Parameters<typeof TutorialCoach>[0]["map"];

let page: HTMLElement;
let game: HTMLElement;
let host: HTMLElement;
let root: Root;
const skip = vi.fn();

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  setScreen(844, 390);
  skip.mockClear();
  page = document.body.appendChild(document.createElement("main"));
  host = page.appendChild(document.createElement("div"));
  game = fakeGame(page);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
  vi.unstubAllGlobals();
});

const step = (piece: TutorialPiece | null, over: Partial<TutorialCoaching> = {}): TutorialCoaching => ({
  ...NO_COACHING,
  text: "Say",
  chapter: "One",
  style: "coach",
  piece,
  step: "0:0",
  ...over,
});

async function show(coaching: TutorialCoaching): Promise<void> {
  await act(async () => root.render(<TutorialCoach lesson={lesson} coaching={coaching} map={map} onSkip={skip} />));
}

const ring = (): HTMLElement => host.querySelector<HTMLElement>(".tutorial-ring")!;
const panel = (): HTMLElement => host.querySelector<HTMLElement>(".tutorial-coach")!;
const button = (name: string): HTMLButtonElement | undefined =>
  [...host.querySelectorAll("button")].find((b) => b.textContent === name && !b.closest("[hidden]"));
const press = async (name: string): Promise<void> => {
  await act(async () => {
    button(name)!.focus();
    button(name)!.click();
  });
};
/** The box an element's inline style gives it. */
const styled = (element: HTMLElement) => ({
  left: Number.parseFloat(element.style.left),
  top: Number.parseFloat(element.style.top),
  width: Number.parseFloat(element.style.width),
  height: Number.parseFloat(element.style.height),
});

describe("the ring on the piece a step explains (#781)", () => {
  it("keeps the panel on a screen turned upright while the browser's window is still wider than it", async () => {
    // A phone browser widens its window to hold whatever sticks out, such as a panel left where the wider screen had it.
    vi.stubGlobal("innerWidth", 576);
    setScreen(375, 667);
    await show(step(null));
    expect(styled(panel()).left + 300).toBeLessThanOrEqual(375);
  });

  it.each([
    ["hand", '[data-testid="hand"]', "your hand"],
    ["status", '[data-testid="status-bar"]', "the status strip"],
    ["banner", '[data-testid="prompt"]', "the question banner"],
    ["log", ".game-log-button", "the Log button"],
    [{ region: "europe" }, '[data-region="europe"]', "Europe"],
    [{ country: "mexico" }, '[data-country="mexico"]', "Mexico"],
  ] as const)("goes round %j, and the panel names it for a screen reader", async (piece, selector, name) => {
    await show(step(piece));
    const target = game.querySelector(selector)!.getBoundingClientRect();
    const around = styled(ring());
    expect(ring().hidden).toBe(false);
    expect(around.left).toBeLessThanOrEqual(target.left);
    expect(around.top).toBeLessThanOrEqual(target.top);
    expect(around.left + around.width).toBeGreaterThanOrEqual(Math.min(target.right, 844));
    expect(around.top + around.height).toBeGreaterThanOrEqual(Math.min(target.bottom, 390));
    expect(around.width).toBeLessThanOrEqual(target.width + 12);
    const status = host.querySelector('[role="status"][aria-label="Coach"]')!;
    expect(status.querySelector(".sr-only")!.textContent).toBe(`About: ${name}.`);
  });

  it("is decoration: hidden from a screen reader", async () => {
    await show(step("hand"));
    expect(ring().getAttribute("aria-hidden")).toBe("true");
    expect(ring().textContent).toBe("");
  });

  it("is not drawn for a step about no one piece, and the panel names none", async () => {
    await show(step(null));
    expect(ring().hidden).toBe(true);
    expect(panel().querySelector(".sr-only")).toBeNull();
  });

  it("is not drawn when the piece is not on screen: missing, off it, or under a bar", async () => {
    await show(step({ country: "narnia" }));
    expect(ring().hidden).toBe(true);
    const marker = game.querySelector('[data-country="mexico"]')!;
    setRect(marker, [-200, 180, 56, 44]);
    await show(step({ country: "mexico" }));
    expect(ring().hidden).toBe(true);
    setRect(marker, [160, 350, 56, 30]);
    await show(step({ country: "mexico" }, { step: "0:1" }));
    expect(ring().hidden).toBe(true);
  });

  it("finds a country and a region in the List, when the drawn map is not shown", async () => {
    game.querySelector(".dm-marker")!.remove();
    const list = document.createElement("div");
    list.innerHTML = '<section class="map-region" data-region="europe"><p data-country="mexico"></p></section>';
    setRect(list.querySelector("[data-country]")!, [200, 200, 200, 30]);
    game.append(list);
    await show(step({ country: "mexico" }));
    expect(ring().hidden).toBe(false);
    expect(styled(ring()).left).toBeLessThanOrEqual(200);
  });

  it("is hidden while something open lies over the piece", async () => {
    const drawer = document.createElement("div");
    drawer.setAttribute("role", "dialog");
    setRect(drawer, [100, 100, 700, 200]);
    game.append(drawer);
    await show(step({ country: "mexico" }));
    expect(ring().hidden).toBe(true);
  });

  it("follows the piece as it moves, as when the map is dragged", async () => {
    await show(step({ country: "mexico" }));
    setRect(game.querySelector('[data-country="mexico"]')!, [400, 200, 56, 44]);
    await act(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    expect(styled(ring()).left).toBeCloseTo(397, 0);
  });
});

describe("Skip and Next (#781; owner's decision)", () => {
  it("Next folds the panel and ring away to a Coach tab; tapping it brings the words back", async () => {
    await show(step("hand"));
    await press("Next");
    expect(panel().textContent).toContain("Coach");
    expect(button("Next")).toBeUndefined();
    expect(button("Skip")).toBeUndefined();
    expect(panel().querySelector(".coaching")!.closest("[hidden]")).not.toBeNull();
    expect(ring().hidden).toBe(true);
    expect(skip).not.toHaveBeenCalled();
    await press("Coach");
    expect(panel().querySelector(".coaching")!.closest("[hidden]")).toBeNull();
    expect(ring().hidden).toBe(false);
    expect(button("Coach")).toBeUndefined();
  });

  it("stays folded between steps and opens by itself at the next step", async () => {
    await show(step("hand"));
    await press("Next");
    await show(step(null, { text: null }));
    expect(button("Coach")).toBeDefined();
    await show(step("log", { step: "0:1" }));
    expect(button("Coach")).toBeUndefined();
    expect(ring().hidden).toBe(false);
  });

  it("Skip ends the coaching, and once it is over there is nothing left to skip", async () => {
    await show(step("hand"));
    await press("Skip");
    expect(skip).toHaveBeenCalledTimes(1);
    await show({ ...NO_COACHING, over: true, step: "over" });
    expect(button("Skip")).toBeUndefined();
    expect(button("Next")).toBeDefined();
  });

  it("are real buttons, which the keyboard reaches and presses", async () => {
    await show(step("hand"));
    for (const name of ["Skip", "Next"]) {
      expect(button(name)!.type).toBe("button");
      expect(button(name)!.disabled).toBe(false);
      expect(button(name)!.tabIndex).toBe(0);
    }
  });

  it("keeps focus in the panel: on the tab after Next, back on Next after the tab", async () => {
    await show(step("hand"));
    await press("Next");
    expect(document.activeElement).toBe(button("Coach"));
    await press("Coach");
    expect(document.activeElement).toBe(button("Next"));
  });

  it("keeps focus in the panel when Skip takes itself away", async () => {
    await show(step("hand"));
    await press("Skip");
    await show({ ...NO_COACHING, over: true, step: "over" });
    expect(document.activeElement).toBe(button("Next"));
  });

  it("moves focus off the tab into the panel when the next step opens it", async () => {
    await show(step("hand"));
    await press("Next");
    await show(step("log", { step: "0:1" }));
    expect(document.activeElement).toBe(button("Next"));
  });

  it("never takes focus from the game when a new step arrives", async () => {
    await show(step("hand"));
    const outside = game.querySelector<HTMLButtonElement>(".game-log-button")!;
    outside.focus();
    await show(step("log", { step: "0:1" }));
    expect(document.activeElement).toBe(outside);
  });

  it("draws no panel before the lesson says anything", async () => {
    await show(NO_COACHING);
    expect(host.querySelector(".tutorial-coach")).toBeNull();
  });

  it("shows the aside in the panel's status region, between steps too, and hides it when the runner clears it (#832)", async () => {
    await show(step(null, { aside: "An aside." }));
    const aside = (): Element | null => host.querySelector(".tutorial-coach [role=status] .coaching-aside");
    expect(aside()?.textContent).toBe("An aside.");
    await show(step(null, { text: null, aside: "An aside." }));
    expect(aside()?.textContent).toBe("An aside.");
    await show(step(null, { aside: null }));
    expect(aside()).toBeNull();
  });

  it("opens a folded panel when an aside arrives, so it is seen and announced (#832)", async () => {
    await show(step(null));
    await press("Next");
    expect(button("Coach")).toBeDefined();
    await show(step(null, { text: null, aside: "An aside." }));
    expect(button("Coach")).toBeUndefined();
    expect(host.querySelector(".tutorial-coach-body")!.hasAttribute("hidden")).toBe(false);
    expect(host.querySelector(".coaching-aside")?.textContent).toBe("An aside.");
  });

  it("keeps a panel folded while its aside stays, and when the aside clears at the same step (#832)", async () => {
    await show(step(null, { aside: "An aside." }));
    await press("Next");
    await show(step(null, { aside: "An aside." }));
    expect(button("Coach")).toBeDefined();
    await show(step(null, { aside: null }));
    expect(button("Coach")).toBeDefined();
  });
});
