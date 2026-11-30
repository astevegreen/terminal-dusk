// @vitest-environment happy-dom
// What the menu, the Log button and the thin banner's newest line open and close (#770, principle 5 of
// docs/design/screen-layout.md), with the game screen mounted in a stand-in page and a fake clock for the line's
// 4 seconds. Keyboard and pointer in a real browser are in e2e/statusStrip.e2e.ts.
import type { Decision } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { createRoot } from "react-dom/client";
import type { Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { GameScreen } from "./GameScreen.tsx";
import { baseFrame, withMap } from "./test/mapFixture.ts";

const yesNo: Decision = { id: "d9", side: "lio", kind: "yesNo", options: {} };
const quiet = (): Frame => ({ ...withMap(baseFrame()), decision: null });
const asking = (decision: Decision = yesNo): Frame => ({ ...withMap(baseFrame()), decision });

let page: HTMLElement;
let root: Root;

async function show(frame: Frame, log: string[]): Promise<void> {
  await act(async () =>
    root.render(
      <GameScreen
        frame={frame}
        log={log}
        era={null}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        onAnswer={() => {}}
        menu={<p>A note</p>}
      />,
    ),
  );
}

const found = <T extends Element = HTMLElement>(selector: string): T => {
  const element = page.querySelector<T>(selector);
  if (element === null) throw new Error(`no ${selector}`);
  return element;
};
const line = (): HTMLElement | null => page.querySelector('[data-testid="ticker"]');
const menuButton = () => found(".game-menu-button");
const logButton = () => found(".game-log-button");
const menuBody = () => found(".game-menu-body");
const log = () => found('[aria-label="Game log"]');
const details = () => found('[aria-label="Game details"]');
const openNow = () => ({ menu: !menuBody().hidden, log: !log().hidden, details: !details().hidden });
const NONE = { menu: false, log: false, details: false };

const click = async (element: HTMLElement): Promise<void> => {
  await act(async () => element.click());
};
const close = (panel: HTMLElement) => click(panel.querySelector<HTMLElement>(".game-drawer-head button")!);
const wait = async (ms: number): Promise<void> => {
  await act(async () => vi.advanceTimersByTime(ms));
};
const escape = async (): Promise<void> => {
  await act(async () => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
};
const tapOutside = async (): Promise<void> => {
  await act(async () => found('[data-testid="map-area"]').dispatchEvent(new Event("pointerdown", { bubbles: true })));
};
const openDetails = async (): Promise<void> => {
  await click(menuButton());
  await click(found(".game-details-button"));
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  page = document.body.appendChild(document.createElement("div"));
  root = createRoot(page);
});

afterEach(async () => {
  await act(async () => root.unmount());
  page.remove();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("5. between prompts the banner shows the newest log line for 4 seconds", () => {
  it("shows it, and takes it away after 4 seconds", async () => {
    await show(quiet(), ["first", "second"]);
    expect(line()?.textContent).toContain("second");
    await wait(3999);
    expect(line()).not.toBeNull();
    await wait(1);
    expect(line()).toBeNull();
    // A frame that brings no new line does not bring the old one back.
    await show(quiet(), ["first", "second"]);
    expect(line()).toBeNull();
  });
  it("gives a newer line its own 4 seconds", async () => {
    await show(quiet(), ["first"]);
    await wait(3000);
    await show(quiet(), ["first", "second"]);
    await wait(3999);
    expect(line()?.textContent).toContain("second");
    await wait(1);
    expect(line()).toBeNull();
  });
  it("shows a new line that reads like the one before it", async () => {
    await show(quiet(), ["same"]);
    await wait(4000);
    await show(quiet(), ["same", "same"]);
    expect(line()?.textContent).toContain("same");
  });
  it("is replaced at once by a new prompt, and comes back when the prompt ends", async () => {
    await show(quiet(), ["first"]);
    await show(asking(), ["first"]);
    expect(line()).toBeNull();
    expect(found('[data-testid="prompt"]').textContent).toContain("LIO: yes or no?");
    await show(quiet(), ["first"]);
    expect(line()?.textContent).toContain("first");
    await wait(4000);
    expect(line()).toBeNull();
  });
  it("opens the log when tapped, and stays while that log is open or it holds the focus", async () => {
    await show(quiet(), ["first"]);
    await click(line()!);
    expect(openNow()).toEqual({ ...NONE, log: true });
    expect(document.activeElement).toBe(log());
    await wait(10_000);
    expect(line()).not.toBeNull();
    await close(log());
    expect(openNow()).toEqual(NONE);
    expect(document.activeElement).toBe(line());
    await wait(10_000);
    expect(line()).not.toBeNull();
    await act(async () => line()!.blur());
    await wait(3999);
    expect(line()).not.toBeNull();
    await wait(1);
    expect(line()).toBeNull();
  });
  it("gets the focus back when Escape closes the log it opened", async () => {
    await show(quiet(), ["first"]);
    await click(line()!);
    await escape();
    expect(openNow()).toEqual(NONE);
    expect(document.activeElement).toBe(line());
  });
});

describe("6. the Log button opens the log, Details opens from the menu", () => {
  it("opens and closes the log from the Log button, and gives it the focus back", async () => {
    await show(asking(), ["first"]);
    expect(logButton().getAttribute("aria-expanded")).toBe("false");
    await click(logButton());
    expect(openNow()).toEqual({ ...NONE, log: true });
    expect(logButton().getAttribute("aria-expanded")).toBe("true");
    await close(log());
    expect(document.activeElement).toBe(logButton());
    await click(logButton());
    await escape();
    expect(openNow()).toEqual(NONE);
    expect(document.activeElement).toBe(logButton());
    await click(logButton());
    await click(logButton());
    expect(openNow()).toEqual(NONE);
  });
  it("gives the focus back to the Log button, not the line, when the Log button opened the log", async () => {
    await show(quiet(), ["first"]);
    await click(logButton());
    await close(log());
    expect(document.activeElement).toBe(logButton());
  });
  it("opens Details from the menu, and closing it focuses the Menu button", async () => {
    await show(asking(), ["first"]);
    await openDetails();
    expect(openNow()).toEqual({ ...NONE, details: true });
    expect(document.activeElement).toBe(details());
    await close(details());
    expect(openNow()).toEqual(NONE);
    expect(document.activeElement).toBe(menuButton());
    await openDetails();
    await escape();
    expect(openNow()).toEqual(NONE);
    expect(document.activeElement).toBe(menuButton());
  });
});

describe("7. one thing open at a time", () => {
  it("closes whatever else is open when the menu, the log or Details opens", async () => {
    await show(quiet(), ["first"]);
    await click(menuButton());
    expect(openNow()).toEqual({ ...NONE, menu: true });
    await click(logButton());
    expect(openNow()).toEqual({ ...NONE, log: true });
    await click(menuButton());
    expect(openNow()).toEqual({ ...NONE, menu: true });
    await click(found(".game-details-button"));
    expect(openNow()).toEqual({ ...NONE, details: true });
    await click(logButton());
    expect(openNow()).toEqual({ ...NONE, log: true });
    await openDetails();
    expect(openNow()).toEqual({ ...NONE, details: true });
    await click(line()!);
    expect(openNow()).toEqual({ ...NONE, log: true });
  });
  it("closes each on Escape and on a tap outside it", async () => {
    await show(asking(), ["first"]);
    for (const open of [() => click(menuButton()), () => click(logButton()), openDetails]) {
      await open();
      await escape();
      expect(openNow()).toEqual(NONE);
      await open();
      await tapOutside();
      expect(openNow()).toEqual(NONE);
    }
  });
  it("focuses the Menu button when Escape closes the menu, which a second tap closes too", async () => {
    await show(asking(), ["first"]);
    await click(menuButton());
    expect(menuButton().getAttribute("aria-expanded")).toBe("true");
    await escape();
    expect(document.activeElement).toBe(menuButton());
    await click(menuButton());
    await click(menuButton());
    expect(openNow()).toEqual(NONE);
  });
  it("keeps the menu open while something in it is tapped", async () => {
    await show(asking(), ["first"]);
    await click(menuButton());
    await act(async () =>
      menuBody()
        .querySelector("p")!
        .dispatchEvent(new Event("pointerdown", { bubbles: true })),
    );
    expect(openNow().menu).toBe(true);
  });
  it("drops a lifted card when the menu opens, and closes the menu when a card is lifted", async () => {
    await show(asking(), ["first"]);
    const chip = found(".strip-chip");
    await click(chip);
    await click(menuButton());
    expect(chip.getAttribute("aria-expanded")).toBe("false");
    await click(chip);
    expect(openNow()).toEqual(NONE);
    expect(chip.getAttribute("aria-expanded")).toBe("true");
  });
  it("closes the menu when a new decision waits, and does not open it again afterwards", async () => {
    await show(quiet(), ["first"]);
    await click(menuButton());
    await show(asking(), ["first"]);
    expect(openNow()).toEqual(NONE);
    await show(quiet(), ["first"]);
    expect(openNow()).toEqual(NONE);
  });
});
