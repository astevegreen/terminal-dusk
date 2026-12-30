// The HTTP side of the replay Edge Function (docs/architecture.md, Decisions 2, 3 and 5; #811), as plain data in
// and out so it runs under vitest. For a finished match it serves the replay archive's four client fields (both
// hands at every step), and never the seed, setup, move log or players. It reads the match row and the archive
// only; a missing archive that is still kept is built from the saved match and stored, as at the game's end.
import type { Ruleset, RulesetId } from "@terminal-dusk/engine";
import { isVoided } from "@terminal-dusk/host";
import type { MatchRecord, PlayerId, ReplayArchive } from "@terminal-dusk/host";
import { buildAndStore, replayExpired, servedReplay } from "./archive.ts";
import type { ArchiveStore } from "./archiveStore.ts";
import { jsonObject, preflight, refusal, reply, signedIn } from "./http.ts";
import type { KeptReplayStore } from "./replayEndStore.ts";
import type { ReplayRebuilds } from "./replayRebuilds.ts";
import type { Authenticate, HttpReply, HttpRequest } from "./http.ts";
import type { LoadedMatch, MatchStore } from "./store.ts";

/**
 * What the handler needs: `authenticate` (the caller's player id for a token, or null), the match store (only
 * read), the archive store, which old replays an owner keeps, the rulesets it can rebuild with, who may read (`mayReadReplay` when deployed), the
 * rebuilds of missing archives (one per function instance, createReplayRebuilds), the clock, and an optional logger
 * that only ever gets match ids and codes.
 */
export type ReplayHandlerDeps = {
  authenticate: Authenticate;
  store: MatchStore;
  archives: ArchiveStore;
  ends: KeptReplayStore;
  ruleset: (id: RulesetId) => Ruleset | undefined;
  mayRead: (caller: PlayerId | null, record: MatchRecord) => boolean;
  rebuilds: ReplayRebuilds;
  now: () => number;
  log?: (line: string) => void;
};

export type ReplayErrorCode =
  | "illegalRequest"
  | "matchNotFound"
  | "methodNotAllowed"
  | "gameNotOver"
  | "replayExpired"
  | "noReplay"
  | "storageFailed"
  | "internalError";

const STATUS: Record<ReplayErrorCode, number> = {
  illegalRequest: 400,
  matchNotFound: 404,
  methodNotAllowed: 405,
  gameNotOver: 409,
  replayExpired: 410,
  noReplay: 410,
  storageFailed: 500,
  internalError: 500,
};

const STORAGE_FAILED = "The replay could not be read. Try again.";
const EXPIRED = "Replays are kept for 5 days after the game ends. This one has expired.";
const INTERNAL = "Something went wrong on the server. Try again.";

/** Handles one request. It never throws: anything unexpected gives 500 `internalError`. */
export async function handleReplay(deps: ReplayHandlerDeps, request: HttpRequest): Promise<HttpReply> {
  try {
    return await handle(deps, request);
  } catch {
    return refused(deps, "internalError", INTERNAL);
  }
}

async function handle(deps: ReplayHandlerDeps, request: HttpRequest): Promise<HttpReply> {
  if (request.method === "OPTIONS") return preflight();
  if (request.method !== "POST") return refused(deps, "methodNotAllowed", "Ask for replays with POST.");
  const matchId = parseBody(request.body);
  if (matchId === null) return refused(deps, "illegalRequest", "The request must be a JSON object with a matchId.");
  const caller = await signedIn(deps.authenticate, request.authorization);
  const loaded = await attempt(() => deps.store.load(matchId));
  if (!loaded.ok) return refused(deps, "storageFailed", STORAGE_FAILED, matchId);
  // An unknown match and a caller who may not read it get the same reply, so a stranger learns nothing.
  if (loaded.value === null || !deps.mayRead(caller, loaded.value.record)) {
    return refused(deps, "matchNotFound", "There is no such match.", matchId);
  }
  // The row's status is checked before Storage is read: omniscient frames never leave for an active match.
  const { record } = loaded.value;
  if (record.status.kind === "active") {
    return refused(deps, "gameNotOver", "The game is still being played. Its replay opens when it ends.", matchId);
  }
  // A voided match (host isVoided) was never finished, so it has no replay to build.
  if (isVoided(record.status)) {
    return refused(deps, "noReplay", "This game was voided, so it has no replay.", matchId);
  }
  // Past the 5 days only a Full Game owner's last 5 are still kept.
  const old = replayExpired(record, deps.now());
  const kept = old ? await attempt(() => deps.ends.keptForOwners([matchId])) : { ok: true as const, value: [matchId] };
  if (!kept.ok) return refused(deps, "storageFailed", STORAGE_FAILED, matchId);
  if (!kept.value.includes(matchId)) return refused(deps, "replayExpired", EXPIRED, matchId);
  return served(deps, loaded.value, old);
}

