// The online transport's HTTP side (docs/architecture.md, Decision 5): the client-readable rows it reads
// through Supabase's REST endpoints, and the submit and seen functions it posts to. Plain `fetch`, injected,
// so tests need no network; nothing here holds a URL, key or token of its own.
import type { GameEvent, Side, Viewer } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";

/** The part of a fetch reply the transport uses. A real `Response` has it. */
export type FetchReply = { ok: boolean; status: number; json(): Promise<unknown> };
/** The part of `fetch` the transport uses. */
export type FetchLike = (
  url: string,
  init: { method: "GET" | "POST"; headers: Record<string, string>; body?: string },
) => Promise<FetchReply>;

/** How long a request may take before it is given up as unreachable (P8). */
export const REQUEST_TIMEOUT_MS = 15_000;

/** The two timer calls a time-out needs; the shape of `online/timers.ts`'s `Timers`. */
type TimeoutTimers = { setTimer: (run: () => void, ms: number) => unknown; clearTimer: (handle: unknown) => void };

/**
 * `send` with a time-out: a request (or reading its body) that takes longer than `ms` rejects with an error, as a
 * failed network does, so the callers' ordinary "could not reach the server" path handles a hung one. A late reply is
 * ignored.
 */
export function withTimeout(send: FetchLike, ms: number, timers: TimeoutTimers): FetchLike {
  const guarded = <T>(work: () => Promise<T>): Promise<T> =>
    new Promise<T>((resolve, reject) => {
      const handle = timers.setTimer(() => reject(new Error("request timed out")), ms);
      const done = (settle: () => void): void => {
        timers.clearTimer(handle);
        settle();
      };
      work().then(
        (value) => done(() => resolve(value)),
        (error: unknown) => done(() => reject(error instanceof Error ? error : new Error("request failed"))),
      );
    });
  return async (url, init) => {
    const reply = await guarded(() => send(url, init));
    return { ok: reply.ok, status: reply.status, json: () => guarded(() => reply.json()) };
  };
}

/** Where the match lives and who is asking. `token` is the caller's access token, or null when signed out. */
export type Endpoint = { url: string; anonKey: string; matchId: string; fetch: FetchLike };

/** The two players of the match, from its `match` row; "" for one who deleted their account. */
export type Seats = { lio: string; sae: string };

/** The events of one step, as one viewer may see them. */
export type StepEvents = { seq: number; events: GameEvent[]; standIn: Side | null };

const headers = (anonKey: string, token: string | null): Record<string, string> => ({
  apikey: anonKey,
  Accept: "application/json",
  ...(token === null ? {} : { Authorization: `Bearer ${token}` }),
});

/** A read the server answered with an error status. */
export class ReadRefused extends Error {
  readonly status: number;
  constructor(table: string, status: number) {
    super(`read ${table}: status ${status}`);
    this.name = "ReadRefused";
    this.status = status;
  }
}

/** True for a read the server refused because the caller is not (or no longer) signed in: 401 or 403. */
export const isSignedOutRefusal = (error: unknown): boolean =>
  error instanceof ReadRefused && (error.status === 401 || error.status === 403);

