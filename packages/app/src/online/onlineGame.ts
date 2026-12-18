// The client side of one online game, with no screen (docs/architecture.md, Decision 5): runs the remote
// transport with real timers, keeps the latest frame and the game's log and era, says whose turn it is, reads
// the deadline from the match row's clock, and sends answers. It holds display data only: no rules, and the
// access token is only passed through, never kept in the snapshot.
import type { AnswerValue, CardId, EraId } from "@terminal-dusk/engine";
import { withRecent } from "../game/movePlayer/recentFrames.ts";
import type { Frame, MatchClock } from "@terminal-dusk/host";
import { eraText, mapNames } from "../displayText.ts";
import type { GameNames, MapNames } from "../displayText.ts";
import { logEntry } from "../eventPresentation.ts";
import { withSeenHands } from "../game/seenHands.ts";
import type { SeenHand } from "../game/seenHands.ts";
import type { LogLine } from "../eventPresentation.ts";
import { logLines } from "./gameText.ts";
import type { TransportError } from "../transport/matchTransport.ts";
import { REQUEST_TIMEOUT_MS, withTimeout } from "../transport/remoteHttp.ts";
import type { FetchLike } from "../transport/remoteHttp.ts";
import { createRemoteMatch } from "../transport/remoteMatch.ts";
import { deadlineFor, readClock, ringsFor } from "./matchClock.ts";
import type { DeadlineRings, OnlineDeadline } from "./matchClock.ts";
import type { Connection } from "../platform/connection.ts";
import { realTimers } from "./timers.ts";
import type { Timers } from "./timers.ts";

/** Whose move it is: the viewer's, the other side's, nobody's (the game is over), or not known yet. */
export type OnlineTurn = "mine" | "rival" | "over" | "loading";

/** A frame the session has received, with how much of the log and which era stood at it (#780). */
export type SeenFrame = { frame: Frame; logCount: number; era: EraId | null };

export type OnlineGameSnapshot = {
  /** The latest frame, or null before the first. */
  frame: Frame | null;
  /** The latest frames, oldest first, `frame` last (game/movePlayer/recentFrames.ts): the game screen plays any that
   *  reached it in one render with a newer one. */
  recent?: readonly Frame[];
  /** Every delivered event as a log line, oldest first, naming its cards (#775). */
  log: LogLine[];
  /**
   * Each frame received with a new move, oldest first, so a watcher can step back (#780). Only a watch session
   * (no player id) keeps it; a player's own game has none. The latest frame is always `frame`.
   */
  seen?: readonly SeenFrame[];
  /** The era of the latest eraStarted event, or null if none yet. */
  era: EraId | null;
  /** The hands this player was shown, oldest first (#886): from the events it received only. */
  seenHands?: readonly SeenHand[];
  turn: OnlineTurn;
  deadline: OnlineDeadline | null;
  /** The deadline ring of each side to move, from the same clock read (#771); left out before the first read. */
  rings?: DeadlineRings;
  /** True from an answer being sent until the next frame arrives or the send fails: the answer controls are locked (P3). */
  answering?: boolean;
  /** Why the last answer was refused, or null. */
  refusal: TransportError | null;
  /** True while the server refuses the caller as signed out (#536); only a later read that succeeds clears it. */
  signedOut: boolean;
  /**
   * True while the device says it is offline or polls keep failing (#1167); it clears when a poll succeeds and the
   * device is online. Left out before the first change.
   */
  connectionLost?: boolean;
};

export type OnlineGameOptions = {
  /** The Supabase project URL, with no trailing slash. */
  url: string;
  anonKey: string;
  matchId: string;
  /** The signed-in player's id, or null when signed out. */
  playerId: string | null;
  accessToken: () => Promise<string | null>;
  fetch: FetchLike;
  /** The time, in whole milliseconds, stamped on each deadline read. */
  now: () => number;
  /** How the log names cards: the game's own card names. */
  label: (id: CardId) => string;
  /** How long to wait between polls; 5000 when left out. */
  pollMs?: number;
  /** The poll's timers; real ones when left out. */
  timers?: Timers;
  /** The Platform's connection (#1167); left out, only failing polls show a lost connection. */
  connection?: Connection;
  /** The timers for request time-outs and the deadline's countdown, apart from the poll's; real ones when left out. */
  clock?: Timers;
};