/** The finished match's replay, stored or rebuilt. `old`: it is past the 5 days, kept for an owner. */
async function served(deps: ReplayHandlerDeps, loaded: LoadedMatch, old: boolean): Promise<HttpReply> {
  const { matchId } = loaded.record;
  const stored = await attempt(() => deps.archives.get(matchId));
  if (!stored.ok) return refused(deps, "storageFailed", STORAGE_FAILED, matchId);
  const archive = stored.value ?? (await rebuilt(deps, loaded));
  // An old one whose file is gone and whose rules this server no longer has can never come back: no use trying again.
  if (archive === null && old) return refused(deps, "replayExpired", EXPIRED, matchId);
  if (archive === null) return refused(deps, "internalError", INTERNAL, matchId);
  if (archive.matchId !== matchId || !Array.isArray(archive.frames)) {
    return refused(deps, "storageFailed", STORAGE_FAILED, matchId);
  }
  log(deps, `replay match=${JSON.stringify(matchId)} served`);
  return reply(200, { recording: servedReplay(archive) });
}

/**
 * A finished match with no stored archive (its write failed, or it ended before archives existed): built and
 * stored through the same function as at the game's end. Null when it cannot be built. When only the store
 * fails, the archive is still served. Requests for one match share its rebuild, and a failed one is kept for a few
 * minutes before it is tried again (ReplayRebuilds).
 */
async function rebuilt(deps: ReplayHandlerDeps, { record, secret }: LoadedMatch): Promise<ReplayArchive | null> {
  const ruleset = findRuleset(deps, record.ruleset);
  if (ruleset === undefined) return null;
  return deps.rebuilds.run(record.matchId, async () => {
    const built = await buildAndStore(deps.archives, ruleset, record, secret);
    if (built.failure !== null) log(deps, `replay match=${JSON.stringify(record.matchId)} archive=${built.failure}`);
    return built;
  });
}

/** The body's match id, or null when it is not a JSON object with a non-empty string `matchId`. */
function parseBody(text: string): string | null {
  const matchId = jsonObject(text)?.matchId;
  return typeof matchId === "string" && matchId.length > 0 ? matchId : null;
}

/** The ruleset for `id`, or undefined when the server does not have it (or the lookup throws). */
function findRuleset(deps: ReplayHandlerDeps, id: RulesetId): Ruleset | undefined {
  try {
    return deps.ruleset(id);
  } catch {
    return undefined;
  }
}

/** Runs one storage call. A throw or a rejection becomes a failure, with none of the thrown text. */
async function attempt<T>(call: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false }> {
  try {
    return { ok: true, value: await call() };
  } catch {
    return { ok: false };
  }
}

/** A refusal, logged with its code (and the match id when there is one) and nothing else. */
function refused(deps: ReplayHandlerDeps, code: ReplayErrorCode, message: string, matchId?: string): HttpReply {
  log(deps, matchId === undefined ? `replay error=${code}` : `replay match=${JSON.stringify(matchId)} error=${code}`);
  return refusal(STATUS[code], code, message);
}

/** Logging never breaks a reply. */
function log(deps: ReplayHandlerDeps, line: string): void {
  try {
    deps.log?.(line);
  } catch {}
}
