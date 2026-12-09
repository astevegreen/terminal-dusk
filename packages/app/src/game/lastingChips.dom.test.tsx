// @vitest-environment happy-dom
// A lasting marker's chip comes in on the beat of the event that sets it (#920) and stays for the rest of the move: the
// frame on screen is the one before the move and does not list the marker, so a later beat (Maastricht Treaty, then a
// LIO spend) must not drop the chip until the move ends (follow-up from #939).
import type { GameEvent } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { testScreen } from "../test/screen.ts";
import { MoveNotes } from "./lastingChips.tsx";
import { MoveBeat } from "./movePlayer/movePlaying.ts";
import type { MoveBeatValue } from "./movePlayer/movePlaying.ts";

const { screen: page, render } = testScreen();

const frameWith = (markers: string[]): Frame =>
  ({ view: { public: { modifiers: [], triggers: [], markers } } }) as unknown as Frame;
const setMarker: GameEvent = { kind: "marker", visibility: "public", label: "union founded", lasting: true };
const spent: GameEvent = { kind: "pointsSpent", visibility: "public", side: "lio", amount: 2 };
const beatOf = (event: GameEvent): MoveBeatValue => ({ events: [event] }) as unknown as MoveBeatValue;

const show = (frame: Frame, beat: MoveBeatValue | null) =>
  render(
    <MoveBeat value={beat}>
      <MoveNotes frame={frame} label={(id) => id} />
    </MoveBeat>,
  );
const markers = (): string[] => [...page.querySelectorAll(".lasting-chip")].map((c) => c.getAttribute("data-marker")!);

describe("a lasting marker's chip during a move", () => {
  it("stays on a later beat of the same move, while the frame before the move is still on screen", async () => {
    const held = frameWith([]);
    await show(held, beatOf(setMarker));
    expect(markers()).toEqual(["union founded"]);
    await show(held, beatOf(spent));
    expect(markers()).toEqual(["union founded"]);
    await show(held, null);
    expect(markers()).toEqual(["union founded"]);
  });

  it("is listed once when the frame itself lists the marker, and nothing is held over to a new frame", async () => {
    const held = frameWith([]);
    await show(held, beatOf(setMarker));
    await show(frameWith(["union founded"]), beatOf(spent));
    expect(markers()).toEqual(["union founded"]);
    await show(frameWith([]), beatOf(spent));
    expect(markers()).toEqual([]);
  });
});
