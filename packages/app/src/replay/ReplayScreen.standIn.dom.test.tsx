// @vitest-environment happy-dom
// A replay marks the steps the host played for a late side as the live online log does (gameText.ts, #605): a frame
// with `standIn` shows its side's own moves as "Played for LIO (deadline passed): ...", a marked step that moved
// nothing of that side's says "the default answer", and an unmarked step shows no mark.
import type { GameEvent } from "@terminal-dusk/engine";
import { beforeAll, describe, expect, it } from "vitest";
import { eraText, mapNames } from "../displayText.ts";
import { logLine } from "../eventPresentation.ts";
import { testScreen } from "../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { createVsAiSession } from "../vsAi/session.ts";
import { playOut } from "../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";
import { ReplayView } from "./ReplayScreen.tsx";
import type { ReplayRecording } from "./recording.ts";

const { screen, render } = testScreen();
type Frame = ReplayRecording["frames"][number];

let recording: ReplayRecording;
beforeAll(async () => {
  const standIn = standInAi();
  const session = createVsAiSession({
    human: "lio",
    gameSeed: "replay-stand-in-seed-7c2e",
    aiSeed: 5,
    clock: () => 1_700_000_000_000,
    makeAi: standIn.makeAi,
  });
  await playOut(session, standIn);
  const finished = session.replay();
  if (!finished) throw new Error("the fixture game did not leave a replay");
  recording = finished;
});

const lioMove = (e: GameEvent): boolean => e.kind === "cardPlayed" && e.side === "lio";
const namesOf = (f: Frame) => ({ card: cardName, era: eraText, ...mapNames(f.view.public) });

/** The recording with frame `at` marked as played for LIO. */
const markedAt = (at: number): ReplayRecording => ({
  ...recording,
  frames: recording.frames.map((f, i) => (i === at ? { ...f, standIn: "lio" } : f)),
});

/** The log as the replay shows it at step `index`: every line up to that step, from the log drawer's list. */
async function logAt(rec: ReplayRecording, index: number): Promise<string[]> {
  await render(
    <ReplayView
      recording={rec}
      label={cardName}
      question={cardQuestion}
      affiliation={cardAffiliation}
      index={index}
      onGo={() => {}}
      onClose={() => {}}
    />,
  );
  return [...screen.querySelectorAll('ol[aria-label="Log entries"] li')].map((li) => li.textContent ?? "");
}

describe("a replay's stand-in marks", () => {
  it("shows a marked step's own LIO move as played for LIO, deadline passed", async () => {
    const at = recording.frames.findIndex((f) => f.events.some(lioMove));
    expect(at).toBeGreaterThan(0);
    const frame = recording.frames[at]!;
    const line = logLine(frame.events.find(lioMove)!, namesOf(frame));
    const log = await logAt(markedAt(at), at);
    expect(log).toContain(`Played for LIO (deadline passed): ${line}`);
  });

  it('says "the default answer" for a marked step with no LIO move of its own', async () => {
    const at = recording.frames.findIndex((f, i) => i > 0 && !f.events.some(lioMove) && f.events.length > 0);
    expect(at).toBeGreaterThan(0);
    const log = await logAt(markedAt(at), at);
    expect(log).toContain("Played for LIO (deadline passed): the default answer");
  });

  it("shows no mark when no step is marked", async () => {
    const log = await logAt(recording, recording.frames.length - 1);
    expect(log.length).toBeGreaterThan(0);
    expect(log.some((line) => line.includes("deadline passed"))).toBe(false);
  });
});
