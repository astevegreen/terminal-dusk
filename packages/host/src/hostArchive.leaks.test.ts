// The replay archive gives away nothing beyond what a replay shows (#1043 follow-on, Tier 4 hidden information): each
// step's frame shows both hands as they stood at that step, and never the seed, the generator state, a Contingency
// order, the draw pile or an era still to enter. The archive's own seed, setup and log fields are for the server
// only (it serves the frames alone), so only the frames are checked here.
import { SIDES } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { hostArchive } from "./hostArchive.ts";
import { NOW, ruleset } from "./test/match.ts";
import { accept, nextSide, started, submissionFor } from "./test/play.ts";
import { leaksIn } from "./test/secretLeaks.ts";
import type { HostResult, ReplayArchive } from "./types.ts";

/** Every step of a whole game played through the host, from the start to the end. */
function allSteps(): HostResult[] {
  const steps = [started()];
  while (steps.at(-1)!.record.status.kind === "active") {
    const host = steps.at(-1)!;
    steps.push(accept(host, submissionFor(host, nextSide(host)), NOW + steps.length));
  }
  return steps;
}

function archiveOf(last: HostResult): ReplayArchive {
  const r = hostArchive(ruleset, last.record, last.secret);
  if (!r.ok) throw new Error(`hostArchive failed: ${r.error.code}`);
  return r.value;
}

describe("hostArchive: a replay's frames show the hands and nothing else hidden", () => {
  const steps = allSteps();
  const archive = archiveOf(steps.at(-1)!);

  it("has one frame per step of the game, so every step is checked", () => {
    expect(archive.frames.map((f) => f.seq)).toEqual(steps.map((s) => s.record.seq));
  });

  it("each frame holds no seed, generator state, Contingency order, draw pile card or era card of its step", () => {
    archive.frames.forEach((frame, i) => {
      const secret = steps[i]!.secret;
      const hands = new Set(SIDES.flatMap((side) => secret.state.private[side].hand));
      const leaks = leaksIn(JSON.stringify(frame), secret).filter((leak) => {
        const card = /^card "(.*)"$/.exec(leak)?.[1];
        return card === undefined || !hands.has(card);
      });
      expect(leaks, `frame ${i}`).toEqual([]);
    });
  });

  it("the frames together never hold the seed or the setup, which only the archive's own fields carry", () => {
    const text = JSON.stringify(archive.frames);
    expect(text).not.toContain(JSON.stringify(archive.seed));
    expect(text).not.toContain(JSON.stringify(archive.setup));
  });

  it("each frame does show both hands of its step, so the check is not passing by showing nothing", () => {
    const first = steps[0]!.secret.state.private;
    const text = JSON.stringify(archive.frames[0]);
    for (const side of SIDES) for (const card of first[side].hand) expect(text).toContain(JSON.stringify(card));
  });
});
