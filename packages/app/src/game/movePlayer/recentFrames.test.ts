// The frames a session keeps for the game screen (recentFrames.ts): the newest last, by seq, at most RECENT_FRAMES.
import type { Frame } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { quiet } from "./test/moveFixture.tsx";
import { RECENT_FRAMES, withRecent } from "./recentFrames.ts";

const at = (seq: number, more: Partial<Frame> = {}): Frame => ({ ...quiet(), seq, ...more });
const seqs = (frames: readonly Frame[]): number[] => frames.map((f) => f.seq);
const keep = (frames: Frame[]): readonly Frame[] => frames.reduce<readonly Frame[]>(withRecent, []);

describe("withRecent", () => {
  it("adds each newer frame last, and keeps only the latest RECENT_FRAMES", () => {
    const frames = Array.from({ length: RECENT_FRAMES + 4 }, (_, i) => at(i + 1));
    const kept = keep(frames);
    expect(kept).toHaveLength(RECENT_FRAMES);
    expect(kept.at(-1)).toBe(frames.at(-1));
    expect(seqs(kept)).toEqual(seqs(frames.slice(-RECENT_FRAMES)));
  });

  it("puts a frame with the last one's seq in its place", () => {
    const again = at(2);
    const kept = keep([at(1), at(2), again]);
    expect(seqs(kept)).toEqual([1, 2]);
    expect(kept.at(-1)).toBe(again);
  });

  it("starts again for an older frame, another match or another viewer", () => {
    expect(seqs(keep([at(4), at(5), at(2)]))).toEqual([2]);
    expect(keep([at(4), at(5, { matchId: "other" })])).toHaveLength(1);
    expect(keep([at(4), at(5, { viewer: "sae" })])).toHaveLength(1);
  });
});
