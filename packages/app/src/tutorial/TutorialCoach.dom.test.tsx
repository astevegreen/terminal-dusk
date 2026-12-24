// @vitest-environment happy-dom
// The coach panel beside the piece the step explains (#781; docs/design/screen-layout.md, "Tutorial coach"): the ring
// on the named piece, the piece's name for a screen reader, and End coaching and OK (owner's decision on #781: OK folds
// the panel to a "Coach" tab until the next step; End coaching ends the coaching). The screen around it is a stand-in whose
// pieces have a phone's boxes, as happy-dom lays nothing out.
import { TUTORIAL_LESSONS } from "@terminal-dusk/host";
import type { TutorialPiece } from "@terminal-dusk/host";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MoveShowing } from "../game/movePlayer/movePlaying.ts";
import { fakeGame, setRect, setScreen } from "./test/fakeGame.ts";
import { COACHING_OVER_GAME_ENDED, TutorialCoach } from "./TutorialCoach.tsx";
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
const ok = vi.fn();

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  setScreen(844, 390);
  skip.mockClear();
  ok.mockClear();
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
  await act(async () =>
    root.render(<TutorialCoach lesson={lesson} coaching={coaching} map={map} onSkip={skip} onOk={ok} />),
  );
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

describe("what the panel keeps off (playtest round 3)", () => {
  // happy-dom lays nothing out, so the panel is given a height, as a step's words would.
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(180);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });
  const add = (html: string, rect: [number, number, number, number]): Element => {
    const holder = document.createElement("div");
    holder.innerHTML = html;
    const element = holder.firstElementChild!;
    setRect(element, rect);
    game.append(element);
    return element;
  };
  const covers = (element: Element): boolean => {
    const { left, top } = styled(panel());
    const height = Number.parseFloat(panel().style.maxHeight);
    const box = element.getBoundingClientRect();
    return left < box.right && left + 300 > box.left && top < box.bottom && top + height > box.top;
  };

  it("keeps off a country the latest move acted in, which no longer glows", async () => {
    // The fixed place for a step about no one piece: the top right.
    const syria = add('<li class="dm-marker" data-touched="true"></li>', [650, 90, 56, 44]);
    await show(step(null));
    expect(covers(syria)).toBe(false);
  });

  it("stands beside the Game over panel where there is room", async () => {
    setScreen(1280, 800);
    const over = add('<dialog open class="end-panel end-over"></dialog>', [320, 255, 640, 290]);
    await show(step("status"));
    expect(covers(over)).toBe(false);
  });

  it("with no room beside the Game over panel, leaves that panel's buttons free", async () => {
    add('<dialog open class="end-panel end-over"></dialog>', [102, 70, 640, 262]);
    const again = add('<div class="end-panel"><button>New game</button></div>', [0, 0, 0, 0]).firstElementChild!;
    setRect(again, [500, 200, 120, 44]);
    await show(step("status"));
    expect(covers(again)).toBe(false);
  });
});

describe("between two steps, when the coach has nothing to say (playtest round 3)", () => {
  const quiet = (): TutorialCoaching => step(null, { text: null });

  it("folds to its tab by itself, never a title with no words, and opens at the next step", async () => {
    await show(step("hand"));
    await show(quiet());
    expect(button("Coach")).toBeDefined();
    expect(button("OK")).toBeUndefined();
    expect(host.querySelector(".tutorial-coach-body")!.hasAttribute("hidden")).toBe(true);
    await show(step("log", { step: "0:1", text: "Next words" }));
    expect(button("Coach")).toBeUndefined();
    expect(panel().textContent).toContain("Next words");
  });

  it("its tab brings back the last words, and OK folds them away again", async () => {
    await show(step("hand"));
    await show(quiet());
    await press("Coach");
    expect(host.querySelector(".coaching-text")?.textContent).toBe("Say");
    expect(host.querySelector(".tutorial-coach-body")!.hasAttribute("hidden")).toBe(false);
    expect(ring().hidden).toBe(true);
    await press("OK");
    expect(button("Coach")).toBeDefined();
  });
});