/** GETs one table with PostgREST filters. A thrown error throws; an error status throws `ReadRefused`. */
async function select(e: Endpoint, token: string | null, table: string, query: string[]): Promise<unknown[]> {
  const reply = await e.fetch(`${e.url}/rest/v1/${table}?${query.join("&")}`, {
    method: "GET",
    headers: headers(e.anonKey, token),
  });
  if (!reply.ok) throw new ReadRefused(table, reply.status);
  const rows = await reply.json();
  if (!Array.isArray(rows)) throw new Error(`read ${table}: not a list`);
  return rows;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;
const matchFilter = (e: Endpoint): string => `match_id=eq.${encodeURIComponent(e.matchId)}`;

/** The match's two players, or null when there is no such match. Throws when the read fails. */
export async function readSeats(e: Endpoint, token: string | null): Promise<Seats | null> {
  const rows = await select(e, token, "match", ["select=lio_player,sae_player", matchFilter(e)]);
  const row = rows[0];
  if (row === undefined) return null;
  const lio = isObject(row) ? seat(row.lio_player) : undefined;
  const sae = isObject(row) ? seat(row.sae_player) : undefined;
  if (lio === undefined || sae === undefined) throw new Error("read match: bad row");
  return { lio, sae };
}

/**
 * A player column as a seat: the id, or "" for null (they deleted their account, #744). Never null, which is the id
 * of a signed-out watcher: the two would match, and the watcher would be taken for that player.
 */
function seat(value: unknown): string | undefined {
  if (value === null) return "";
  return typeof value === "string" ? value : undefined;
}

/** The viewer's latest frame, or null when there is none to read. Throws when the read fails. */
export async function readFrame(e: Endpoint, token: string | null, viewer: Viewer): Promise<Frame | null> {
  const rows = await select(e, token, "match_view", ["select=seq,frame", matchFilter(e), `viewer=eq.${viewer}`]);
  const row = rows[0];
  if (!isObject(row) || !isObject(row.frame) || typeof row.seq !== "number") return null;
  return row.frame as Frame;
}

/** The viewer's events for every step with `after < seq <= upTo`, oldest first (`after` -1 means from seq 0). */
export async function readEvents(
  e: Endpoint,
  token: string | null,
  viewer: Viewer,
  after: number,
  upTo: number,
): Promise<StepEvents[]> {
  const rows = await select(e, token, "match_event", [
    "select=seq,events,stand_in",
    matchFilter(e),
    `viewer=eq.${viewer}`,
    `seq=gt.${after}`,
    `seq=lte.${upTo}`,
    "order=seq.asc",
  ]);
  const steps: StepEvents[] = [];
  for (const row of rows) {
    if (!isObject(row) || typeof row.seq !== "number" || !Array.isArray(row.events)) {
      throw new Error("read match_event: bad row");
    }
    const standIn = row.stand_in === "lio" || row.stand_in === "sae" ? row.stand_in : null;
    if (row.seq > after && row.seq <= upTo) steps.push({ seq: row.seq, events: row.events as GameEvent[], standIn });
  }
  return steps.sort((a, b) => a.seq - b.seq);
}

/** The submit function's reply: accepted, refused with the server's code, or no usable reply at all. */
export type PostReply = { ok: true } | { ok: false; code: string; message?: string } | { ok: false; network: true };

const post = (e: Endpoint, token: string, fn: string, body: unknown): Promise<FetchReply> =>
  e.fetch(`${e.url}/functions/v1/${fn}`, {
    method: "POST",
    headers: { ...headers(e.anonKey, token), "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

/** POSTs one submission to the submit function. It never throws. */
export async function postSubmission(e: Endpoint, token: string, submission: unknown): Promise<PostReply> {
  let body: unknown;
  try {
    const reply = await post(e, token, "submit", { matchId: e.matchId, submission });
    body = await reply.json();
  } catch {
    return { ok: false, network: true };
  }
  if (isObject(body) && body.ok === true) return { ok: true };
  if (isObject(body) && body.ok === false && isObject(body.error) && typeof body.error.code === "string") {
    const { code, message } = body.error;
    return typeof message === "string" ? { ok: false, code, message } : { ok: false, code };
  }
  return { ok: false, network: true };
}

/**
 * Tells the seen function the caller has seen the turn at `seq` (O8e). Its reply is never read (a 204 has no
 * body) and every status is ignored. It never throws or rejects.
 */
export async function postSeen(e: Endpoint, token: string, seq: number): Promise<void> {
  try {
    await post(e, token, "seen", { matchId: e.matchId, seq });
  } catch {
    // A failed call changes nothing: the player may get an email for this turn.
  }
}
