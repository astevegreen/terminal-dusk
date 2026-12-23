// The online transport (docs/architecture.md, Decisions 3 and 5): one caller's window onto one match on
// Supabase. It polls the caller's own frame and events from the client-readable rows, posts answers to the
// submit function, and tells the seen function when a turn that waits for the caller has been shown. Everything it talks to is passed in, so it holds no URL, key, token or platform code.
import type { Viewer } from "@terminal-dusk/engine";
import type { Frame, StandInRun } from "@terminal-dusk/host";
import type { MatchTransport, SubmitResult, TransportError, TransportStatus } from "./matchTransport.ts";
import { isSignedOutRefusal, postSeen, postSubmission, readEvents, readFrame, readSeats } from "./remoteHttp.ts";
import type { Endpoint, FetchLike, Seats } from "./remoteHttp.ts";

export type RemoteMatchOptions = {
  /** The Supabase project URL, with no trailing slash. */
  url: string;
  /** The project's public (anon) key. */
  anonKey: string;
  matchId: string;
  /** The signed-in player's id, or null when signed out. */
  playerId: string | null;
  /** The caller's access token, or null when signed out; a rejection (the refresh failed for a moment) reads as networkError. */
  accessToken: () => Promise<string | null>;
  /** How long to wait between polls, in milliseconds. */
  pollMs: number;
  fetch: FetchLike;
  setTimer: (run: () => void, ms: number) => unknown;
  clearTimer: (handle: unknown) => void;
};

/** One subscriber and the seq of the last frame it was given (null before its first). */
type Subscriber = {
  onFrame: (frame: Frame) => void;
  onStatus?: (status: TransportStatus) => void;
  last: number | null;
};

/** How many polls in a row must be refused as signed out before the subscribers are told (#536). */
const SIGNED_OUT_AFTER = 2;
/** How many polls in a row may fail some other way (no network, a time-out, a server error) before "unreachable" (#1167). */
const UNREACHABLE_AFTER = 2;

const refuse = (code: TransportError["code"], message: string): SubmitResult => ({
  ok: false,
  error: { code, message },
});
const NOT_SIGNED_IN = refuse("notSignedIn", "Sign in to play.");
const NOT_PLAYER = refuse("notPlayer", "Only the match's two players can answer.");
const NETWORK_ERROR = refuse("networkError", "The server could not be reached. Try again.");
const NO_MATCH = refuse("matchNotFound", "There is no match with that id.");

/** The remote transport, plus a read of the latest frame that gives it to no subscriber. */
export type RemoteMatch = MatchTransport & {
  /**
   * Reads the caller's latest frame now, without giving it to the subscribers (the next poll does that), so a
   * refused answer can be checked against it. Null when the read fails or finds no match.
   */
  latestFrame(): Promise<Frame | null>;
};

