// A replay marks the steps the host played for a late side (Decision (architect) on the replay stand-in follow-up):
// the stand-in records its answers' place in the log in the secret, later steps keep that record, and the archive
// marks exactly those answers' frames with `standIn`, as the live frames were.
import { describe, expect, it } from "vitest";
import { hostArchive } from "./hostArchive.ts";
import { standIn } from "./hostStandIn.ts";
import { clockOf, DAY, startedWith, swept } from "./test/clock.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import { NOW, ruleset } from "./test/match.ts";
import { accept, nextSide, submissionFor } from "./test/play.ts";
import type { HostResult, ReplayArchive } from "./types.ts";

/** LIO's deadline for the opening pick, which it got at NOW. */
const PICK_DUE = NOW + DAY;

/** SAE picks; LIO, absent, is stood in for at its deadline (its pick and its play); then both play on to the end. */
function stoodInThenPlayedOut(): { before: HostResult; stood: HostResult; done: HostResult } {
  const start = startedWith("defaultAnswer");
  const before = deepFreeze(accept(start, submissionFor(start, "sae"), NOW + 1));
  const stood = deepFreeze(swept(before, PICK_DUE));
  let done = stood;
  let now = PICK_DUE;
  while (done.record.status.kind === "active") {
    now += 1;
    done = accept(done, submissionFor(done, nextSide(done)), now);
  }
  return { before, stood, done };
}

function archiveOf(host: HostResult): ReplayArchive {
  const r = hostArchive(ruleset, host.record, host.secret);
  if (!r.ok) throw new Error(`hostArchive failed: ${r.error.code} ${r.error.message ?? ""}`);
  return r.value;
}

describe("the replay's stand-in marks", () => {
  it("the stand-in records where its answers sit in the log, and later submits keep the record", () => {
    const { before, stood, done } = stoodInThenPlayedOut();
    const count = stood.secret.log.length - before.secret.log.length;
    expect(count).toBeGreaterThanOrEqual(2); // the pick and the play: a run of more than one answer
    expect(stood.secret.standIns).toEqual([{ side: "lio", start: before.secret.log.length, count }]);
    expect(before.secret.standIns).toBeUndefined();
    expect(done.secret.standIns).toEqual(stood.secret.standIns);
  });

  it("marks exactly the stand-in answers' frames with the covered side, and no other frame has the key", () => {
    const { before, stood, done } = stoodInThenPlayedOut();
    const archive = archiveOf(done);
    const first = before.secret.log.length;
    const last = stood.secret.log.length - 1;
    // Frame 0 is the new game; frame i + 1 follows log answer i.
    archive.frames.forEach((frame, f) => {
      const answer = f - 1;
      if (answer >= first && answer <= last) expect(frame.standIn).toBe("lio");
      else expect("standIn" in frame).toBe(false);
    });
  });

  it("a stand-in cut short by its answer limit records one run, and the next sweep a second that follows on", () => {
    const start = startedWith("defaultAnswer");
    const before = deepFreeze(accept(start, submissionFor(start, "sae"), NOW + 1));
    const cut = standIn(ruleset, before.record, before.secret, clockOf(before), "lio", PICK_DUE, 1);
    if (!cut.ok) throw new Error(`expected ok, got ${cut.error.code}`);
    const first = { side: "lio", start: before.secret.log.length, count: 1 };
    expect(cut.value.secret.standIns).toEqual([first]);
    const rest = swept(deepFreeze(cut.value), PICK_DUE);
    const count = rest.secret.log.length - cut.value.secret.log.length;
    expect(count).toBeGreaterThanOrEqual(1);
    expect(rest.secret.standIns).toEqual([first, { side: "lio", start: first.start + 1, count }]);
  });

  it("a secret with no stand-in record (one stored before this change) builds an unmarked archive that checks out", () => {
    const { done } = stoodInThenPlayedOut();
    const older = { seed: done.secret.seed, setup: done.secret.setup, state: done.secret.state, log: done.secret.log };
    const r = hostArchive(ruleset, done.record, older);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.frames.some((frame) => "standIn" in frame)).toBe(false);
  });
});
