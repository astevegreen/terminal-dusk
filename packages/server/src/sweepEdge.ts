// The sweep Edge Functions' handlers (docs/architecture.md, Decision 5, "Scheduled jobs"): `sweep-deadlines`
// runs `sweepDeadlines`, `sweep-turn-alerts` runs `sweepTurnAlerts`, `matchmake` runs `matchmake` and
// `expire-replays` runs `expireReplays` (daily, #862) when the scheduled jobs call them. Only
// the server may call them, so a call must present the sweep secret (SWEEP_SECRET, which opens nothing else). Kept here, not in the Deno entries,
// so every decision is tested. The reply holds only counts: never a match id, player id, address or the secret.
import type { Ruleset, RulesetId } from "@terminal-dusk/engine";
import type { ArchiveStore } from "./archiveStore.ts";
import type { DeadlineStore } from "./deadlineStore.ts";
import { serveFetch } from "./edge.ts";
import { EXPIRE_REPLAY_STATUSES, expireReplays, expireReplaysLine } from "./expireReplays.ts";
import type { ExpireReplayResult } from "./expireReplays.ts";
import type { NotifyStore } from "./notifyStore.ts";
import type { ReplayEndStore } from "./replayEndStore.ts";
import type { FetchRequest, MakeResponse } from "./edge.ts";
import type { HttpReply, HttpRequest } from "./http.ts";
import { MATCHMAKE_STATUSES, matchmake } from "./matchmake.ts";
import type { MatchmakeDeps, MatchmakeResult } from "./matchmake.ts";
import type { MatchStore } from "./store.ts";
import { sweepDeadlines } from "./sweepDeadlines.ts";
import type { SweepResult } from "./sweepDeadlines.ts";
import { sweepTurnAlerts } from "./sweepTurnAlerts.ts";
import type { TurnAlertDeps, TurnAlertResult } from "./sweepTurnAlerts.ts";
import { sameText } from "./webhookSignature.ts";

/** What every sweep handler needs: the secret a caller must present, and the clock. */
export type SweepAccess = { sweepSecret: string; now: () => number };
/** `archives` takes the replay archive of a game the sweep ends (#811); `undefined` only in tests that want none. */
export type SweepDeadlinesDeps = SweepAccess & {
  store: MatchStore & DeadlineStore;
  rulesetFor: (id: RulesetId) => Ruleset | null;
  archives: ArchiveStore | undefined;
  /** Where a stand-in step queues its turn alerts; `undefined` only in tests that want none. */
  notify: NotifyStore | undefined;
};
export type SweepTurnAlertsDeps = SweepAccess & { alerts: TurnAlertDeps };

/** Every status each sweep can give, in the order the reply lists them; the type check refuses a list missing one. */
export const DEADLINE_STATUSES = ["extended", "timedOut", "answered", "conflict", "skipped"] as const;
export const TURN_ALERT_STATUSES = ["sent", "stale", "noAddress", "taken", "failed"] as const;

type Counts<S extends string> = Record<S, number>;

/** The plain-data `sweep-deadlines` handler: 200 with `{ results: <count of each status> }`, or a refusal. */
export function handleSweepDeadlines(deps: SweepDeadlinesDeps, request: HttpRequest): Promise<HttpReply> {
  const run = (now: number): Promise<SweepResult[]> =>
    sweepDeadlines(deps.store, deps.rulesetFor, now, deps.archives, deps.notify);
  return handleSweep(deps, request, DEADLINE_STATUSES, run);
}

/** The plain-data `sweep-turn-alerts` handler: 200 with `{ results: <count of each status> }`, or a refusal. */
export function handleSweepTurnAlerts(deps: SweepTurnAlertsDeps, request: HttpRequest): Promise<HttpReply> {
  const run = (now: number): Promise<TurnAlertResult[]> => sweepTurnAlerts(deps.alerts, now);
  return handleSweep(deps, request, TURN_ALERT_STATUSES, run);
}

/**
 * The replay clean-up's deps (#862): the archive store it deletes from, the match store it reads game ends from, and
 * an optional logger that gets only counts and match ids (`expireReplaysLine`).
 */
export type ExpireReplaysDeps = SweepAccess & {
  archives: ArchiveStore;
  ends: ReplayEndStore;
  log?: (line: string) => void;
};

