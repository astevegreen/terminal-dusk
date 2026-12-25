// @vitest-environment happy-dom
// The Codex's entry for an event that happens by itself when an era starts (#1106): listed under its era, marked
// "Happens when Era 2 starts" in place of a side and points. The event here is made up (game/test/eraEventKit.ts);
// e2e/eraEvent.e2e.ts measures it in a browser.
import { describe, expect, it } from "vitest";
import { EraEventsContext } from "../eraEvents.ts";
import { TEST_EVENT } from "../game/test/eraEventKit.ts";
import { acted, testScreen } from "../test/screen.ts";
import { CodexScreen } from "./CodexScreen.tsx";

const { screen, render } = testScreen();

const open = (): Promise<void> =>
  render(
    <EraEventsContext.Provider value={[TEST_EVENT]}>
      <CodexScreen owns checking={false} onBack={() => {}} />
    </EraEventsContext.Provider>,
  );
const listed = (): HTMLButtonElement[] => [...screen.querySelectorAll<HTMLButtonElement>(".codex-card")];
const headings = (): string[] => [...screen.querySelectorAll(".codex-list h2")].map((h) => h.textContent);
const choose = (era: string): Promise<void> =>
  acted(() => screen.querySelector<HTMLInputElement>(`input[value="${era}"]`)!.click());
const detail = (): string => screen.querySelector(".codex-detail")!.textContent;

describe("the Codex and an era's event", () => {
  it("lists it under its own era only", async () => {
    await open();
    expect(headings()).toEqual(["LIO", "SAE", "Neutral"]);
    await choose("era-2");
    expect(headings()).toEqual(["When the era starts", "LIO", "SAE", "Neutral"]);
    await choose("era-3");
    expect(headings()).toEqual(["LIO", "SAE", "Neutral"]);
  });

  it("opens it marked with when it happens, its text and history, and no side or points", async () => {
    await open();
    await choose("era-2");
    const entry = listed()[0]!;
    expect(entry.getAttribute("aria-label")).toBe(`${TEST_EVENT.name}, happens when Era 2 starts`);
    await acted(() => entry.click());
    expect(detail()).toContain(TEST_EVENT.name);
    expect(detail()).toContain("Happens when Era 2 starts");
    expect(detail()).toContain(TEST_EVENT.text);
    expect(detail()).toContain(TEST_EVENT.history);
    expect(screen.querySelector(".codex-face img, .codex-face .card-picture")).toBeNull();
    expect(screen.querySelector(".codex-face")!.textContent).not.toContain("neutral");
    expect(entry.querySelector(".strip-chip-points")).toBeNull();
  });

  it("calls it a Full Game event, not a card, to a free player", async () => {
    await render(
      <EraEventsContext.Provider value={[TEST_EVENT]}>
        <CodexScreen owns={false} checking={false} onBack={() => {}} />
      </EraEventsContext.Provider>,
    );
    const note = (): string | undefined => screen.querySelector(".codex-note")?.textContent;
    await choose("era-2");
    // The era's event is listed first, so it is the one open.
    expect(note()).toBe("Full Game event. You can read it here.");
    await acted(() => listed()[1]!.click());
    expect(note()).toBe("Full Game card. You can read it here.");
  });

  it("is one stop with the cards for the arrow keys", async () => {
    await open();
    await choose("era-2");
    await acted(() => {
      listed()[0]!.focus();
      listed()[0]!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    });
    expect(document.activeElement).toBe(listed()[1]);
    expect(screen.querySelector(".codex-face .card-picture")).not.toBeNull();
  });
});
