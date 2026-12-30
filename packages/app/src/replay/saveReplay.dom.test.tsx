// @vitest-environment happy-dom
// "Save replay" in the replay viewer's menu: there only for an owner of the Full Game on a device that can save files,
// never for a replay opened from a file; it hands the device a file that opens again. And a recording this version of
// the game can't draw (a kept replay or a file can be old) says so with a way out, instead of a blank page.
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { PlatformFiles } from "../platform/files.ts";
import { testScreen } from "../test/screen.ts";
import { cardAffiliation, cardName, cardQuestion } from "../testMode/fixture.ts";
import { createVsAiSession } from "../vsAi/session.ts";
import { playOut } from "../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";
import type { ReplayRecording } from "./recording.ts";
import { openReplayFile } from "./replayFile.ts";
import { REPLAY_UNREADABLE } from "./ReplayGuard.tsx";
import { ReplayScreen } from "./ReplayScreen.tsx";
import { SaveReplayContext } from "./saveContext.ts";
import { SAVE_FAILED, SAVE_REPLAY, savedAs } from "./saveReplay.tsx";

const { screen, render, button, press } = testScreen();
const NOW = new Date(2026, 11, 5, 9, 0).getTime();

let recording: ReplayRecording;
beforeAll(async () => {
  const standIn = standInAi();
  const session = createVsAiSession({
    human: "lio",
    gameSeed: "save-replay-seed",
    aiSeed: 5,
    clock: () => 1_700_000_000_000,
    makeAi: standIn.makeAi,
  });
  await playOut(session, standIn);
  recording = session.replay()!;
});

const viewer = (files: PlatformFiles | null, over: { fromFile?: boolean; recording?: ReplayRecording } = {}) => {
  const onClose = vi.fn();
  const node = (
    <SaveReplayContext.Provider value={files === null ? null : { files, clock: () => NOW }}>
      <ReplayScreen
        recording={over.recording ?? recording}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        onClose={onClose}
        {...(over.fromFile ? { fromFile: true } : {})}
      />
    </SaveReplayContext.Provider>
  );
  return { node, onClose };
};

describe("Save replay", () => {
  it("hands the device a file that opens as the same replay, and names it", async () => {
    const saved: { name: string; file: Blob }[] = [];
    await render(viewer({ save: (name, file) => void saved.push({ name, file }) }).node);
    expect(screen.querySelector(".game-menu-body")?.contains(button(SAVE_REPLAY)!)).toBe(true);
    await press(SAVE_REPLAY);
    await vi.waitFor(() => expect(saved).toHaveLength(1));
    await vi.waitFor(() => expect(screen.textContent).toContain(savedAs(saved[0]!.name)));
    expect(saved[0]!.name).toMatch(/^terminal-dusk-2026-12-05-.+\.tdreplay$/);
    expect(await openReplayFile(saved[0]!.file)).toEqual({ ok: true, recording });
  });

  it("says when the device could not save it, and can be pressed again", async () => {
    const save = vi.fn(() => {
      throw new Error("no room");
    });
    await render(viewer({ save }).node);
    await press(SAVE_REPLAY);
    await vi.waitFor(() => expect(screen.textContent).toContain(SAVE_FAILED));
    expect(button(SAVE_REPLAY)!.disabled).toBe(false);
  });

  it("is not there for a player without the Full Game", async () => {
    await render(viewer(null).node);
    expect(button(SAVE_REPLAY)).toBeUndefined();
  });

  it("is not there for a replay opened from a file, which is saved already", async () => {
    await render(viewer({ save: () => {} }, { fromFile: true }).node);
    expect(button(SAVE_REPLAY)).toBeUndefined();
  });
});

describe("a recording this version can't draw", () => {
  it("says so, and Back leaves it", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const first = recording.frames[0]!;
    const broken = { ...recording, frames: [{ ...first, view: { ...first.view, public: {} } }] };
    const { node, onClose } = viewer(null, { recording: broken as unknown as ReplayRecording });
    await render(node);
    expect(screen.querySelector('[role="alert"]')?.textContent).toBe(REPLAY_UNREADABLE);
    await press("Back");
    expect(onClose).toHaveBeenCalledOnce();
  });
});
