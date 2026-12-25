// The online game screen's words as tables: time left before a deadline, the extra-deadline note, whose turn.
import { describe, expect, it } from "vitest";
import { RULES_CHANGED_REASON, VOID_REASON } from "@terminal-dusk/host";
import type { Frame } from "@terminal-dusk/host";
import type { OnlineDeadline } from "./matchClock.ts";
import type { GameEvent } from "@terminal-dusk/engine";
import { deadlineDetail, deadlineText, logLines, standInEntry, standInLine, timeLeft, turnText } from "./gameText.ts";

describe("standInLine: a marked log line for a move the host made for a late side (#605)", () => {
  it("names the side and the deadline, then the ordinary line", () => {
    expect(standInLine("lio", "Placed 1 influence in Poland")).toBe(
      "Played for LIO (deadline passed): Placed 1 influence in Poland",
    );
  });
});

describe("standInEntry: a stand-in mark on a log line whose card names open the card (#775)", () => {
  it("marks the words as standInLine does and keeps the card names as cards, after the mark", () => {
    const line = { text: "LIO discarded Card A1.", parts: ["LIO discarded ", { card: "a1", name: "Card A1" }, "."] };
    expect(standInEntry("lio", line)).toEqual({
      text: standInLine("lio", "LIO discarded Card A1."),
      parts: ["Played for LIO (deadline passed): ", "LIO discarded ", { card: "a1", name: "Card A1" }, "."],
    });
  });
  it("leaves a plain line plain", () => {
    expect(standInEntry("sae", "the default answer")).toBe(standInLine("sae", "the default answer"));
  });
});

describe("logLines: inside a stand-in run only the late side's own moves are marked (#616)", () => {
  const lineOf = (e: GameEvent): string => `${e.kind}${"side" in e ? ` ${String(e.side)}` : ""}`;
  const mark = (line: string): string => standInLine("lio", line);
  const pub = "public" as const;
  const events = [
    { kind: "cardDrawnHidden", visibility: pub, side: "lio" },
    { kind: "influencePlaced", visibility: pub, side: "sae", country: "c1", cost: 1 },
    { kind: "pointsSpent", visibility: pub, side: "lio", amount: 2 },
    { kind: "influencePlaced", visibility: pub, side: "lio", country: "c2", cost: 1 },
    { kind: "regionScored", visibility: pub },
    { kind: "eraStarted", visibility: pub, era: "late", cardsAdded: 3 },
    { kind: "playPassed", visibility: pub, side: "lio" },
  ] as unknown as GameEvent[];

  it("marks the LIO run's own moves only: draws, scoring, the rival's placement and a pass read as usual", () => {
    expect(logLines(events, [{ side: "lio", start: 0, count: events.length }], lineOf)).toEqual([
      "cardDrawnHidden lio",
      "influencePlaced sae",
      "pointsSpent lio",
      mark("influencePlaced lio"),
      "regionScored",
      "eraStarted",
      "playPassed lio",
    ]);
  });

  it("marks a discard by who made it: a forced one from the late side's hand is the rival's move, not the late side's", () => {
    const forced = { kind: "cardsDiscarded", visibility: pub, side: "lio", by: "sae", cards: ["a1"] } as GameEvent;
    const own = { kind: "cardsDiscarded", visibility: pub, side: "lio", by: "lio", cards: ["a1"] } as GameEvent;
    const line = (e: GameEvent): string => `discard ${"by" in e ? e.by : ""}`;
    expect(logLines([forced], [{ side: "lio", start: 0, count: 1 }], line)).toEqual([
      "discard sae",
      mark("the default answer"),
    ]);
    expect(logLines([own], [{ side: "lio", start: 0, count: 1 }], line)).toEqual([mark("discard lio")]);
  });

  it("marks no fixed change a card makes, by either name in it: nobody chose it", () => {
    const changed: GameEvent = {
      kind: "influenceChanged",
      visibility: pub,
      side: "lio",
      country: "c2",
      change: -1,
      source: "l1",
      by: "lio",
    };
    const run = [events[3]!, changed];
    expect(logLines(run, [{ side: "lio", start: 0, count: 2 }], lineOf)).toEqual([
      mark("influencePlaced lio"),
      "influenceChanged lio",
    ]);
  });

  it("a run with none of its events marked gets one line after it, naming no card", () => {
    const head = events.slice(0, 2);
    expect(logLines([...head, events[4]!], [{ side: "lio", start: 0, count: 2 }], lineOf)).toEqual([
      "cardDrawnHidden lio",
      "influencePlaced sae",
      mark("the default answer"),
      "regionScored",
    ]);
  });

  it("a run with no events at all gets that line where it falls; no runs means no marks", () => {
    const two = events.slice(2, 4);
    expect(logLines(two, [{ side: "lio", start: 0, count: 0 }], lineOf)).toEqual([
      mark("the default answer"),
      "pointsSpent lio",
      "influencePlaced lio",
    ]);
    expect(logLines(two, [{ side: "lio", start: 2, count: 0 }], lineOf)).toEqual([
      "pointsSpent lio",
      "influencePlaced lio",
      mark("the default answer"),
    ]);
    expect(logLines(two, undefined, lineOf)).toEqual(["pointsSpent lio", "influencePlaced lio"]);
  });

  it("marks the card the host played for the late side (#890), so a run of only a play needs no default-answer line", () => {
    const played = { kind: "cardPlayed", visibility: pub, side: "lio", card: "l2", as: "event" } as GameEvent;
    const rival = { kind: "cardPlayed", visibility: pub, side: "sae", card: "s2", as: "event" } as GameEvent;
    expect(logLines([rival, played], [{ side: "lio", start: 0, count: 2 }], lineOf)).toEqual([
      "cardPlayed sae",
      mark("cardPlayed lio"),
    ]);
  });
});

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe("timeLeft: how long the waiting side has, from t = at - now", () => {
  const table: [string, number, string][] = [
    ["exactly 24 hours is one day", DAY, "1 day left"],
    ["one day and one hour, both singular", DAY + HOUR, "1 day 1 hour left"],
    ["days and hours, both plural", 2 * DAY + 4 * HOUR, "2 days 4 hours left"],
    ["no hours over whole days leaves the hours out", 2 * DAY, "2 days left"],
    ["days and hours round down", 3 * DAY + 5 * HOUR + 59 * MINUTE, "3 days 5 hours left"],
    ["just under a day is hours", DAY - 1, "23 hours left"],
    ["exactly one hour is singular", HOUR, "1 hour left"],
    ["hours round down", 2 * HOUR + 59 * MINUTE, "2 hours left"],
    ["just under an hour", HOUR - 1, "less than an hour left"],
    ["one millisecond", 1, "less than an hour left"],
    ["exactly 0 is time up", 0, "time is up"],
    ["below 0 is time up", -5 * HOUR, "time is up"],
  ];
  for (const [name, t, text] of table)
    it(`${name}: ${t} ms reads "${text}"`, () => {
      expect(timeLeft(t)).toBe(text);
    });
});

