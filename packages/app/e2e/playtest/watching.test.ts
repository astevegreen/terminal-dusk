// What a tester is shown of a move that plays at Normal speed (watching.ts), on a clock the test moves.
import { describe, expect, it } from "vitest";
import { MAX_PICTURES, ONLINE_START_MS, WAITS_MS, WATCH_MS, watchMove } from "./watching.ts";

/** Watches a move whose beats are [banner line, ms]; gives the lines pictured and when the watching ended. */
async function watched(beats: readonly (readonly [string | null, number])[], startsWithin?: number) {
  let time = 0;
  const pictured: (string | null)[] = [];
  const lineAt = (): string | null => {
    let end = 0;
    for (const [line, ms] of beats) if (time < (end += ms)) return line;
    return null;
  };
  const lines = await watchMove({
    ...(startsWithin === undefined ? {} : { startsWithin }),
    beat: () => Promise.resolve(lineAt()),
    sleep: (ms) => {
      time += ms;
      return Promise.resolve();
    },
    now: () => time,
    picture: () => {
      pictured.push(lineAt());
      return Promise.resolve();
    },
  });
  return { pictured, time, lines };
}

describe("watchMove", () => {
  it("pictures a result held for 2 seconds once, and not the quick beats round it", async () => {
    const { pictured, time } = await watched([
      ["You spend 2 points", 350],
      ["Intervened in Syria", 2000],
      ["SAE to play", 700],
    ]);
    expect(pictured).toEqual(["Intervened in Syria"]);
    expect(time).toBeGreaterThanOrEqual(3050);
    expect(time).toBeLessThan(3600);
  });

  it("ends almost at once when no move plays", async () => {
    expect(await watched([])).toEqual({ pictured: [], time: 300, lines: [] });
  });

  it("gives the words of every beat in order, the quick ones too, and a line that comes twice twice", async () => {
    const { lines } = await watched([
      ["SAE plays Pipeline Deal", 700],
      ["SAE placed 1 influence in Poland", 700],
      ["Intervened in Syria", 2000],
      [null, 100],
      ["Intervened in Syria", 700],
    ]);
    expect(lines).toEqual([
      "SAE plays Pipeline Deal",
      "SAE placed 1 influence in Poland",
      "Intervened in Syria",
      "Intervened in Syria",
    ]);
  });

  it("goes on over the short gap between two frames", async () => {
    const { pictured } = await watched([
      ["One", 350],
      [null, 150],
      ["Two, held", 2000],
    ]);
    expect(pictured).toEqual(["Two, held"]);
  });

  it("waits for a move that starts late online, and not for ever when none comes", async () => {
    const late = [
      [null, 1500],
      ["Intervened in Syria", 2000],
    ] as const;
    expect((await watched(late)).pictured).toEqual([]);
    const online = await watched(late, ONLINE_START_MS);
    expect(online.pictured).toEqual(["Intervened in Syria"]);
    // Once a move has shown, its end is seen as quickly as ever.
    expect(online.time).toBeLessThan(4000);
    expect((await watched([], ONLINE_START_MS)).time).toBeLessThan(2500);
  });

  it("stops at a beat that waits for a tap, so the tester can answer it", async () => {
    const { pictured, time } = await watched([["Escalation crisis", 600_000]]);
    expect(pictured).toEqual(["Escalation crisis"]);
    expect(time).toBe(WAITS_MS);
  });

  it("keeps a few pictures at most, and never watches for ever", async () => {
    const { pictured, time } = await watched(Array.from({ length: 100 }, (_, i) => [`Beat ${i}`, 2000] as const));
    expect(pictured).toHaveLength(MAX_PICTURES);
    expect(time).toBe(WATCH_MS);
  });
});