export type OnlineGame = {
  getSnapshot(): OnlineGameSnapshot;
  subscribe(listener: () => void): () => void;
  /** Answers the current decision; a refusal shows up in the snapshot. Does nothing with no decision. */
  answer(value: AnswerValue): Promise<void>;
  /** Resigns the game: the server ends it with the other side the winner. A refusal shows up in the snapshot. */
  resign?(): Promise<void>;
  /** Stops polling. Nothing is sent afterwards, and work still in flight changes nothing. */
  close(): void;
};

export const DEFAULT_POLL_MS = 5_000;
/** How often the deadline line is brought up to date (P9). */
export const DEADLINE_TICK_MS = 30_000;

/**
 * Whose turn `frame` shows. "rival" only when the public view's pending decisions hold one for a side other
 * than the viewer (for a spectator, any side). An active game with nothing pending for anyone else says
 * nothing about whose turn it is, so it stays "loading" rather than guessing.
 */
export function turnOf(frame: Frame | null): OnlineTurn {
  if (frame === null) return "loading";
  if (frame.view.public.status.kind === "over") return "over";
  if (frame.decision !== null) return "mine";
  if (frame.view.public.pending.some((d) => d.side !== frame.viewer)) return "rival";
  return "loading";
}

const CLOSED = new Error("online game closed");

