// Voiding a match: it ends with no winner. Account deletion voids one it could not resign (its ruleset is one the
// server no longer has, or the host refused the resignation; the owner's decision of 9 Dec 2026). A person voids the
// ones left on older rules when a server with new rules is deployed (#1106). It needs no ruleset: the game is left exactly as played (the secret, its state and its move log do not change), and only the match ends. The seed
// stays hidden, since a voided game is never checked or replayed.
import type { GameStatus } from "@terminal-dusk/engine";
import { copyJson, framesFor } from "./frames.ts";
import type { Frame, HostOutcome, MatchRecord, MatchSecret } from "./types.ts";

/** The reason a voided match gives when a player's account was deleted while it was on. */
export const VOID_REASON = "accountDeleted";

/** The reason a voided match gives when the rules changed while it was on. */
export const RULES_CHANGED_REASON = "rulesChanged";

export type VoidReason = typeof VOID_REASON | typeof RULES_CHANGED_REASON;

/** True for the status of a match that was voided, for either reason. */
export const isVoided = (status: GameStatus): boolean =>
  status.kind === "over" && (status.reason === VOID_REASON || status.reason === RULES_CHANGED_REASON);

/**
 * Ends an active match as voided for `reason` at `now` (or at its last update, if `now` is earlier): seq one on, no winner, no
 * seed, the secret unchanged, and frames whose status is the void with nothing waiting. A match already over is
 * refused with `gameOver`. It never throws, and never changes its inputs.
 */
export function hostVoid(
  record: MatchRecord,
  secret: MatchSecret,
  now: number,
  reason: VoidReason = VOID_REASON,
): HostOutcome {
  if (record.status.kind !== "active") return { ok: false, error: { code: "gameOver", message: "The game is over." } };
  const status: GameStatus = { kind: "over", winner: null, reason };
  const seq = record.seq + 1;
  const at = Number.isInteger(now) ? Math.max(now, record.updatedAt) : record.updatedAt;
  const next: MatchRecord = { ...copyJson(record), seq, status, updatedAt: at };
  delete next.seed; // never set while active; a voided game is never checked, so its seed is never published
  const voided = (frame: Frame): Frame => ({
    ...frame,
    seq,
    view: { ...frame.view, public: { ...frame.view.public, status: copyJson(status), pending: [] } },
    events: [],
    decision: null,
  });
  const frames = framesFor(record.matchId, secret.state, []);
  return {
    ok: true,
    value: {
      record: next,
      secret: copyJson(secret),
      frames: { lio: voided(frames.lio), sae: voided(frames.sae), spectator: voided(frames.spectator) },
      effects: [],
    },
  };
}
