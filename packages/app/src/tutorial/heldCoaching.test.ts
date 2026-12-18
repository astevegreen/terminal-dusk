// The coach's memory of the coaching each step came with (#885): it finds the coaching of the latest step at or before
// the one the screen shows, and forgets steps long gone.
import { describe, expect, it } from "vitest";
import { INSTANT_HOLD_MS, coachingAt, instantHoldLeft, remember } from "./heldCoaching.ts";
import { NO_COACHING } from "./tutorialMatch.ts";
import type { TutorialCoaching } from "./tutorialMatch.ts";

const said = (text: string): TutorialCoaching => ({ ...NO_COACHING, text, step: text });

describe("the coaching kept for each step (#885)", () => {
  it("gives the coaching of the latest step at or before the one shown", () => {
    const kept = new Map<number, TutorialCoaching>();
    remember(kept, 3, said("three"));
    remember(kept, 5, said("five"));
    expect(coachingAt(kept, 3)?.text).toBe("three");
    expect(coachingAt(kept, 4)?.text).toBe("three");
    expect(coachingAt(kept, 9)?.text).toBe("five");
    expect(coachingAt(kept, 2)).toBeUndefined();
  });

  it("keeps the newest coaching for a step it sees again", () => {
    const kept = new Map<number, TutorialCoaching>();
    remember(kept, 3, said("old"));
    remember(kept, 3, said("new"));
    expect(coachingAt(kept, 3)?.text).toBe("new");
  });

  it("forgets steps more than 64 behind the newest", () => {
    const kept = new Map<number, TutorialCoaching>();
    remember(kept, 1, said("one"));
    remember(kept, 65, said("sixty-five"));
    expect(kept.has(1)).toBe(true);
    remember(kept, 66, said("sixty-six"));
    expect(kept.has(1)).toBe(false);
    expect(coachingAt(kept, 66)?.text).toBe("sixty-six");
  });
});

describe("the Log step at Instant (owner, 13 Dec 2026)", () => {
  const log: TutorialCoaching = { ...said("Both sides see every draw."), piece: "log" };
  const next = said("Your turn");

  it("stays up for the rest of INSTANT_HOLD_MS, whatever came next", () => {
    expect(instantHoldLeft({ coaching: log, since: 1000 }, next, true, 1030)).toBe(INSTANT_HOLD_MS - 30);
    expect(instantHoldLeft({ coaching: log, since: 1000 }, next, true, 1000 + INSTANT_HOLD_MS)).toBe(0);
  });

  it("holds nothing at the other speeds, for another piece, or when the step is the same", () => {
    expect(instantHoldLeft({ coaching: log, since: 1000 }, next, false, 1030)).toBe(0);
    expect(instantHoldLeft({ coaching: said("x"), since: 1000 }, next, true, 1030)).toBe(0);
    expect(instantHoldLeft({ coaching: log, since: 1000 }, log, true, 1030)).toBe(0);
    expect(instantHoldLeft(null, next, true, 1030)).toBe(0);
  });
});