export function createOnlineGame(options: OnlineGameOptions): OnlineGame {
  const { playerId, accessToken, now } = options;
  const timers = options.timers ?? realTimers;
  const guardTimers = options.clock ?? realTimers;
  const names: Omit<GameNames, keyof MapNames> = { card: options.label, era: eraText };
  const listeners = new Set<() => void>();
  let closed = false;
  let lastSeq = -1;
  // The seq of the frame an answer was sent against, from the send until a newer frame arrives or the send fails.
  let answeringAt: number | null = null;
  // True from an answer being sent until it is taken or refused, through any sending again (below): the controls stay
  // locked through the frames that arrive meanwhile, which may still ask the same question.
  let sending = false;
  let tick: unknown = null;
  // Each clock read is numbered; only the newest one started may change the deadline.
  let clockReads = 0;
  let snapshot: OnlineGameSnapshot = {
    frame: null,
    log: [],
    era: null,
    ...(playerId === null ? { seen: [] } : {}),
    turn: "loading",
    deadline: null,
    refusal: null,
    signedOut: false,
  };

  const publish = (change: Partial<OnlineGameSnapshot>): void => {
    if (closed) return;
    snapshot = { ...snapshot, ...change };
    for (const listener of [...listeners]) listener();
  };

  // Every request goes through here, so once closed nothing more reaches the network.
  const guarded = withTimeout(options.fetch, REQUEST_TIMEOUT_MS, guardTimers);
  const fetch: FetchLike = (url, init) => (closed ? Promise.reject(CLOSED) : guarded(url, init));
  const endpoint = { url: options.url, anonKey: options.anonKey, matchId: options.matchId, fetch };

  const refreshDeadline = async (): Promise<void> => {
    const id = ++clockReads;
    let clock: MatchClock | null | undefined;
    try {
      const token = playerId === null ? null : await accessToken();
      clock = await readClock(endpoint, token);
    } catch {
      return;
    }
    const frame = snapshot.frame;
    if (closed || id !== clockReads || clock === undefined || frame === null) return;
    publish({ deadline: deadlineFor(clock, frame, now()), rings: ringsFor(clock, frame) });
    keepCounting();
  };

  // The deadline line counts down: while a deadline shows, its read time is brought up to date every so often (P9).
  const keepCounting = (): void => {
    if (tick !== null) guardTimers.clearTimer(tick);
    tick = null;
    if (closed || snapshot.deadline === null) return;
    tick = guardTimers.setTimer(() => {
      tick = null;
      const { deadline } = snapshot;
      if (deadline === null) return;
      publish({ deadline: { ...deadline, now: now() } });
      keepCounting();
    }, DEADLINE_TICK_MS);
  };

  const onFrame = (frame: Frame): void => {
    if (closed) return;
    let { log, era } = snapshot;
    let seenHands = snapshot.seenHands ?? [];
    let seen = snapshot.seen;
    const isNew = frame.seq > lastSeq;
    // A newer frame answers the answer that was sent, so the controls unlock (P3).
    if (answeringAt !== null && !sending && frame.seq > answeringAt) answeringAt = null;
    if (isNew) {
      seenHands = withSeenHands(seenHands, frame, snapshot.frame, era);
      const context = { ...names, viewer: frame.viewer, ...mapNames(frame.view.public) };
      const lines = logLines(frame.events, frame.standInRuns, (event) => logEntry(event, context));
      log = [...log, ...lines];
      lastSeq = frame.seq;
      for (const event of frame.events) if (event.kind === "eraStarted") era = event.era;
      if (seen) seen = [...seen, { frame, logCount: log.length, era }];
    }
    publish({
      frame,
      recent: withRecent(snapshot.recent ?? [], frame),
      log,
      era,
      ...(seenHands.length > 0 ? { seenHands } : {}),
      ...(seen ? { seen } : {}),
      turn: turnOf(frame),
      answering: answeringAt !== null,
      refusal: null,
    });
    if (isNew) void refreshDeadline();
  };

  const transport = createRemoteMatch({
    url: options.url,
    anonKey: options.anonKey,
    matchId: options.matchId,
    playerId,
    accessToken,
    pollMs: options.pollMs ?? DEFAULT_POLL_MS,
    fetch,
    setTimer: timers.setTimer,
    clearTimer: timers.clearTimer,
  });
  // The connection is lost while the device says it is offline, or while polls keep failing; only a poll that
  // succeeds ends the second, so coming back online alone does not clear a failing run.
  let deviceOffline = options.connection ? !options.connection.isOnline() : false;
  let pollsFailing = false;
  const publishConnection = (): void => {
    const lost = deviceOffline || pollsFailing;
    if (lost !== (snapshot.connectionLost ?? false)) publish({ connectionLost: lost });
  };
  const unwatchConnection = options.connection?.subscribe((online) => {
    deviceOffline = !online;
    publishConnection();
  });
  const unsubscribe = transport.subscribe(onFrame, (status) => {
    if (closed) return;
    pollsFailing = status === "unreachable";
    if (status !== "unreachable") publish({ signedOut: status === "notSignedIn" });
    publishConnection();
  });
  if (deviceOffline) publishConnection();

  /**
   * After an answer sent against `seq` was refused as stale: reads the latest frame now, and gives its seq when it is
   * newer and still waits on the same decision (`decisionId`) for this player; null otherwise. The frame read is not
   * shown: the next poll brings it.
   */
  const newerFrameStillAsking = async (seq: number, decisionId: string): Promise<number | null> => {
    const latest = await transport.latestFrame();
    if (closed || !latest || latest.seq <= seq || latest.decision?.id !== decisionId) return null;
    return latest.seq;
  };

  /**
   * Sends `value` for `decisionId` against `seq`. Refused as stale while the newest frame still asks the same question
   * (a decision both sides answer at once, the other side's answer saved first), it is sent again against that frame;
   * the server's submit still checks it as any answer. Any other refusal is published, and unlocks the controls.
   */
  const sendAnswer = async (decisionId: string, first: number, value: AnswerValue): Promise<void> => {
    let seq = first;
    for (;;) {
      const result = await transport.submit({ decisionId, expectedSeq: seq, value });
      if (result.ok || closed) return;
      const newer = result.error.code === "staleSeq" ? await newerFrameStillAsking(seq, decisionId) : null;
      if (newer === null) {
        answeringAt = null;
        publish({ answering: false, refusal: result.error });
        return;
      }
      seq = newer;
      answeringAt = newer;
    }
  };

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    async answer(value) {
      const { frame } = snapshot;
      const decision = frame?.decision;
      // Once an answer is sent, a second tap does nothing until the next frame arrives or the send fails (P3).
      if (closed || !frame || !decision || answeringAt !== null) return;
      answeringAt = frame.seq;
      // A new answer clears the last refusal, so a repeated refusal shows again rather than looking unchanged.
      publish({ answering: true, refusal: null });
      sending = true;
      try {
        await sendAnswer(decision.id, frame.seq, value);
      } finally {
        sending = false;
      }
      // A frame newer than the one answered came while sending: it unlocks the controls now, as it would have.
      const shown = snapshot.frame;
      if (answeringAt !== null && shown !== null && shown.seq > answeringAt) {
        answeringAt = null;
        publish({ answering: false });
      }
    },
    async resign() {
      const { frame } = snapshot;
      // Like an answer: the controls stay locked until the next frame (the finished game) arrives or the send fails.
      if (closed || !frame || answeringAt !== null) return;
      answeringAt = frame.seq;
      publish({ answering: true, refusal: null });
      const result = await transport.resign();
      if (!result.ok) {
        answeringAt = null;
        publish({ answering: false, refusal: result.error });
      }
    },
    close() {
      if (closed) return;
      closed = true;
      if (tick !== null) guardTimers.clearTimer(tick);
      unsubscribe();
      unwatchConnection?.();
      listeners.clear();
    },
  };
}