describe("End coaching and OK (#781; owner's decision)", () => {
  it("OK folds the panel and ring away to a Coach tab; tapping it brings the words back", async () => {
    await show(step("hand"));
    await press("OK");
    expect(panel().textContent).toContain("Coach");
    expect(button("OK")).toBeUndefined();
    expect(button("End coaching")).toBeUndefined();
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
    await press("OK");
    await show(step(null, { text: null }));
    expect(button("Coach")).toBeDefined();
    await show(step("log", { step: "0:1" }));
    expect(button("Coach")).toBeUndefined();
    expect(ring().hidden).toBe(false);
  });

  it("End coaching ends all of it, and once it is over there is nothing left to skip", async () => {
    await show(step("hand"));
    await press("End coaching");
    expect(skip).toHaveBeenCalledTimes(1);
    await show({ ...NO_COACHING, over: true, step: "over" });
    expect(button("End coaching")).toBeUndefined();
    expect(button("OK")).toBeDefined();
  });

  it("are real buttons, which the keyboard reaches and presses", async () => {
    await show(step("hand"));
    for (const name of ["End coaching", "OK"]) {
      expect(button(name)!.type).toBe("button");
      expect(button(name)!.disabled).toBe(false);
      expect(button(name)!.tabIndex).toBe(0);
    }
  });

  it("keeps focus in the panel: on the tab after OK, back on OK after the tab", async () => {
    await show(step("hand"));
    await press("OK");
    expect(document.activeElement).toBe(button("Coach"));
    await press("Coach");
    expect(document.activeElement).toBe(button("OK"));
  });

  it("keeps focus in the panel when End coaching takes itself away", async () => {
    await show(step("hand"));
    await press("End coaching");
    await show({ ...NO_COACHING, over: true, step: "over" });
    expect(document.activeElement).toBe(button("OK"));
  });

  it("moves focus off the tab into the panel when the next step opens it", async () => {
    await show(step("hand"));
    await press("OK");
    await show(step("log", { step: "0:1" }));
    expect(document.activeElement).toBe(button("OK"));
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
});

describe("OK, the box's number and Why? (owner, 24 Dec 2026)", () => {
  const words = (selector: string): string | undefined => host.querySelector(selector)?.textContent ?? undefined;

  it("tells the match which step's words the player has read", async () => {
    await show(step("hand"));
    await press("OK");
    expect(ok.mock.calls).toEqual([["0:0"]]);
  });

  it("goes straight on to the next words when some were waiting, with OK still under the finger", async () => {
    await show(step("hand"));
    ok.mockImplementationOnce(() => {
      root.render(<TutorialCoach lesson={lesson} coaching={step(null, { step: "1:0", text: "Bid" })} onOk={ok} />);
    });
    await press("OK");
    expect(words(".coaching-text")).toBe("Bid");
    expect(button("Coach")).toBeUndefined();
    expect(document.activeElement).toBe(button("OK"));
  });

  it("numbers a box, and calls a tip a tip", async () => {
    await show(step(null, { chapter: "Placing", box: { number: 3, of: 9 } }));
    expect(words("h2")).toBe("Placing 3 of 9");
    await show(step(null, { step: "tip:realign", chapter: null, tip: true, style: "hint" }));
    expect(words("h2")).toBe("Tip");
  });

  it("opens the fuller words from Why?, closes them again, and starts the next step with them closed", async () => {
    await show(step(null, { why: "Because." }));
    expect(words(".coaching-why")).toBeUndefined();
    expect(button("Why?")!.getAttribute("aria-expanded")).toBe("false");
    await press("Why?");
    expect(words(".coaching-why")).toBe("Because.");
    expect(button("Why?")!.getAttribute("aria-expanded")).toBe("true");
    await press("Why?");
    expect(words(".coaching-why")).toBeUndefined();
    await press("Why?");
    await show(step(null, { step: "0:1", why: "Another." }));
    expect(words(".coaching-why")).toBeUndefined();
  });

  it("has no Why? for words with nothing fuller behind them", async () => {
    await show(step(null));
    expect(button("Why?")).toBeUndefined();
  });

  it("says the last words while Era 1's scoring walk plays, then that the coaching is over", async () => {
    const at = async (coaching: TutorialCoaching, seq: number, showing: number | null): Promise<void> => {
      await act(async () =>
        root.render(
          <MoveShowing.Provider value={showing}>
            <TutorialCoach lesson={lesson} coaching={coaching} seq={seq} onOk={ok} gameOver />
          </MoveShowing.Provider>,
        ),
      );
    };
    const last = { ...NO_COACHING, text: "Era 1 scores now.", style: "hint", over: true, step: "last" } as const;
    await at(step(null, { text: "Your last play" }), 6, null);
    // The rival's play before the scoring still plays: the words are the ones from before it.
    await at(last, 8, 6);
    expect(words(".coaching-text")).toBe("Your last play");
    await at(last, 8, 7);
    expect(words(".coaching-text")).toBe("Era 1 scores now.");
    await at(last, 8, null);
    expect(words(".coaching-text")).toBe(COACHING_OVER_GAME_ENDED);
    expect(button("End coaching")).toBeUndefined();
  });
});
