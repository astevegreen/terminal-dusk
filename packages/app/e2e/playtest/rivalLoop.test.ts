// The scripted rival's loop (#1238): when it carries on, when it gives up, and what it says of it.
import { describe, expect, it } from "vitest";
import { MAX_FAILURES, MAX_PROBLEMS, capped, playOn } from "./rivalLoop.ts";
import type { Look, RivalEnd } from "./rivalLoop.ts";

/** Plays these looks in order, an Error being a mistake; the rival is stopped when they run out. */
async function play(looks: (Look | Error)[]) {
  const report = { ended: "still playing" as RivalEnd, problems: [] as string[] };
  let at = 0;
  let freshPages = 0;
  await playOn({
    look: async () => {
      const next = looks[at++]!;
      if (next instanceof Error) throw next;
      return next;
    },
    startAgain: () => Promise.resolve(++freshPages),
    pause: async () => {},
    stopped: () => at >= looks.length,
    report,
  });
  return { ...report, looked: at, freshPages };
}

const mistake = new Error("every choice was refused\nwith a stack");
const times = <T>(n: number, ...items: T[]): T[] => Array.from({ length: n }, () => items).flat();

describe("the scripted rival's loop", () => {
  it("gives up on a question it can never answer, though it gets back into the game each time", async () => {
    const played = await play(times<Look | Error>(50, mistake, "waiting"));
    expect(played.ended).toBe("gave up");
    expect(played.problems).toEqual(times(MAX_FAILURES, "every choice was refused"));
    expect(played.freshPages).toBe(MAX_FAILURES - 1);
  });

  it("plays on through mistakes it gets past", async () => {
    const played = await play([...times<Look | Error>(MAX_FAILURES * 2, mistake, "moved"), "over", "waiting"]);
    expect(played).toMatchObject({ ended: "game over", freshPages: MAX_FAILURES * 2 });
  });

  it("does not report the page closing under it when it is stopped", async () => {
    expect(await play(["moved", mistake])).toMatchObject({ ended: "still playing", problems: [], freshPages: 0 });
  });

  it("keeps the report short", () => {
    const few = times(MAX_PROBLEMS, "x");
    expect(capped(few)).toEqual(few);
    expect(capped([...few, "y", "z"])).toEqual([...few, "and 2 more"]);
  });
});
