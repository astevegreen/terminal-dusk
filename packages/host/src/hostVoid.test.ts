// Voiding a match (the owner's decision of 9 Dec 2026): when account deletion meets a match it can't end, the match
// ends with no winner. The game itself is left as played: the secret, its state and its move log do not change.
import { describe, expect, it } from "vitest";
import { hostSubmit } from "./hostSubmit.ts";
import { hostTimeout } from "./hostTimeout.ts";
import { hostVoid, isVoided, RULES_CHANGED_REASON, VOID_REASON } from "./hostVoid.ts";
import { deepFreeze } from "./test/deepFreeze.ts";
import { NOW, ruleset } from "./test/match.ts";
import { accept, nextSide, started, submissionFor } from "./test/play.ts";
import { leaksFor } from "./test/secretLeaks.ts";
import type { HostResult } from "./types.ts";

const VIEWERS = ["lio", "sae", "spectator"] as const;
const VOIDED = { kind: "over", winner: null, reason: VOID_REASON };

/** A game two steps in, frozen so any change to it throws. */
function midGame(): HostResult {
  const first = started();
  const second = accept(first, submissionFor(first, nextSide(first)), NOW + 1);
  return deepFreeze(second);
}

describe("hostVoid", () => {
  it("ends the match with no winner, one seq on, without touching the game or revealing the seed", () => {
    const host = midGame();
    const r = hostVoid(host.record, host.secret, NOW + 5);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const { record, secret, frames, effects } = r.value;
    expect(record.status).toEqual(VOIDED);
    expect(record.seq).toBe(host.record.seq + 1);
    expect(record.updatedAt).toBe(NOW + 5);
    expect(record.seed).toBeUndefined();
    expect(record.players).toEqual(host.record.players);
    expect(secret).toEqual(host.secret);
    expect(effects).toEqual([]);
    for (const viewer of VIEWERS) {
      expect(frames[viewer].seq).toBe(record.seq);
      expect(frames[viewer].viewer).toBe(viewer);
      expect(frames[viewer].view.public.status).toEqual(VOIDED);
      expect(frames[viewer].view.public.pending).toEqual([]);
      expect(frames[viewer].decision).toBeNull();
      expect(frames[viewer].events).toEqual([]);
    }
  });

  it("each frame holds no seed, generator state or card that viewer may not see", () => {
    const host = midGame();
    const r = hostVoid(host.record, host.secret, NOW + 5);
    if (!r.ok) throw new Error(r.error.code);
    for (const viewer of VIEWERS) {
      expect(leaksFor(JSON.stringify(r.value.frames[viewer]), host.secret, viewer)).toEqual([]);
    }
    expect(leaksFor(JSON.stringify(r.value.record), host.secret, "spectator")).toEqual([]);
  });

  it("gives the rules change as the reason when told so, and both reasons are a void", () => {
    const host = midGame();
    const r = hostVoid(host.record, host.secret, NOW + 5, RULES_CHANGED_REASON);
    if (!r.ok) throw new Error(r.error.code);
    const status = { kind: "over", winner: null, reason: "rulesChanged" } as const;
    expect(r.value.record.status).toEqual(status);
    for (const viewer of VIEWERS) expect(r.value.frames[viewer].view.public.status).toEqual(status);
    expect(isVoided(status)).toBe(true);
    expect(isVoided({ ...status, reason: VOID_REASON })).toBe(true);
    expect(isVoided({ ...status, reason: "resigned" })).toBe(false);
    expect(isVoided({ kind: "active" })).toBe(false);
  });

  it("a clock time earlier than the last update (invalidTime for a move) still voids, at the last update", () => {
    const host = midGame();
    const r = hostVoid(host.record, host.secret, host.record.updatedAt - 1_000);
    expect(r.ok && r.value.record.updatedAt).toBe(host.record.updatedAt);
  });

  it("a match that is already over is refused with gameOver, so voiding twice changes nothing", () => {
    const host = midGame();
    const once = hostVoid(host.record, host.secret, NOW + 5);
    if (!once.ok) throw new Error(once.error.code);
    const twice = hostVoid(once.value.record, once.value.secret, NOW + 6);
    expect(twice).toMatchObject({ ok: false, error: { code: "gameOver" } });
  });

  it("after a void, no answer, resignation or timeout is taken", () => {
    const host = midGame();
    const r = hostVoid(host.record, host.secret, NOW + 5);
    if (!r.ok) throw new Error(r.error.code);
    const voided = r.value;
    const answer = { ...submissionFor(host, nextSide(host)), expectedSeq: voided.record.seq };
    const resign = { player: host.record.players.lio, resign: true as const };
    for (const submission of [answer, resign]) {
      const next = hostSubmit(ruleset, voided.record, voided.secret, submission, NOW + 6);
      expect(next).toMatchObject({ ok: false, error: { code: "gameOver" } });
    }
    const late = hostTimeout(ruleset, voided.record, voided.secret, nextSide(host), NOW + 6);
    expect(late).toMatchObject({ ok: false, error: { code: "gameOver" } });
  });
});
