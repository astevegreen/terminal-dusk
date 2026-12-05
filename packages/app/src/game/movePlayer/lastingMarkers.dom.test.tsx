// @vitest-environment happy-dom
// The chips of the lasting markers (#920): once a card sets one of the eight lasting markers, a chip names it for the
// rest of the game (from the frame, so a reload shows it too) and opens the card that set it; it comes in, pulsing,
// on the beat of the marker event that sets it.
import type { GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cardName } from "../../testMode/fixture.ts";
import { onOpenCardAsked } from "../openCard.ts";
import { testScreen } from "../../test/screen.ts";
import { moved, quiet, screenAt, speedAt, tap, wait } from "./test/moveFixture.tsx";

const { screen: page, render } = testScreen();

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** `frame` with these lasting markers set. */
const marked = (frame: Frame, markers: string[]): Frame => ({
  ...frame,
  view: { ...frame.view, public: { ...frame.view.public, markers } },
});
const set = (label: string): GameEvent => ({ kind: "marker", visibility: "public", label, lasting: true });

const markerChips = (): HTMLElement[] => [...page.querySelectorAll<HTMLElement>(".lasting-chip[data-marker]")];
const named = (): string[] => markerChips().map((chip) => chip.textContent ?? "");

describe("the chips of the lasting markers (#920)", () => {
  it("shows no chip before a marker is set", async () => {
    await render(screenAt(speedAt("normal"), marked(quiet(), [])));
    expect(markerChips()).toEqual([]);
  });

  it("names a marker once it is set, and keeps it on a screen opened on a later frame (a reload)", async () => {
    await render(screenAt(speedAt("normal"), marked(quiet(), ["intervention fatigue", "union founded"])));
    expect(named()).toEqual(["Intervention fatigue", "Union founded"]);
    expect(markerChips().map((chip) => chip.dataset.card)).toEqual(["e1-sae-001", "e1-lio-001"]);
    // The test screen names cards its own way (testMode/fixture.ts); the chip says the setting card's name.
    expect(markerChips()[0]!.getAttribute("aria-label")).toBe(
      `Intervention fatigue: lasting, from ${cardName("e1-sae-001")}. Open the card`,
    );
  });

  it("opens the card that set the marker when its chip is tapped", async () => {
    await render(screenAt(speedAt("normal"), marked(quiet(), ["proxy war"])));
    const asked: string[] = [];
    const stop = onOpenCardAsked(document, (card) => asked.push(card));
    await tap(markerChips()[0]!);
    stop();
    expect(asked).toEqual(["e3-sae-008"]);
  });

  it("comes in, pulsing, on the beat of the marker event that sets it, and then stays", async () => {
    const start = marked(quiet(), []);
    await render(screenAt(speedAt("normal"), start));
    await render(screenAt(speedAt("normal"), marked(moved(start, [set("precedent set")]), ["precedent set"])));
    expect(named()).toEqual(["Precedent set"]);
    expect(markerChips()[0]!.dataset.beat).toBe("pulse");
    await wait(700);
    expect(named()).toEqual(["Precedent set"]);
    expect(markerChips()[0]!.dataset.beat).toBeUndefined();
  });

  it("moves nothing at Instant: the chip follows the frame", async () => {
    const start = marked(quiet(), []);
    await render(screenAt(speedAt("instant"), start));
    await render(screenAt(speedAt("instant"), marked(moved(start, [set("precedent set")]), ["precedent set"])));
    expect(named()).toEqual(["Precedent set"]);
    expect(markerChips()[0]!.dataset.beat).toBeUndefined();
  });

  it("names a marker no known card sets, with nothing to open", async () => {
    await render(screenAt(speedAt("normal"), marked(quiet(), ["a test label"])));
    expect(named()).toEqual(["A test label"]);
    expect(markerChips()[0]!.tagName).toBe("SPAN");
    expect(markerChips()[0]!.dataset.card).toBeUndefined();
  });
});
