// @vitest-environment happy-dom
// The replay screen's controls on a stand-in page (#780): Play steps on until the last step and stops, Pause stops it,
// First, Back, Forward and Last pause it and go to the right step, "Move k of N" matches, Close is in the menu, the
// Hands button's sheet lists both hands, and the Details panel holds the seed check. Play runs on a fake clock, so no
// real timer is waited for. Sizes and taps in a real browser are in e2e/replayScreen.e2e.ts.
import { act } from "react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { eraText, mapNames } from "../displayText.ts";
import { logLine } from "../eventPresentation.ts";
import { NEWEST_LINE_MS } from "../game/thinBanner.tsx";
import { testScreen } from "../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { createVsAiSession } from "../vsAi/session.ts";
import { playOut } from "../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";
import { ReplayScreen } from "./ReplayScreen.tsx";
import type { ReplayRecording } from "./recording.ts";

const STEP_MS = 1000;
const { screen, render } = testScreen();

let recording: ReplayRecording;
beforeAll(async () => {
  const standIn = standInAi();
  const session = createVsAiSession({
    human: "lio",
    gameSeed: "replay-dom-seed-4a1f",
    aiSeed: 5,
    clock: () => 1_700_000_000_000,
    makeAi: standIn.makeAi,
  });
  await playOut(session, standIn);
  const finished = session.replay();
  if (!finished) throw new Error("the fixture game did not leave a replay");
  recording = finished;
});

afterEach(() => {
  vi.useRealTimers();
});

const show = (onClose: () => void = () => {}, rules?: (card: string) => string) =>
  render(
    <ReplayScreen
      recording={recording}
      label={cardName}
      question={cardQuestion}
      affiliation={cardAffiliation}
      stepMs={STEP_MS}
      onClose={onClose}
      {...(rules ? { rules } : {})}
    />,
  );
const controls = (): HTMLElement => screen.querySelector<HTMLElement>('nav[aria-label="Replay controls"]')!;
const buttonIn = (parent: ParentNode, name: string): HTMLButtonElement => {
  const found = [...parent.querySelectorAll("button")].find((b) => b.textContent === name);
  if (!found) throw new Error(`no button "${name}"`);
  return found;
};
const tap = (button: HTMLButtonElement): Promise<void> => act(async () => button.click());
const control = (name: string): Promise<void> => tap(buttonIn(controls(), name));
const move = (): string => controls().querySelector(".replay-move")?.textContent ?? "";
const tick = (ms: number): Promise<void> =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const total = (): number => recording.frames.length;
const namesOf = (f: (typeof recording.frames)[number]) => ({
  card: cardName,
  era: eraText,
  ...mapNames(f.view.public),
});
/** The banner's text: the newest line of the step, and the result on the last. */
const banner = (): string => screen.querySelector('[data-testid="prompt"]')?.textContent ?? "";

describe("Play and Pause (#780)", () => {
  it("steps on every interval and stops at the last step", async () => {
    vi.useFakeTimers();
    await show();
    expect(move()).toBe(`Move 1 of ${total()}`);
    await control("Play");
    expect(buttonIn(controls(), "Pause")).toBeDefined();
    await tick(STEP_MS);
    expect(move()).toBe(`Move 2 of ${total()}`);
    await tick(STEP_MS * 2);
    expect(move()).toBe(`Move 4 of ${total()}`);
    await tick(STEP_MS * total());
    expect(move()).toBe(`Move ${total()} of ${total()}`);
    // Stopped: the button says Play again, and it can do no more at the last step.
    expect(buttonIn(controls(), "Play").disabled).toBe(true);
    await tick(STEP_MS * 3);
    expect(move()).toBe(`Move ${total()} of ${total()}`);
  });

  it("Pause stops it where it is", async () => {
    vi.useFakeTimers();
    await show();
    await control("Play");
    await tick(STEP_MS * 2);
    await control("Pause");
    expect(move()).toBe(`Move 3 of ${total()}`);
    await tick(STEP_MS * 5);
    expect(move()).toBe(`Move 3 of ${total()}`);
    expect(buttonIn(controls(), "Play").disabled).toBe(false);
  });

  it.each([
    ["Back", `Move 2 of`],
    ["First", `Move 1 of`],
    ["Forward", `Move 4 of`],
    ["Last", undefined],
  ])("%s goes to its step and pauses play", async (name, expected) => {
    vi.useFakeTimers();
    await show();
    await control("Play");
    await tick(STEP_MS * 2);
    expect(move()).toBe(`Move 3 of ${total()}`);
    await control(name);
    const at = move();
    expect(at).toBe(expected === undefined ? `Move ${total()} of ${total()}` : `${expected} ${total()}`);
    await tick(STEP_MS * 4);
    expect(move()).toBe(at);
    expect(screen.textContent).toContain("Play");
  });
});

