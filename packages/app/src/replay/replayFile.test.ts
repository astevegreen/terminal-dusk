// A replay saved to a file (docs/architecture.md, "The free and paid limits"): what goes in, that it opens again the
// same, and that a file from anywhere, which the app must not trust, is refused with a reason and never crashes it.
import { beforeAll, describe, expect, it } from "vitest";
import { createVsAiSession } from "../vsAi/session.ts";
import { playOut } from "../vsAi/test/scriptedHuman.ts";
import { standInAi } from "../vsAi/test/standInAi.ts";
import type { ReplayRecording } from "./recording.ts";
import {
  MAX_EVENTS,
  MAX_FILE_BYTES,
  MAX_FRAMES,
  MAX_HAND,
  openReplayFile,
  packReplay,
  replayFileName,
} from "./replayFile.ts";

const SEED = "replay-file-seed-77c2";
let recording: ReplayRecording;
beforeAll(async () => {
  const standIn = standInAi();
  const session = createVsAiSession({
    human: "lio",
    gameSeed: SEED,
    aiSeed: 5,
    clock: () => 1_700_000_000_000,
    makeAi: standIn.makeAi,
  });
  await playOut(session, standIn);
  recording = session.replay()!;
});

/** `value` as the file format's bytes: gzipped JSON. */
async function zipped(value: unknown): Promise<Blob> {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).blob();
}
const plain = async (file: Blob): Promise<string> =>
  new Response(file.stream().pipeThrough(new DecompressionStream("gzip"))).text();
const fields = async (): Promise<Record<string, unknown>> => JSON.parse(await plain(await packReplay(recording)));

describe("saving", () => {
  it("opens again as the same recording, the AI's difficulty included", async () => {
    expect(recording.aiTier).toBe("medium");
    expect(await openReplayFile(await packReplay(recording))).toEqual({ ok: true, recording });
  });

  it("holds the format, its version and the recording's own fields only, never a seed, setup or move log", async () => {
    const extra = { ...recording, seed: SEED, setup: { a: 1 }, log: [1] } as ReplayRecording;
    const text = await plain(await packReplay(extra));
    expect(Object.keys(JSON.parse(text)).sort()).toEqual(
      ["aiTier", "format", "frames", "matchId", "seedHash", "status", "version"].sort(),
    );
    expect(text).not.toContain(SEED);
  });

  it("is named after the day it was saved and the game, with only characters every device takes", () => {
    const at = new Date(2026, 11, 5, 9, 0).getTime();
    expect(replayFileName("3f2a9c1e5b7d1234567890abcdef", at)).toBe("terminal-dusk-2026-12-05-3f2a9c1e.tdreplay");
    expect(replayFileName("../a:b*c?", at)).toBe("terminal-dusk-2026-12-05-abc.tdreplay");
    expect(replayFileName("???", at)).toBe("terminal-dusk-2026-12-05-game.tdreplay");
  });
});

describe("opening a file that is not a good replay", () => {
  it.each([
    ["an empty file", () => new Blob([])],
    ["a picture or any other file", () => new Blob([new Uint8Array([137, 80, 78, 71, 1, 2, 3])])],
    ["a zipped text", () => zipped("hello")],
    ["zipped JSON of another program", () => zipped({ hello: 1 })],
    ["zipped null", () => zipped("null")],
  ])("%s is not a replay file", async (_, make) => {
    expect(await openReplayFile(await make())).toEqual({ ok: false, why: "notReplay" });
  });

  it("a file cut short is not a replay file", async () => {
    const file = await packReplay(recording);
    expect(await openReplayFile(file.slice(0, file.size / 2))).toEqual({ ok: false, why: "notReplay" });
  });

  it("one saved by a newer version of the game says so", async () => {
    expect(await openReplayFile(await zipped({ ...(await fields()), version: 2 }))).toEqual({
      ok: false,
      why: "newer",
    });
  });

  it("one too large is refused before it is read", async () => {
    let read = false;
    const huge = {
      size: MAX_FILE_BYTES + 1,
      stream: () => {
        read = true;
        return new Blob([]).stream();
      },
    } as unknown as Blob;
    expect(await openReplayFile(huge)).toEqual({ ok: false, why: "tooLarge" });
    expect(read).toBe(false);
  });

  it("a small file that unzips to something enormous is stopped on the way", async () => {
    const file = await zipped(`"${"a".repeat(5000)}"`);
    expect(await openReplayFile(file, 1000)).toEqual({ ok: false, why: "tooLarge" });
  });

  it.each<[string, (f: Record<string, unknown>) => unknown]>([
    ["no match id", (f) => ({ ...f, matchId: 7 })],
    ["no seed hash", (f) => ({ ...f, seedHash: null })],
    ["a game still on", (f) => ({ ...f, status: { kind: "active" } })],
    ["no steps", (f) => ({ ...f, frames: [] })],
    ["steps that are not a list", (f) => ({ ...f, frames: {} })],
    ["more steps than any game has", (f) => ({ ...f, frames: Array(MAX_FRAMES + 1).fill(null) })],
    ["a step that is not a step", (f) => ({ ...f, frames: [null] })],
    ["a step without a view", (f) => ({ ...f, frames: [{ seq: 0, events: [] }] })],
    ["an event without a kind", (f) => ({ ...f, frames: [{ ...(f.frames as object[])[0], events: [{}] }] })],
    ["a stand-in for nobody", (f) => ({ ...f, frames: [{ ...(f.frames as object[])[0], standIn: "me" }] })],
    ["a difficulty that does not exist", (f) => ({ ...f, aiTier: "constructor" })],
  ])("with %s is damaged", async (_, change) => {
    expect(await openReplayFile(await zipped(change(await fields())))).toEqual({ ok: false, why: "damaged" });
  });

  it("with a hand that is not a list of cards is damaged", async () => {
    const f = (await fields()) as { frames: { view: { sides: { sae: { hand: unknown } } } }[] };
    f.frames[1]!.view.sides.sae.hand = [{}];
    expect(await openReplayFile(await zipped(f))).toEqual({ ok: false, why: "damaged" });
  });

  it("with a hand larger than any game's is damaged", async () => {
    const f = (await fields()) as { frames: { view: { sides: { lio: { hand: unknown } } } }[] };
    f.frames[0]!.view.sides.lio.hand = Array(MAX_HAND + 1).fill("e1-neu-001");
    expect(await openReplayFile(await zipped(f))).toEqual({ ok: false, why: "damaged" });
  });

  it("with more events in all than any game has is damaged, however they are spread over its steps", async () => {
    const f = (await fields()) as { frames: { events: unknown[] }[] };
    const real = f.frames.reduce((sum, frame) => sum + frame.events.length, 0);
    expect(real * 5).toBeLessThan(MAX_EVENTS);
    const event = f.frames.flatMap((frame) => frame.events)[0]!;
    for (const at of [0, 1]) f.frames[at]!.events = Array(MAX_EVENTS / 2 + 1).fill(event);
    expect(await openReplayFile(await zipped(f))).toEqual({ ok: false, why: "damaged" });
  });

  it("drops what the format does not name", async () => {
    const opened = await openReplayFile(await zipped({ ...(await fields()), extra: "x" }));
    expect(opened).toEqual({ ok: true, recording });
  });
});
