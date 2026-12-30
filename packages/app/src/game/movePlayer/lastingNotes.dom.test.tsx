// @vitest-environment happy-dom
// The lasting changes' chips, the rival's move summary and the log's outline (#892): a chip stands while its change is
// in force (from the frame, so a reload shows it) and pulses or fades only for the beat of its event; the recap of
// the rival's move stays until it is tapped away or the rival moves again, and "Show again" plays the move again; a log line outlines its countries.
import type { ActiveModifier, ActiveTrigger, GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { act } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { eraText, mapNames } from "../../displayText.ts";
import { logEntry } from "../../eventPresentation.ts";
import { cardName } from "../../testMode/fixture.ts";
import { NOTES_TAP_GUARD_MS } from "../map/notesWatch.ts";
import { onOpenCardAsked } from "../openCard.ts";
import { testScreen } from "../../test/screen.ts";
import {
  moved,
  placed,
  press,
  quiet,
  reducedMotion,
  screenAt,
  speedAt,
  tap,
  wait,
  yesNo,
} from "./test/moveFixture.tsx";

const { screen: page, render } = testScreen();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** 400 whole-screen renders took 2 s alone and 3.8 s beside the other packages: too near the 5-second default for a slower CI runner. */
const MANY_FRAMES_MS = 30_000;

const mod: ActiveModifier = {
  source: "c1",
  mod: { hook: "opsValue", side: "both", add: -1 },
  expires: { kind: "turnEnd", turn: 1 },
};
const trigger: ActiveTrigger = { source: "c2", hook: "cardPlayed", do: [], expires: { kind: "turnEnd", turn: 1 } };
const ended: GameEvent = { kind: "modifierEnded", visibility: "public", source: "c1", mod: mod.mod };
const fired: GameEvent = { kind: "triggerFired", visibility: "public", source: "c2", hook: "cardPlayed" };
const spent: GameEvent = { kind: "pointsSpent", visibility: "public", side: "sae", amount: 2 };

/** `frame` with these lasting changes in force. */
const holding = (frame: Frame, modifiers: ActiveModifier[], triggers: ActiveTrigger[] = []): Frame => ({
  ...frame,
  view: { ...frame.view, public: { ...frame.view.public, modifiers, triggers } },
});

const chips = (): HTMLElement[] => [...page.querySelectorAll<HTMLElement>(".lasting-chip")];
const chipOf = (card: string): HTMLElement | undefined => chips().find((chip) => chip.dataset.card === card);
const summary = (): HTMLElement | null => page.querySelector('[data-testid="move-summary"]');
const again = (): HTMLElement | null => page.querySelector(".move-again");
/** Lets the notes' tap guard (#1028) pass: only the timers are faked here, so the clock it reads moves by hand. */
const pastTapGuard = (): void => {
  const later = performance.now() + NOTES_TAP_GUARD_MS + 1;
  vi.spyOn(performance, "now").mockReturnValue(later);
};
const lineNow = (): string | null => page.querySelector('[data-testid="beat-line"]')?.textContent ?? null;
const lit = (): string[] =>
  [...page.querySelectorAll<HTMLElement>('[data-touched="true"]')].map((marker) => marker.dataset.country ?? "").sort();

describe("the chips for what lasts (#892)", () => {
  it("shows a chip for each card whose change is in force, on a screen opened on it (a reload)", async () => {
    await render(screenAt(speedAt("normal"), holding(quiet(), [mod], [trigger])));
    expect(chips().map((chip) => chip.dataset.card)).toEqual(["c1", "c2"]);
    expect(chips()[0]!.dataset.beat).toBeUndefined();
  });

  it("shows none while nothing lasts", async () => {
    await render(screenAt(speedAt("normal"), quiet()));
    expect(chips()).toEqual([]);
  });

  it("opens the card when its chip is tapped", async () => {
    await render(screenAt(speedAt("normal"), holding(quiet(), [mod])));
    const asked: string[] = [];
    const stop = onOpenCardAsked(document, (card) => asked.push(card));
    await tap(chipOf("c1")!);
    stop();
    expect(asked).toEqual(["c1"]);
  });

  it("pulses a trigger's chip for the beat in which it fires, and only then", async () => {
    const start = holding(quiet(), [], [trigger]);
    await render(screenAt(speedAt("normal"), start));
    await render(screenAt(speedAt("normal"), holding(moved(start, [fired]), [], [])));
    expect(chipOf("c2")?.dataset.beat).toBe("pulse");
    await wait(700);
    expect(chipOf("c2")).toBeUndefined();
  });

  it("keeps a pulsing chip's trigger on while the frame still lists it", async () => {
    const start = holding(quiet(), [], [trigger]);
    await render(screenAt(speedAt("normal"), start));
    await render(screenAt(speedAt("normal"), holding(moved(start, [fired, placed("sae", "e2")]), [], [trigger])));
    expect(chipOf("c2")?.dataset.beat).toBe("pulse");
    await wait(700);
    expect(chipOf("c2")?.dataset.beat).toBeUndefined();
  });

  it("fades a modifier's chip for the beat in which it ends", async () => {
    const start = holding(quiet(), [mod]);
    await render(screenAt(speedAt("normal"), start));
    await render(screenAt(speedAt("normal"), holding(moved(start, [ended]), [])));
    expect(chipOf("c1")?.dataset.beat).toBe("fade");
    await wait(700);
    expect(chipOf("c1")).toBeUndefined();
  });

  it("gives a change that began and ended inside one frame a chip for its beat alone", async () => {
    const start = quiet();
    await render(screenAt(speedAt("normal"), start));
    await render(screenAt(speedAt("normal"), moved(start, [ended])));
    expect(chipOf("c1")?.dataset.beat).toBe("fade");
    await wait(700);
    expect(chipOf("c1")).toBeUndefined();
  });

  it("moves nothing at Instant, with Skip or with reduced motion: the chips follow the frame", async () => {
    const start = holding(quiet(), [mod], [trigger]);
    const next = holding(moved(start, [ended, fired]), [], [trigger]);
    for (const instant of [true, false]) {
      reducedMotion(!instant);
      await render(screenAt(speedAt(instant ? "instant" : "slow"), start));
      await render(screenAt(speedAt(instant ? "instant" : "slow"), next));
      expect(chips().map((chip) => chip.dataset.card)).toEqual(["c2"]);
      expect(chips().every((chip) => chip.dataset.beat === undefined)).toBe(true);
    }
    reducedMotion(false);
    await render(screenAt(speedAt("normal"), start));
    await render(screenAt(speedAt("normal"), next));
    await tap(page.querySelector('[data-testid="move-skip"]'));
    expect(chips().map((chip) => chip.dataset.card)).toEqual(["c2"]);
    expect(chips()[0]!.dataset.beat).toBeUndefined();
  });

  it("starts nothing when a replay jumps to a step: no beat plays, so no chip moves", async () => {
    const start = holding(quiet(), [mod]);
    await render(screenAt(speedAt("normal"), start, { soundPace: "step" }));
    const far = { ...holding(moved(start, [ended]), []), seq: start.seq + 5 };
    await render(screenAt(speedAt("normal"), far, { soundPace: "step" }));
    expect(chips()).toEqual([]);
    expect(page.querySelector("[data-beat]")).toBeNull();
  });
});

describe("the summary of the rival's move (#892)", () => {
  const SUMMARY = "SAE played for 2 points: Dunmoor +1, Birchmark +1.";
  const after = [
    { country: "e2", lio: 0, sae: 1 },
    { country: "e1", lio: 1, sae: 3 },
  ];

  async function rivalMoves() {
    const start = quiet();
    await render(screenAt(speedAt("normal"), start));
    const move = moved(start, [spent, placed("sae", "e2"), placed("sae", "e1")], yesNo, after);
    await render(screenAt(speedAt("normal"), move));
    return move;
  }

  it("is not there while the move plays, and stays once it has", async () => {
    await rivalMoves();
    expect(summary()).toBeNull();
    for (let beat = 0; beat < 3; beat++) await wait(700);
    expect(summary()?.textContent).toBe(SUMMARY);
  });

  it("shows at once when the move is skipped, and when it is shown at Instant", async () => {
    await rivalMoves();
    await tap(page.querySelector('[data-testid="move-skip"]'));
    expect(summary()?.textContent).toBe(SUMMARY);
  });

  it("shows the move again at the chosen speed from Show again", async () => {
    const move = await rivalMoves();
    await tap(page.querySelector('[data-testid="move-skip"]'));
    expect(lineNow()).toBeNull();
    pastTapGuard();
    await tap(again());
    expect(summary()).toBeNull();
    expect(lineNow()).toBe("SAE has 2 points to spend.");
    await wait(700);
    expect(lineNow()).toBe("SAE placed 1 influence in Dunmoor for 1 point.");
    await wait(700);
    await wait(700);
    expect(lineNow()).toBeNull();
    expect(summary()?.textContent).toBe(SUMMARY);
    expect(move.seq).toBeGreaterThan(0);
  });

  it("offers no Show again at Instant, where there is nothing to play again", async () => {
    const start = quiet();
    await render(screenAt(speedAt("instant"), start));
    await render(screenAt(speedAt("instant"), moved(start, [spent, placed("sae", "e2")], yesNo, after)));
    expect(summary()?.textContent).toBe("SAE played for 2 points: Dunmoor +1.");
    expect(again()).toBeNull();
  });

  it("goes when tapped, and stays gone while the same move is on screen", async () => {
    const move = await rivalMoves();
    await tap(page.querySelector('[data-testid="move-skip"]'));
    pastTapGuard();
    await tap(summary());
    expect(summary()).toBeNull();
    await render(screenAt(speedAt("normal"), { ...move, events: [], seq: move.seq + 1 }));
    expect(summary()).toBeNull();
  });

  it("stays while the player acts, with nothing to show again, until the rival moves (owner, 24 Dec 2026)", async () => {
    const move = await rivalMoves();
    await tap(page.querySelector('[data-testid="move-skip"]'));
    const own = moved(move, [placed("lio", "e2")]);
    await render(screenAt(speedAt("normal"), own));
    expect(summary()?.textContent).toBe(SUMMARY);
    await wait(1000);
    expect(summary()?.textContent).toBe(SUMMARY);
    expect(again()).toBeNull();
    await render(screenAt(speedAt("normal"), moved(own, [spent, placed("sae", "w1")], yesNo)));
    await wait(100);
    expect(summary()).toBeNull();
    for (let beat = 0; beat < 3; beat++) await wait(700);
    expect(summary()?.textContent).toMatch(/^SAE played for 2 points: /);
    expect(summary()?.textContent).not.toBe(SUMMARY);
  });

  it("stays while the player's own intervention plays, whose draw comes first and names no side", async () => {
    const move = await rivalMoves();
    await tap(page.querySelector('[data-testid="move-skip"]'));
    const drawn: GameEvent = { kind: "contingencyDrawn", visibility: "public", deck: "lio", value: 5 };
    const hit: GameEvent = {
      kind: "intervened",
      visibility: "public",
      side: "lio",
      country: "e1",
      stability: 1,
      points: 1,
      draw: 5,
      result: 4,
      removed: 3,
      added: 1,
    };
    await render(screenAt(speedAt("normal"), moved(move, [drawn, hit])));
    expect(lineNow()).not.toBeNull();
    expect(summary()?.textContent).toBe(SUMMARY);
    for (let beat = 0; beat < 4; beat++) await wait(1500);
    expect(summary()?.textContent).toBe(SUMMARY);
  });

  it("is never there for the player's own move", async () => {
    const start = quiet();
    await render(screenAt(speedAt("instant"), start));
    await render(screenAt(speedAt("instant"), moved(start, [placed("lio", "e2")])));
    expect(summary()).toBeNull();
  });

  it("is there after a reload, from the frame's own events", async () => {
    const played: GameEvent = { kind: "cardPlayed", visibility: "public", side: "sae", card: "c2", as: "points" };
    await render(screenAt(speedAt("normal"), moved(quiet(), [played, spent, placed("sae", "e2")], yesNo, after)));
    expect(summary()?.textContent).toBe(`SAE played ${cardName("c2")} for 2 points: Dunmoor +1.`);
    expect(again()).toBeNull();
  });

  it("names no play after a reload when the frame's points can be those of the player's own card", async () => {
    await render(screenAt(speedAt("normal"), moved(quiet(), [spent, placed("sae", "e2")], yesNo, after)));
    expect(summary()?.textContent).toBe("For SAE: Dunmoor +1.");
  });
});

describe("the log's grouping and outline (#892)", () => {
  /** The frame's events as the log has them, in lines that name their side and countries. */
  const logOf = (frame: Frame, events: GameEvent[]) =>
    events.map((event) => logEntry(event, { card: cardName, era: eraText, ...mapNames(frame.view.public) }));

  async function withLog() {
    const start = quiet();
    const events = [spent, placed("sae", "e2"), placed("sae", "e1"), placed("lio", "w1")];
    const frame = moved(start, events);
    await render(screenAt(speedAt("instant"), frame, { log: logOf(frame, events) }));
    return frame;
  }

  const heads = (): string[] =>
    [...page.querySelectorAll<HTMLElement>(".game-log li")].flatMap((li) => (li.dataset.head ? [li.dataset.head] : []));
  const outlines = (): HTMLElement[] => [...page.querySelectorAll<HTMLElement>(".log-outline")];

  it("puts a move's lines together under the side that made them", async () => {
    await withLog();
    expect(heads()).toEqual(["SAE", "LIO"]);
    // One list item for each line, the head on a move's first.
    const lines = [...page.querySelectorAll<HTMLElement>(".game-log li")].map((li) => li.dataset.head ?? "");
    expect(lines).toEqual(["SAE", "", "", "LIO"]);
  });

  it("starts no group at a draw's line or a shown hand's line in the middle of a move", async () => {
    const start = quiet();
    const events: GameEvent[] = [
      spent,
      placed("sae", "e2"),
      { kind: "cardDrawnHidden", visibility: "public", side: "lio" },
      { kind: "handRevealedHidden", visibility: "public", side: "lio", cards: 2 },
      placed("sae", "e1"),
    ];
    const frame = moved(start, events);
    await render(screenAt(speedAt("instant"), frame, { log: logOf(frame, events) }));
    expect(heads()).toEqual(["SAE"]);
  });

  it("outlines a line's countries on the map when tapped, and clears them when tapped again", async () => {
    await withLog();
    // The lines with a button: Dunmoor (e2), Birchmark (e1) and LIO's in w1; the points line has none.
    expect(lit()).toEqual(["e1", "e2", "w1"]);
    expect(outlines()[0]!.getAttribute("aria-pressed")).toBe("false");
    await tap(outlines()[0]!);
    expect(lit()).toEqual(["e2"]);
    expect(outlines()[0]!.getAttribute("aria-pressed")).toBe("true");
    await tap(outlines()[1]!);
    expect(lit()).toEqual(["e1"]);
    await tap(outlines()[1]!);
    expect(lit()).toEqual(["e1", "e2", "w1"]);
  });

  it("ends the outline with Escape", async () => {
    await withLog();
    await tap(outlines()[0]!);
    expect(lit()).toEqual(["e2"]);
    await press("Escape");
    expect(outlines()[0]!.getAttribute("aria-pressed")).toBe("false");
    expect(lit()).toEqual(["e1", "e2", "w1"]);
  });

  it(
    "lets many frames arrive in one go without queueing an update of its own for each (no render loop)",
    async () => {
      const speed = speedAt("instant");
      const host = document.createElement("div");
      document.body.appendChild(host);
      const root = createRoot(host);
      flushSync(() => root.render(screenAt(speed, quiet())));
      for (let seq = 1; seq <= 400; seq++) flushSync(() => root.render(screenAt(speed, { ...quiet(), seq })));
      expect(host.querySelector(".game")).not.toBeNull();
      // Unmounted in act, then one turn of the event loop: the renders above are outside act, so React has work of its
      // own queued, which would otherwise run after the page is torn down ("window is not defined").
      await act(async () => root.unmount());
      await new Promise((resolve) => setImmediate(resolve));
      host.remove();
    },
    MANY_FRAMES_MS,
  );

  it("gives a line that touched no country no button", async () => {
    await withLog();
    expect(outlines()).toHaveLength(3);
  });
});