describe("the steps, the banner and Close (#780)", () => {
  it("First, Back, Forward and Last move to the right step", async () => {
    await show();
    await control("Forward");
    await control("Forward");
    expect(move()).toBe(`Move 3 of ${total()}`);
    await control("Back");
    expect(move()).toBe(`Move 2 of ${total()}`);
    await control("Last");
    expect(move()).toBe(`Move ${total()} of ${total()}`);
    await control("First");
    expect(move()).toBe(`Move 1 of ${total()}`);
  });

  it("says in the thin banner what the step did: its newest move (the game-over line follows on the last step)", async () => {
    vi.useFakeTimers();
    await show();
    const withEvents = recording.frames.findIndex((f, i) => i > 0 && f.events.length > 0);
    expect(withEvents).toBeGreaterThan(0);
    for (let i = 0; i < withEvents; i++) await control("Forward");
    const newest = logLine(recording.frames[withEvents]!.events.at(-1)!, namesOf(recording.frames[withEvents]!));
    expect(banner()).toContain(newest);
    expect(banner()).not.toContain("Game over");
    await control("Last");
    // The newest line shows for a few seconds, then the result takes the banner.
    await tick(NEWEST_LINE_MS);
    expect(banner()).toContain("Game over: no winner, the last turn ended");
  });

  it("has Close in the menu, which asks to leave", async () => {
    const closed = vi.fn();
    await show(closed);
    expect(buttonIn(controls(), "First")).toBeDefined();
    expect([...controls().querySelectorAll("button")].map((b) => b.textContent)).not.toContain("Close");
    await tap(buttonIn(screen.querySelector<HTMLElement>(".game-menu-body")!, "Close"));
    expect(closed).toHaveBeenCalledOnce();
  });
});

describe("both hands on the Hands button (#780)", () => {
  const hands = (): HTMLElement => screen.querySelector<HTMLElement>('.game-pile-sheet[data-pile="hands"]')!;
  const opener = (): HTMLButtonElement => screen.querySelector<HTMLButtonElement>('.strip-pile[data-pile="hands"]')!;

  it("opens a sheet that lists both hands' cards of the step, each under its side", async () => {
    await show();
    await control("Forward");
    const { lio, sae } = recording.frames[1]!.view.sides;
    await tap(opener());
    expect(hands().hidden).toBe(false);
    const titles = [...hands().querySelectorAll(".pile-sheet-part-title")].map((t) => t.textContent);
    expect(titles).toEqual([`LIO hand (${lio.hand.length})`, `SAE hand (${sae.hand.length})`]);
    const names = [...hands().querySelectorAll(".pile-card .strip-chip-name")].map((n) => n.textContent);
    expect(names).toEqual([...lio.hand, ...sae.hand].map(cardName));
    expect(opener().getAttribute("aria-label")).toBe(`Both hands, ${lio.hand.length + sae.hand.length} cards`);
  });

  it("opens a card of a hand whole, with its rules text when the game has it (#417)", async () => {
    await show(
      () => {},
      (card) => `RULES-OF-${card}`,
    );
    await tap(opener());
    const first = recording.frames[0]!.view.sides.lio.hand[0]!;
    await tap(hands().querySelector<HTMLButtonElement>(".pile-card")!);
    expect(screen.textContent).toContain(`RULES-OF-${first}`);
  });

  it("opens a card of a hand with its name only when the game gives no rules text (#417)", async () => {
    await show();
    await tap(opener());
    await tap(hands().querySelector<HTMLButtonElement>(".pile-card")!);
    expect(screen.textContent).not.toContain("RULES-OF-");
    expect(screen.querySelector(".hand-card-rules")).toBeNull();
  });

  it("closes with Close and puts the keyboard back on the Hands button", async () => {
    await show();
    await tap(opener());
    await tap(buttonIn(hands(), "Close"));
    expect(hands().hidden).toBe(true);
    expect(document.activeElement).toBe(opener());
  });
});

describe("the Details panel in a replay (#780)", () => {
  const details = (): HTMLElement => screen.querySelector<HTMLElement>(".game-details-body")!;
  const sections = (): string[] =>
    [...details().querySelectorAll(":scope > section")].map((s) => s.getAttribute("data-testid") ?? "");

  it("holds its sections in order, with the deck count and the AI's difficulty in This game", async () => {
    await show();
    expect(sections().filter((id) => id !== "abilities")).toEqual(["this-game", "records", "contingency", "map-key"]);
    const thisGame = details().querySelector('[data-testid="this-game"]')!.textContent;
    expect(thisGame).toContain(`Deck: ${recording.frames[0]!.view.counts.deck} cards`);
    expect(thisGame).toContain("AI difficulty: Medium");
    expect(thisGame).not.toContain("Seed checked");
  });

  it("shows the seed check on the last step, and never the seed itself", async () => {
    await show();
    await control("Last");
    expect(details().querySelector('[data-testid="this-game"]')!.textContent).toContain(
      `Seed checked: ${recording.seedHash}`,
    );
    expect(screen.innerHTML).not.toContain("replay-dom-seed-4a1f");
  });
});
