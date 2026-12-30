// A replay as a file on the player's device (docs/architecture.md, "The free and paid limits"): gzipped JSON of the
// recording's own fields, so never a seed, setup or move log (CLAUDE.md, Never). A file can come from anywhere, so
// opening one trusts nothing: its size is capped before and while it is unzipped, its shape is checked down to each
// step's hands and events, and only the fields named here are kept. What a step's board holds is not checked in full;
// ReplayGuard catches what the viewer can't draw. No function here throws because of a file.
import type { GameStatus } from "@terminal-dusk/engine";
import type { ReplayFrame } from "@terminal-dusk/host";
import type { AiTier } from "../vsAi/aiOpponent.ts";
import type { ReplayRecording } from "./recording.ts";

const FORMAT = "terminal-dusk-replay";
const VERSION = 1;

/** The largest file opened, and the largest it may unzip to: many times a whole game, which is about 30 KB zipped. */
export const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_PLAIN_BYTES = 100 * 1024 * 1024;
/** The most steps a file may hold; a whole game has some hundreds. */
export const MAX_FRAMES = 5000;
/** The most events in all its steps together, and cards in a hand: the viewer draws a line or a card for each. */
export const MAX_EVENTS = 20_000;
export const MAX_HAND = 200;

/** Why a file can't be opened. */
export type OpenRefusal = "notReplay" | "newer" | "tooLarge" | "damaged";
export type OpenedReplay = { ok: true; recording: ReplayRecording } | { ok: false; why: OpenRefusal };

/** The recording as a file's bytes, field by field, so nothing else an object carries is written. */
export async function packReplay(recording: ReplayRecording): Promise<Blob> {
  const { matchId, seedHash, status, frames, aiTier } = recording;
  const text = JSON.stringify({ format: FORMAT, version: VERSION, matchId, seedHash, status, frames, aiTier });
  const bytes = await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
  return new Blob([bytes], { type: "application/octet-stream" });
}

/** "terminal-dusk-2026-12-05-3f2a9c1e.tdreplay": the device's day of saving and the start of its
 * public seed hash, which differs for every game (an AI game's match id is only its map). */
export function replayFileName(seedHash: string, now: number): string {
  const day = new Date(now);
  const two = (n: number): string => String(n).padStart(2, "0");
  const game = seedHash.replaceAll(/[^a-zA-Z0-9]/g, "").slice(0, 8) || "game";
  return `terminal-dusk-${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}-${game}.tdreplay`;
}

/** The file's text, or why there is none: it unzips past `limit` bytes, or it is not a whole gzip file. */
async function unzip(file: Blob, limit: number): Promise<{ text: string } | { why: "tooLarge" | "notReplay" }> {
  try {
    const reader = file.stream().pipeThrough(new DecompressionStream("gzip")).getReader();
    const decoder = new TextDecoder();
    let text = "";
    let size = 0;
    for (let part = await reader.read(); !part.done; part = await reader.read()) {
      size += part.value.byteLength;
      if (size > limit) {
        await reader.cancel().catch(() => {});
        return { why: "tooLarge" };
      }
      text += decoder.decode(part.value, { stream: true });
    }
    return { text: text + decoder.decode() };
  } catch {
    return { why: "notReplay" };
  }
}

type Fields = Record<string, unknown>;
const isFields = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isSide = (value: unknown): boolean => value === "lio" || value === "sae";
const isTier = (value: unknown): value is AiTier => value === "easy" || value === "medium" || value === "hard";

const isStatus = (value: unknown): value is GameStatus =>
  isFields(value) &&
  (value.kind === "active" ||
    (value.kind === "over" && typeof value.reason === "string" && (value.winner === null || isSide(value.winner))));

const isHand = (side: unknown): boolean =>
  isFields(side) &&
  Array.isArray(side.hand) &&
  side.hand.length <= MAX_HAND &&
  side.hand.every((card) => typeof card === "string");

/** One step copied from its own fields, or null when it is not one. */
function frameOf(value: unknown): ReplayFrame | null {
  if (!isFields(value)) return null;
  const { seq, view, events, standIn } = value;
  if (!Number.isInteger(seq) || !isFields(view)) return null;
  const { public: board, sides, counts, meta } = view;
  if (!isFields(board) || !isStatus(board.status) || !isFields(counts) || !isFields(meta)) return null;
  if (!isFields(sides) || !isHand(sides.lio) || !isHand(sides.sae)) return null;
  if (!Array.isArray(events) || !events.every((event) => isFields(event) && typeof event.kind === "string"))
    return null;
  if (standIn !== undefined && !isSide(standIn)) return null;
  const step = { seq, view: { public: board, sides, counts, meta }, events, ...(standIn ? { standIn } : {}) };
  return step as unknown as ReplayFrame;
}

function recordingOf(body: Fields): ReplayRecording | null {
  const { matchId, seedHash, status, frames, aiTier } = body;
  if (typeof matchId !== "string" || typeof seedHash !== "string") return null;
  if (!isStatus(status) || status.kind !== "over") return null;
  if (aiTier !== undefined && !isTier(aiTier)) return null;
  if (!Array.isArray(frames) || frames.length === 0 || frames.length > MAX_FRAMES) return null;
  const steps: ReplayFrame[] = [];
  let events = 0;
  for (const frame of frames) {
    const step = frameOf(frame);
    if (step === null) return null;
    events += step.events.length;
    if (events > MAX_EVENTS) return null;
    steps.push(step);
  }
  return { matchId, seedHash, status, frames: steps, ...(aiTier === undefined ? {} : { aiTier }) };
}

/** Reads a replay file. `limit` is how many bytes it may unzip to; a test gives a small one. */
export async function openReplayFile(file: Blob, limit = MAX_PLAIN_BYTES): Promise<OpenedReplay> {
  if (file.size > MAX_FILE_BYTES) return { ok: false, why: "tooLarge" };
  const unzipped = await unzip(file, limit);
  if ("why" in unzipped) return { ok: false, why: unzipped.why };
  let body: unknown;
  try {
    body = JSON.parse(unzipped.text);
  } catch {
    return { ok: false, why: "notReplay" };
  }
  if (!isFields(body) || body.format !== FORMAT || !Number.isInteger(body.version)) {
    return { ok: false, why: "notReplay" };
  }
  if ((body.version as number) > VERSION) return { ok: false, why: "newer" };
  const recording = recordingOf(body);
  return recording === null ? { ok: false, why: "damaged" } : { ok: true, recording };
}
