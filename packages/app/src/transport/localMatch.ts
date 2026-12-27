// A match run entirely in memory: it keeps the host's record and secret, and gives each viewer a transport.
// The app only hands the record and secret back to the host; it never reads the secret (hard rule 2).
// The seed and the clock are passed in, so there is no platform code here (hard rule 8).
import type { AnswerValue, Ruleset, Seed, Side, Viewer } from "@terminal-dusk/engine";
import { hostArchive, hostCreate, hostLegalAnswers, hostSubmit } from "@terminal-dusk/host";
import type {
  Frame,
  HostError,
  HostResult,
  MatchConfig,
  MatchRecord,
  MatchSecret,
  ReplayArchive,
  Submission,
} from "@terminal-dusk/host";
import type { MatchTransport, SubmitResult } from "./matchTransport.ts";

/** Builds the replay archive of a finished match; hostArchive unless a test passes another. */
export type ArchiveWith = (
  ruleset: Ruleset,
  record: MatchRecord,
  secret: MatchSecret,
) => { ok: true; value: ReplayArchive } | { ok: false; error: HostError };

/**
 * One move the host accepted, in the order it accepted them: an answer or a resignation. A game against the AI is saved
 * on the device as this list (Continue game), and `restore` replays it through the host; the app never reads GameState.
 * `coached`: the tutorial's coach left the side no intervention to choose at this answer (hostSubmit.ts).
 */
export type LocalMove =
  | { side: Side; decisionId: string; expectedSeq: number; value: AnswerValue; coached?: true }
  | { side: Side; resign: true };

/** Whether the tutorial's coach left `side` no intervention to choose at this answer; asked as it is sent. */
export type CoachedAt = (side: Side, answer: { expectedSeq: number; value: AnswerValue }) => boolean;

/** Why `restore` refused: a code from the host, or `alreadyStarted` once a move has been made. */
export type RestoreResult = { ok: true } | { ok: false; error: { code: HostError["code"] | "alreadyStarted" } };

/** Told when a subscriber throws while a frame is delivered: the error and whose subscriber it was. */
export type OnSubscriberError = (error: unknown, viewer: Viewer) => void;

export type LocalMatch = {
  transportFor(viewer: Viewer): MatchTransport;
  /** The replay archive once the game is over, else null. Only the transport and the sessions may read it. */
  archive(): ReplayArchive | null;
  /** The code of a failed archive step (a bug to report), or null. */
  archiveError(): string | null;
  /** The answers the rules accept from `side` right now (the host reads them; the app never reads the secret). */
  legalAnswers(side: Side): AnswerValue[];
  /** The moves the host has accepted, oldest first (a copy). */
  moves(): LocalMove[];
  /**
   * Replays `moves` through the host, at once, delivering each move's frames to the subscribers already there, so a
   * screen subscribed first rebuilds its log as in play. It stops at the first move the host refuses, keeping the ones
   * before it. Only before any move: afterwards it refuses with `alreadyStarted`.
   */
  restore(moves: readonly LocalMove[]): RestoreResult;
};

const VIEWERS: readonly Viewer[] = ["lio", "sae", "spectator"];
const notPlayer: SubmitResult = { ok: false, error: { code: "notPlayer" } };

export function createLocalMatch(
  ruleset: Ruleset,
  config: MatchConfig,
  seed: Seed,
  clock: () => number,
  archiveWith: ArchiveWith = hostArchive,
  onSubscriberError?: OnSubscriberError,
  coachedAt: CoachedAt = () => false,
): { ok: true; value: LocalMatch } | { ok: false; error: HostError } {
  const created = hostCreate(ruleset, config, seed, clock());
  if (!created.ok) return created;
  let current: HostResult = created.value;
  const subscribers: Record<Viewer, Set<(frame: Frame) => void>> = {
    lio: new Set(),
    sae: new Set(),
    spectator: new Set(),
  };
  // Every submission waits its turn here, so one finishes (including its frame delivery) before the next starts.
  // A submission made from inside an onFrame callback therefore runs after every subscriber has the current frame.
  let queue: Promise<unknown> = Promise.resolve();
  let archive: ReplayArchive | null = null;
  let archiveError: string | null = null;
  const accepted: LocalMove[] = [];
  // Set by the first submission, even one still queued, so a restore never runs among live moves.
  let started = false;

  // Each subscriber is called on its own: one that throws neither refuses the move (it is already made) nor keeps
  // the frame from the subscribers after it.
  const deliver = (): void => {
    for (const viewer of VIEWERS) {
      for (const onFrame of [...subscribers[viewer]]) {
        if (!subscribers[viewer].has(onFrame)) continue;
        try {
          onFrame(current.frames[viewer]);
        } catch (error) {
          // That subscriber's own failure; the match and the other subscribers carry on. The caller may log it, and
          // a callback that throws too changes nothing.
          try {
            onSubscriberError?.(error, viewer);
          } catch {
            // Nothing more to do with an error handler that fails.
          }
        }
      }
    }
  };

  const finalizeGame = (): void => {
    const built = archiveWith(ruleset, current.record, current.secret);
    if (built.ok) archive = built.value;
    else archiveError = built.error.code;
  };

  // Makes one move: the host's answer, and on success the new state, the move kept, the archive if it ended, and the
  // frames delivered.
  const apply = (move: LocalMove): { ok: true } | { ok: false; error: HostError } => {
    const player = current.record.players[move.side];
    const submission: Submission =
      "resign" in move
        ? { player, resign: true }
        : { player, expectedSeq: move.expectedSeq, decisionId: move.decisionId, value: move.value };
    const coached = "coached" in move && move.coached === true;
    const outcome = hostSubmit(ruleset, current.record, current.secret, submission, clock(), coached);
    if (!outcome.ok) return { ok: false, error: outcome.error };
    current = outcome.value;
    accepted.push(move);
    // The archive is made before any frame goes out, so a subscriber handling the game-over frame can read it.
    if (outcome.value.effects.some((effect) => "finalize" in effect)) finalizeGame();
    // Other host effects (notify) are ignored for now. The AI turn hooks in here.
    deliver();
    return { ok: true };
  };

  const send = (move: LocalMove): Promise<SubmitResult> => {
    started = true;
    const run = queue.then(() => apply(move));
    queue = run.catch(() => undefined);
    return run;
  };

  const transportFor = (viewer: Viewer): MatchTransport => ({
    subscribe(onFrame) {
      subscribers[viewer].add(onFrame);
      onFrame(current.frames[viewer]);
      return () => {
        subscribers[viewer].delete(onFrame);
      };
    },
    submit(s) {
      if (viewer === "spectator") return Promise.resolve(notPlayer);
      const move = { side: viewer, decisionId: s.decisionId, expectedSeq: s.expectedSeq, value: s.value };
      return send(coachedAt(viewer, s) ? { ...move, coached: true } : move);
    },
    resign() {
      if (viewer === "spectator") return Promise.resolve(notPlayer);
      return send({ side: viewer, resign: true });
    },
  });

  return {
    ok: true,
    value: {
      transportFor,
      archive: () => archive,
      archiveError: () => archiveError,
      legalAnswers: (side) => hostLegalAnswers(ruleset, current.secret, side),
      moves: () => accepted.map((move) => ({ ...move })),
      restore(moves) {
        if (started || accepted.length > 0) return { ok: false, error: { code: "alreadyStarted" } };
        for (const move of moves) {
          const result = apply(move);
          if (!result.ok) return result;
        }
        return { ok: true };
      },
    },
  };
}
