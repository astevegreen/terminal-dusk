// @vitest-environment happy-dom
// An event that happens by itself when an era starts, on the game screen (#1106): after the era's scoring walk it
// shows large to every viewer, with its name, text and history, until Continue; no decision is asked before that, and
// the placing that follows says whose turn it is and what is left. The event here is made up (test/eraEventKit.ts).
import type { Viewer } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { firstDeckEraTitle } from "@terminal-dusk/host/first-deck";
import { act } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { eraClock, eraText, mapNames } from "../displayText.ts";
import { EraEventsContext } from "../eraEvents.ts";
import { logEntry } from "../eventPresentation.ts";
import { TEST_EVENT, during, eventFrame, label, lastTurn } from "./test/eraEventKit.ts";
import { gameScreen, walkScreen } from "./test/scoringWalkKit.tsx";
import { NEWEST_LINE_MS } from "./thinBanner.tsx";
import { themeFor } from "./themes/eraTheme.ts";

const { page, render, button, click, key, card, total } = walkScreen();
afterEach(() => {
  vi.useRealTimers();
});

const panel = (): HTMLElement | null => page.querySelector('[data-testid="era-event"]');
const banner = (): string => page.querySelector('[data-testid="prompt"]')?.textContent ?? "";
const whole = (): string => page.textContent ?? "";
const show = (frame: Frame, events = [TEST_EVENT]): Promise<void> => {
  const names = { card: label, era: eraText, ...mapNames(frame.view.public) };
  const log = frame.events.map((event) => logEntry(event, names));
  return render(
    <EraEventsContext.Provider value={events}>{gameScreen(frame, [], { log, label })}</EraEventsContext.Provider>,
  );
};
/** Era 1's last turn, then the frame that scores it and starts the event, and the walk up to its Continue. */
async function reach(viewer: Viewer): Promise<void> {
  await show(lastTurn(viewer));
  await show(eventFrame(viewer));
  await click("Skip to the end");
  await click("Continue");
}

describe("an era's event on screen", () => {
  it.each(["lio", "sae", "spectator"] as const)(
    "shows large to %s after the scoring walk and total",
    async (viewer) => {
      await show(lastTurn(viewer));
      await show(eventFrame(viewer));
      expect(card()).not.toBeNull();
      expect(panel()).toBeNull();
      await click("Skip to the end");
      expect(total()).not.toBeNull();
      expect(panel()).toBeNull();
      await click("Continue");
      expect(total()).toBeNull();
      const text = panel()!.textContent;
      expect(text).toContain(firstDeckEraTitle("era-2"));
      expect(text).toContain(TEST_EVENT.name);
      expect(text).toContain(TEST_EVENT.text);
      expect(text).toContain(TEST_EVENT.history);
      // No picture, no side and no points: it is nobody's card.
      expect(panel()!.querySelector("img, .card-picture")).toBeNull();
      expect(text).not.toContain("neutral");
    },
  );

  it("wears the new era while it shows, and asks nothing until Continue", async () => {
    await reach("sae");
    expect(page.querySelector(".game")!.getAttribute("data-theme")).toBe(themeFor("era-2"));
    expect(page.querySelector(".strip-era .strip-long")!.textContent).toBe(eraClock("era-2").long);
    expect(whole()).not.toContain("place 1 influence");
    expect(page.querySelector(".game-status")!.textContent).not.toContain("Scoring");
    expect(document.activeElement).toBe(button("Continue"));
    await click("Continue");
    expect(panel()).toBeNull();
    expect(whole()).toContain("SAE: place 1 influence (3 points left)");
  });

  it.each(["lio", "spectator"] as const)("tells %s who places and how much is left", async (viewer) => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await reach(viewer);
    await click("Continue");
    // The newest log line has the banner first, as after any move.
    await act(() => vi.advanceTimersByTimeAsync(NEWEST_LINE_MS));
    expect(banner()).toContain("Waiting for SAE to place (3 points left)…");
  });

  it("says the same for the other side's turn to place", async () => {
    await show(during(lastTurn("sae"), "sae", "lio", 2));
    await click("Continue");
    expect(banner()).toContain("Waiting for LIO to place (2 points left)…");
    await show({ ...during(lastTurn("lio"), "lio", "lio", 1), seq: lastTurn("lio").seq + 1 });
    expect(whole()).toContain("LIO: place 1 influence (1 point left)");
  });

  it("opens directly when the era starts without a scoring", async () => {
    await show(lastTurn("lio"));
    await show(eventFrame("lio", false));
    expect(card()).toBeNull();
    expect(total()).toBeNull();
    expect(panel()).not.toBeNull();
  });

  it("opens on a screen whose first frame is in the middle of it", async () => {
    await show(eventFrame("sae", false));
    expect(panel()).not.toBeNull();
    await click("Continue");
    expect(panel()).toBeNull();
  });

  it("closes on Escape", async () => {
    await reach("lio");
    await key("Escape");
    expect(panel()).toBeNull();
  });

  it("keeps the rival's placing behind it until Continue", async () => {
    await reach("lio");
    const next = during(eventFrame("lio", false), "lio", "lio", 3);
    await show({ ...next, seq: next.seq + 1, events: [] });
    expect(panel()).not.toBeNull();
    expect(whole()).not.toContain("LIO: place 1 influence");
    await click("Continue");
    expect(whole()).toContain("LIO: place 1 influence (3 points left)");
  });

  it("is no card in play while its points are placed", async () => {
    await reach("sae");
    await click("Continue");
    expect(page.querySelector('[data-testid="played-card"], [data-testid="played-tab"]')).toBeNull();
  });

  it("opens from its name in the log, with when it happens in place of a side and points", async () => {
    await reach("sae");
    await click("Continue");
    const named = page.querySelector<HTMLButtonElement>(`[aria-label="${TEST_EVENT.name}: open the card"]`)!;
    await click(named.textContent);
    const lifted = page.querySelector(".game-lifted:not([hidden]) .era-event-face")!;
    expect(lifted.textContent).toContain("Happens when Era 2 starts");
    expect(lifted.textContent).toContain(TEST_EVENT.text);
    expect(lifted.textContent).toContain(TEST_EVENT.history);
    expect(lifted.textContent).not.toContain("neutral");
  });

  it("shows nothing for an event the app has no words for", async () => {
    await show(lastTurn("sae"), []);
    await show(eventFrame("sae", false), []);
    expect(panel()).toBeNull();
    expect(whole()).toContain("SAE: place 1 influence (3 points left)");
  });
});
