// The recap and the log of an era's event (#1106): both name the event, and nothing credits it to a player. The move
// is read as the screen reads it: its frames go through the move player's queue, then into the recap.
import type { GameEvent, Viewer } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { eraText, mapNames } from "../../displayText.ts";
import { logEntry } from "../../eventPresentation.ts";
import { groupHeads } from "../gameLog.tsx";
import { EVENT_EVENTS, TEST_EVENT, during, eventFrame, label, lastTurn, placing } from "../test/eraEventKit.ts";
import { recapLines } from "./moveNotes.ts";
import { receive, start, walkClosed } from "./moveQueue.ts";
import type { MoveOptions, MoveState } from "./moveQueue.ts";

const instant: MoveOptions = { pace: "live", walks: true, instant: true };

/** The recap's lines once the screen has shown `frames` in turn, closing each walk that opens. */
function recapAfter(first: Frame, ...frames: Frame[]): string[] {
  let state: MoveState = start(first);
  for (const frame of frames) state = walkClosed(receive(state, frame, instant), instant);
  return recapLines(state, label) ?? [];
}

const placedBy = (side: "lio" | "sae", country: string): GameEvent => ({
  kind: "influencePlaced",
  visibility: "public",
  side,
  country,
  cost: 1,
});

/** The next frame of the event: `side` placed in `country`, and `then` places next. */
function after(frame: Frame, events: GameEvent[], then: "lio" | "sae", points: number): Frame {
  return { ...during(frame, frame.viewer, then, points), seq: frame.seq + 1, events };
}

/** The frame that ends the event: no event is running and no program is left. */
function ended(frame: Frame, events: GameEvent[]): Frame {
  const pub = { ...frame.view.public, pending: [], stack: [] };
  delete pub.eraEvent;
  return { ...frame, seq: frame.seq + 1, events, decision: null, view: { ...frame.view, public: pub } };
}

/** Every line that names a side as doing something, rather than the event. */
const credited = (lines: readonly string[]): string[] =>
  lines.filter((line) => /played|reaction|lead card|'s move|'s event|to spend/.test(line));

describe("an era's event in the recap", () => {
  it.each(["lio", "sae"] as const)("names the event to %s as the era starts, crediting no player", (viewer: Viewer) => {
    const lines = recapAfter(lastTurn(viewer), eventFrame(viewer, false));
    expect(lines[0]).toBe(`${TEST_EVENT.name} happens.`);
    expect(lines.join(" ")).toContain(TEST_EVENT.name);
    expect(credited(lines)).toEqual([]);
  });

  it("tells the rival's placing under the event's name, not as its own play", () => {
    const start = eventFrame("lio", false);
    const one = after(start, [placedBy("sae", "w1")], "sae", 2);
    const two = after(one, [placedBy("sae", "w2")], "sae", 1);
    const done = ended(two, [placedBy("sae", "w2")]);
    const lines = recapAfter(lastTurn("lio"), start, one, two, done);
    expect(lines).toContain(`${TEST_EVENT.name} happens.`);
    expect(lines).toContain(`${TEST_EVENT.name}, SAE placed: Alderland +1, Cedaria +2.`);
    expect(credited(lines)).toEqual([]);
  });

  it.each([
    { order: "the rival places first", then: "sae" },
    { order: "the viewer places first", then: "lio" },
  ] as const)("tells the event after the viewer's own last action in the rival's play, when $order", ({ then }) => {
    const before = lastTurn("lio");
    const played: GameEvent = { kind: "cardPlayed", visibility: "public", side: "sae", card: "c1", as: "points" };
    const asked = { ...before, seq: before.seq + 1, events: [played], decision: { ...placing("lio"), id: "answer" } };
    const starts = EVENT_EVENTS.map((event) => (event.kind === "pointsSpent" ? { ...event, side: then } : event));
    const start = after(asked, [placedBy("lio", "w2"), ...starts], then, 3);
    const lines = recapAfter(before, asked, start);
    expect(lines).toContain(`${TEST_EVENT.name} happens.`);
    expect(lines).toContain("LIO gained 1 influence in Alderland.");
    expect(lines).toContain("SAE gained 1 influence in Alderland.");
  });

  it("names the event for the placing of the side that goes second, after the viewer's own", () => {
    // SAE watches LIO place second: the frame that asked SAE is behind it, so only the event's placing is left.
    const start = during({ ...eventFrame("sae", false), events: [...EVENT_EVENTS] }, "sae", "sae", 1);
    const mine = after(
      start,
      [placedBy("sae", "w1"), { kind: "pointsSpent", visibility: "public", side: "lio", amount: 2 }],
      "lio",
      2,
    );
    const theirs = after(mine, [placedBy("lio", "w2")], "lio", 1);
    const done = ended(theirs, [placedBy("lio", "w2")]);
    const lines = recapAfter(lastTurn("sae"), start, mine, theirs, done);
    expect(lines).toContain(`${TEST_EVENT.name}, LIO placed: Cedaria +2.`);
    expect(credited(lines)).toEqual([]);
  });
});

describe("a screen that opens while an event's points are placed", () => {
  it("makes the frames after it wait until the event's panel is closed", () => {
    const opened = eventFrame("lio", false);
    const next = after(opened, [placedBy("sae", "w1")], "sae", 2);
    const waiting = receive(start(opened), next, instant);
    expect(waiting.shown).toBe(opened);
    expect(walkClosed(waiting, instant).shown).toBe(next);
  });
});

describe("an era's event in the log", () => {
  const names = () => ({ card: label, era: eraText, ...mapNames(eventFrame("lio").view.public) });
  const line = (event: GameEvent) => logEntry(event, names());

  it("says the event happens, naming its card and no side", () => {
    const entry = line(EVENT_EVENTS[1]!);
    expect(entry.text).toBe(`${TEST_EVENT.name} happens.`);
    expect(entry.side).toBeUndefined();
    expect(entry.parts).toContainEqual({ card: TEST_EVENT.id, name: TEST_EVENT.name });
  });

  it("starts a group of its own, under no side's head", () => {
    const log = [placedBy("lio", "w1"), ...EVENT_EVENTS, placedBy("lio", "w2")].map(line);
    const heads = groupHeads(log);
    expect(heads[0]).toEqual({ side: "lio", text: "LIO" });
    expect(heads[2]).toEqual({ text: TEST_EVENT.name });
    // Its changes join it; the placing that follows starts the side's group again, though LIO moved just before.
    expect(heads.slice(3, 6)).toEqual([null, null, null]);
    expect(heads.at(-2)).toEqual({ side: "sae", text: "SAE" });
    expect(heads.at(-1)).toEqual({ side: "lio", text: "LIO" });
  });
});
