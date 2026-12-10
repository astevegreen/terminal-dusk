// The words of one row on the Replays screen: the side played, the result as My games reads it, and when it ended.
import { describe, expect, it } from "vitest";
import { endedText, replayLine } from "./replaysText.ts";

/** A local time on a given day, so the calendar-day count does not hang on the test machine's time zone. */
const at = (day: number, hour: number): number => new Date(2026, 11, day, hour, 0, 0).getTime();

describe("endedText", () => {
  it("says today for a game that ended earlier today, however few hours ago", () => {
    expect(endedText(at(10, 0), at(10, 23))).toBe("Ended today");
  });
  it("says yesterday for a game that ended the day before, even an hour ago across midnight", () => {
    expect(endedText(at(9, 23), at(10, 0))).toBe("Ended yesterday");
  });
  it("counts whole calendar days back after that", () => {
    expect(endedText(at(5, 12), at(10, 9))).toBe("Ended 5 days ago");
    expect(endedText(at(8, 1), at(10, 23))).toBe("Ended 2 days ago");
  });
  it("says today for a time just ahead of the device clock", () => {
    expect(endedText(at(10, 12), at(10, 11))).toBe("Ended today");
  });
});

describe("replayLine", () => {
  const now = at(10, 12);
  it("gives the side, the result for that side and when it ended", () => {
    const won = { kind: "over", winner: "sae", reason: "victoryPoints" } as const;
    expect(replayLine({ matchId: "m", mySide: "sae", status: won, updatedAt: at(9, 8) }, now)).toBe(
      "You played SAE. Game over: you won. Ended yesterday",
    );
    expect(replayLine({ matchId: "m", mySide: "lio", status: won, updatedAt: now }, now)).toBe(
      "You played LIO. Game over: you lost. Ended today",
    );
  });
  it("names a deleted opponent, as My games does", () => {
    const draw = { kind: "over", winner: null, reason: "turnLimitReached" } as const;
    expect(replayLine({ matchId: "m", mySide: "lio", status: draw, updatedAt: now, opponentDeleted: true }, now)).toBe(
      "You played LIO. Game over: a draw. Opponent: Deleted player. Ended today",
    );
  });
});