export function createRemoteMatch(options: RemoteMatchOptions): RemoteMatch {
  const { playerId, accessToken, pollMs, setTimer, clearTimer } = options;
  const endpoint: Endpoint = {
    url: options.url,
    anonKey: options.anonKey,
    matchId: options.matchId,
    fetch: options.fetch,
  };
  const subscribers = new Set<Subscriber>();
  let timer: unknown = null;
  let polling = false;
  let pollAgain = false;
  // The match's players never change, except that a deleted account's goes once the game is over (#744), so the first
  // successful read is kept. A failed read is tried again later.
  let seats: Promise<Seats | null> | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  // The last seq this transport told the seen function about; null before the first.
  let seenSeq: number | null = null;
  // Polls in a row the server refused as signed out, and the status last reported.
  let refusals = 0;
  let failures = 0;
  let status: TransportStatus = "live";

  const token = async (): Promise<string | null> => (playerId === null ? null : await accessToken());

  const seatsFor = (t: string | null): Promise<Seats | null> => {
    seats ??= readSeats(endpoint, t).then(
      (found) => {
        if (found === null) seats = null;
        return found;
      },
      (error: unknown) => {
        seats = null;
        throw error;
      },
    );
    return seats;
  };

  const viewerOf = (s: Seats): Viewer => (playerId === s.lio ? "lio" : playerId === s.sae ? "sae" : "spectator");

  /**
   * Tells the seen function, once per seq, that the signed-in player has been shown a turn that waits for them,
   * so they get no email for it (Decision 5, Notifications). Not awaited: a slow or failed call never holds up
   * a frame, a poll or a submission, and is not tried again.
   */
  const tellSeen = (frame: Frame, viewer: Viewer, t: string | null): void => {
    if (playerId === null || t === null || viewer === "spectator") return;
    if (frame.viewer !== viewer || frame.decision === null) return;
    if (seenSeq !== null && frame.seq <= seenSeq) return;
    seenSeq = frame.seq;
    void postSeen(endpoint, t, frame.seq);
  };

  /** Tells every subscriber when the status changes. */
  const setStatus = (next: TransportStatus): void => {
    if (status === next) return;
    status = next;
    for (const s of [...subscribers]) if (subscribers.has(s)) s.onStatus?.(next);
  };

  /** One poll: reads the latest frame and gives it, with the events each subscriber has not had, to each. */
  const pollOnce = async (): Promise<void> => {
    const t = await token();
    const found = await seatsFor(t);
    if (found === null) return;
    const viewer = viewerOf(found);
    const frame = await readFrame(endpoint, t, viewer);
    if (frame === null) return;
    const behind = [...subscribers].filter((s) => s.last === null || s.last < frame.seq);
    if (behind.length === 0) return;
    // Events are read only up to this frame's seq, so a step committed since is left for the next poll.
    const after = Math.min(...behind.map((s) => s.last ?? -1));
    const steps = await readEvents(endpoint, t, viewer, after, frame.seq);
    let given = false;
    for (const s of behind) {
      if (!subscribers.has(s)) continue;
      const from = s.last ?? -1;
      s.last = frame.seq;
      const mine = steps.filter((step) => step.seq > from);
      const standInRuns: StandInRun[] = [];
      let start = 0;
      for (const step of mine) {
        // A stand-in step with no events still gets a run, so the log can say a default answer was given (#616).
        if (step.standIn !== null) {
          standInRuns.push({ side: step.standIn, start, count: step.events.length });
        }
        start += step.events.length;
      }
      const delivered: Frame = { ...frame, events: mine.flatMap((step) => step.events) };
      if (standInRuns.length > 0) delivered.standInRuns = standInRuns;
      s.onFrame(delivered);
      given = true;
    }
    if (given) tellSeen(frame, viewer, t);
  };

  /** Runs one poll, then schedules the next. Only one poll runs at a time; a failed poll delivers nothing. */
  const poll = async (): Promise<void> => {
    polling = true;
    pollAgain = false;
    try {
      await pollOnce();
      refusals = 0;
      failures = 0;
      setStatus("live");
    } catch (error: unknown) {
      // A failed read gives nothing; the next poll tries again. Only refusals in a row count (#536).
      const signedOut = isSignedOutRefusal(error);
      refusals = signedOut ? refusals + 1 : 0;
      failures = signedOut ? 0 : failures + 1;
      if (refusals >= SIGNED_OUT_AFTER) setStatus("notSignedIn");
      else if (failures >= UNREACHABLE_AFTER) setStatus("unreachable");
    }
    polling = false;
    if (subscribers.size === 0) return;
    if (pollAgain) {
      void poll();
      return;
    }
    timer = setTimer(() => {
      timer = null;
      void poll();
    }, pollMs);
  };

  const stopTimer = (): void => {
    if (timer === null) return;
    clearTimer(timer);
    timer = null;
  };

  /** Reads for the subscribers at once: now if no poll is running, else straight after the running one. */
  const pollNow = (): void => {
    if (polling) pollAgain = true;
    else {
      stopTimer();
      void poll();
    }
  };

  /** Checks the caller locally, then posts. Runs inside the queue, so one submission finishes before the next. */
  const sendNow = async (submission: unknown): Promise<SubmitResult> => {
    if (playerId === null) return NOT_SIGNED_IN;
    let t: string | null;
    let found: Seats | null;
    try {
      t = await accessToken();
      if (t === null) return NOT_SIGNED_IN;
      found = await seatsFor(t);
    } catch {
      return NETWORK_ERROR;
    }
    if (found === null) return NO_MATCH;
    if (playerId !== found.lio && playerId !== found.sae) return NOT_PLAYER;
    const reply = await postSubmission(endpoint, t, submission);
    if (reply.ok) {
      // The answer changed the match, so its frame is read now: the player never waits a poll to see their own move.
      if (subscribers.size > 0) pollNow();
      return { ok: true };
    }
    if ("network" in reply) return NETWORK_ERROR;
    // The server's code is passed on unchanged.
    const code = reply.code as TransportError["code"];
    return reply.message === undefined
      ? { ok: false, error: { code } }
      : { ok: false, error: { code, message: reply.message } };
  };

  const send = (submission: unknown): Promise<SubmitResult> => {
    const run = queue.then(() => sendNow(submission));
    queue = run.catch(() => undefined);
    return run;
  };

  return {
    subscribe(onFrame, onStatus) {
      const subscriber: Subscriber =
        onStatus === undefined ? { onFrame, last: null } : { onFrame, onStatus, last: null };
      subscribers.add(subscriber);
      // A subscriber joining while the server refuses the caller is told at once, as it is given the latest frame.
      if (status !== "live") onStatus?.(status);
      pollNow();
      return () => {
        subscribers.delete(subscriber);
        if (subscribers.size === 0) stopTimer();
      };
    },
    submit(s) {
      return send({ decisionId: s.decisionId, expectedSeq: s.expectedSeq, value: s.value });
    },
    resign() {
      return send({ resign: true });
    },
    async latestFrame() {
      try {
        const t = await token();
        const found = await seatsFor(t);
        return found === null ? null : await readFrame(endpoint, t, viewerOf(found));
      } catch {
        return null;
      }
    },
  };
}