describe("deadlineText: the extra deadline still to come", () => {
  const at = (t: number, rule: OnlineDeadline["rule"], graceLeft: boolean): OnlineDeadline => ({
    side: "lio",
    at: 1_000_000 + t,
    rule,
    days: 3,
    graceLeft,
    now: 1_000_000,
  });
  it("graceThenLoss with grace left adds ', then one extra deadline' after a time left", () => {
    expect(deadlineText(at(2 * DAY + 4 * HOUR, "graceThenLoss", true))).toBe(
      "2 days 4 hours left, then one extra deadline",
    );
    expect(deadlineText(at(HOUR - 1, "graceThenLoss", true))).toBe("less than an hour left, then one extra deadline");
  });
  it("adds nothing once the extension is used, or under lossOnTime", () => {
    expect(deadlineText(at(DAY, "graceThenLoss", false))).toBe("1 day left");
    expect(deadlineText(at(DAY, "lossOnTime", false))).toBe("1 day left");
  });
  it("adds nothing to time is up, at 0 and below", () => {
    expect(deadlineText(at(0, "graceThenLoss", true))).toBe("time is up");
    expect(deadlineText(at(-1, "graceThenLoss", true))).toBe("time is up");
  });
});

describe("deadlineDetail: the deadline in full, for the Details panel (#504)", () => {
  const at = (t: number, rule: OnlineDeadline["rule"], graceLeft: boolean): OnlineDeadline => ({
    side: "lio",
    at: 1_000_000 + t,
    rule,
    days: 3,
    graceLeft,
    now: 1_000_000,
  });
  it("names it as yours when the viewer is the side waited on, with the extra deadline still to come", () => {
    expect(deadlineDetail(at(3 * DAY + 23 * HOUR, "graceThenLoss", true), "lio")).toBe(
      "Your deadline: 3 days 23 hours left, then one extra deadline",
    );
  });
  it("names the other side when it is theirs", () => {
    expect(deadlineDetail(at(DAY, "lossOnTime", false), "sae")).toBe("LIO's deadline: 1 day left");
  });
  it("says when the extra deadline is already used", () => {
    expect(deadlineDetail(at(5 * HOUR, "graceThenLoss", false), "lio")).toBe(
      "Your deadline: 5 hours left, and the extra deadline is used",
    );
  });
  it("says only time is up once it has passed", () => {
    expect(deadlineDetail(at(0, "graceThenLoss", false), "lio")).toBe("Your deadline: time is up");
    expect(deadlineDetail(at(-1, "graceThenLoss", true), "lio")).toBe("Your deadline: time is up");
  });
});

/** A frame with just what turnText reads: the viewer, the pending sides and the status. */
const frameWith = (viewer: Frame["viewer"], pending: ("lio" | "sae")[], status: unknown): Frame =>
  ({ viewer, view: { public: { pending: pending.map((side) => ({ side })), status } } }) as unknown as Frame;
const ACTIVE = { kind: "active" };

describe("turnText", () => {
  it("says Your move, Waiting for the rival's side, and Loading the game", () => {
    expect(turnText({ turn: "mine", frame: frameWith("lio", ["lio"], ACTIVE) })).toBe("Your move");
    expect(turnText({ turn: "rival", frame: frameWith("lio", ["sae"], ACTIVE) })).toBe("Waiting for SAE");
    expect(turnText({ turn: "rival", frame: frameWith("sae", ["lio"], ACTIVE) })).toBe("Waiting for LIO");
    expect(turnText({ turn: "loading", frame: null })).toBe("Loading the game");
  });
  it("says You won, You lost or Draw once the game is over", () => {
    const over = (winner: string | null) => ({ kind: "over", winner, reason: "x" });
    expect(turnText({ turn: "over", frame: frameWith("lio", [], over("lio")) })).toBe("You won");
    expect(turnText({ turn: "over", frame: frameWith("lio", [], over("sae")) })).toBe("You lost");
    expect(turnText({ turn: "over", frame: frameWith("sae", [], over(null)) })).toBe("Draw");
  });
  it.each([VOID_REASON, RULES_CHANGED_REASON])("says Game voided, never Draw, for a game voided as %s", (reason) => {
    const voided = { kind: "over", winner: null, reason };
    for (const viewer of ["lio", "sae"] as const)
      expect(turnText({ turn: "over", frame: frameWith(viewer, [], voided) })).toBe("Game voided");
  });
});