/** The plain-data `expire-replays` handler: 200 with `{ results: <count of each status> }`, or a refusal. */
export function handleExpireReplays(deps: ExpireReplaysDeps, request: HttpRequest): Promise<HttpReply> {
  const run = async (now: number): Promise<ExpireReplayResult[]> => {
    const results = await expireReplays(deps.archives, deps.ends, now);
    try {
      deps.log?.(expireReplaysLine(results));
    } catch {
      // Logging never changes the reply.
    }
    return results;
  };
  return handleSweep(deps, request, EXPIRE_REPLAY_STATUSES, run);
}

/** A fetch-style handler around `handleExpireReplays`. */
export function expireReplaysFetchHandler<R>(
  deps: ExpireReplaysDeps,
  respond: MakeResponse<R>,
): (request: FetchRequest) => Promise<R> {
  return serveFetch((request) => handleExpireReplays(deps, request), respond);
}

export type MatchmakeEdgeDeps = SweepAccess & { matchmake: MatchmakeDeps };

/** The plain-data `matchmake` handler (#681): 200 with `{ results: <count of each status> }`, or a refusal. */
export function handleMatchmake(deps: MatchmakeEdgeDeps, request: HttpRequest): Promise<HttpReply> {
  const run = (now: number): Promise<MatchmakeResult[]> => matchmake(deps.matchmake, now);
  return handleSweep(deps, request, MATCHMAKE_STATUSES, run);
}

/** A fetch-style handler around `handleMatchmake`. */
export function matchmakeFetchHandler<R>(
  deps: MatchmakeEdgeDeps,
  respond: MakeResponse<R>,
): (request: FetchRequest) => Promise<R> {
  return serveFetch((request) => handleMatchmake(deps, request), respond);
}

/** A fetch-style handler around `handleSweepDeadlines`. */
export function sweepDeadlinesFetchHandler<R>(
  deps: SweepDeadlinesDeps,
  respond: MakeResponse<R>,
): (request: FetchRequest) => Promise<R> {
  return serveFetch((request) => handleSweepDeadlines(deps, request), respond);
}

/** A fetch-style handler around `handleSweepTurnAlerts`. */
export function sweepTurnAlertsFetchHandler<R>(
  deps: SweepTurnAlertsDeps,
  respond: MakeResponse<R>,
): (request: FetchRequest) => Promise<R> {
  return serveFetch((request) => handleSweepTurnAlerts(deps, request), respond);
}

/**
 * Only POST (else 405), only with the sweep secret, exactly, as its `x-sweep-secret` header (else 401), only with a
 * clock giving a whole number 0 or more (else 500). Then runs the sweep once and counts its results. Never throws.
 */
async function handleSweep<S extends string>(
  access: SweepAccess,
  request: HttpRequest,
  statuses: readonly S[],
  run: (now: number) => Promise<readonly { status: NoInfer<S> }[]>,
): Promise<HttpReply> {
  try {
    if (request.method !== "POST") return refuse(405, "methodNotAllowed", "Only POST is accepted.");
    if (!authorized(access.sweepSecret, request.sweepSecret)) {
      return refuse(401, "notAuthorized", "This function needs the sweep secret.");
    }
    const now = access.now();
    if (typeof now !== "number" || !Number.isSafeInteger(now) || now < 0) {
      return refuse(500, "badClock", "The server clock gave an unusable time.");
    }
    return json(200, { results: countOf(statuses, await run(now)) });
  } catch {
    return refuse(500, "sweepFailed", "The sweep could not run.");
  }
}

/** Whether `given` is exactly the secret, compared without an early exit. An empty secret refuses all. */
function authorized(secret: string, given: string | null | undefined): boolean {
  if (typeof secret !== "string" || secret.trim() === "" || typeof given !== "string") return false;
  return sameText(given, secret);
}

/** How many results have each status, with every status present (0 when none). */
function countOf<S extends string>(statuses: readonly S[], results: readonly { status: S }[]): Counts<S> {
  const counts = Object.fromEntries(statuses.map((s) => [s, 0])) as Counts<S>;
  for (const { status } of results) if (statuses.includes(status)) counts[status] += 1;
  return counts;
}

const json = (status: number, body: unknown): HttpReply => ({
  status,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

const refuse = (status: number, code: string, message: string): HttpReply =>
  json(status, { ok: false, error: { code, message } });
