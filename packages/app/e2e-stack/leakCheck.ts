// The browser gate's leak check (A10): every response the stack sent to a browser is checked, for the side that
// browser plays, against what the server held at the step the response shows. No Playwright here, so Vitest
// proves it (helpers.test.ts). Reports name the kind of leak and the step, never a card (`withoutCards`).
import type { Side } from "@terminal-dusk/engine";
import type { MatchSecret } from "@terminal-dusk/host";
import { canonical, leaksFor, leaksIn, replayView, withoutCards } from "@terminal-dusk/host/test/secret-leaks";

/** One response the stack sent a browser: its body, and the server's step when it arrived. */
export type Recorded = { side: Side; url: string; text: string; atSeq: number };

/** The function a screen sends each answer to. */
export const SUBMIT_PATH = "/functions/v1/submit";

/** The function a screen asks for a finished game's replay (#811). */
export const REPLAY_PATH = "/functions/v1/replay";

/** The tables whose rows each carry their own step. */
const ROW_TABLES = /\/rest\/v1\/(match_view|match_event)$/;

/** Parses `text` as JSON, or null when it isn't. */
function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** The highest step a match_view response shows (the frame its browser was just given), or null. */
export function frameSeqOf(response: Pick<Recorded, "url" | "text">): number | null {
  if (new URL(response.url).pathname !== "/rest/v1/match_view") return null;
  const rows = parse(response.text);
  if (!Array.isArray(rows)) return null;
  const seqs = rows.map((row: { seq?: unknown }) => row.seq).filter((seq): seq is number => typeof seq === "number");
  return seqs.length === 0 ? null : Math.max(...seqs);
}

/** The pieces of one body to check: each row of a match table with its own step, else the whole body. */
function piecesOf(response: Recorded): { seq: number; text: string; viewer?: unknown }[] {
  const parsed = ROW_TABLES.test(new URL(response.url).pathname) ? parse(response.text) : null;
  if (Array.isArray(parsed)) {
    return parsed.map((row: { seq?: unknown; frame?: { viewer?: unknown } }) => ({
      seq: typeof row.seq === "number" ? row.seq : response.atSeq,
      text: canonical(row),
      viewer: row.frame?.viewer,
    }));
  }
  const whole = parse(response.text);
  return [{ seq: response.atSeq, text: whole === null ? response.text : canonical(whole) }];
}

/** The problems in one piece of a response, checked against the secret of the piece's own step. */
function problemsIn(
  piece: { seq: number; text: string; viewer?: unknown },
  side: Side,
  where: string,
  secret: MatchSecret,
): string[] {
  const problems: string[] = [];
  if (piece.viewer !== undefined && piece.viewer !== side && piece.viewer !== "spectator") {
    problems.push(`seq ${piece.seq}, ${where}: the rival's frame`);
  }
  for (const leak of leaksFor(piece.text, secret, side)) {
    problems.push(`seq ${piece.seq}, ${where}: ${withoutCards(leak)}`);
  }
  return problems;
}

/** Rest and function replies are match-related; sign-in replies and the page's own files are not. */
const isMatchRelated = (url: string): boolean => /^\/(rest|functions)\/v1\//.test(new URL(url).pathname);

/**
 * Whether a reply must have a body the check can read: a match-related one that is not a preflight, a 204 or a redirect.
 * One that can't be read was not checked, so the gate reports it.
 */
export const bodyExpected = (url: string, method: string, status: number): boolean =>
  isMatchRelated(url) && method !== "OPTIONS" && status !== 204 && (status < 300 || status > 399);

/**
 * Whether a reply's status fails the gate: any server error, and a refusal of anything match-related but an answer (the
 * game passes over a choice the rules refuse, and counts it). Its error body was checked, but not the data asked for.
 */
export const isBroken = (url: string, status: number): boolean =>
  status >= 500 || (status >= 400 && isMatchRelated(url) && new URL(url).pathname !== SUBMIT_PATH);

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null;
/** The names of `value`'s fields that are not in `allowed`, in order. */
const otherFields = (value: object, allowed: string[]): string =>
  Object.keys(value)
    .filter((key) => !allowed.includes(key))
    .sort((a, b) => (a < b ? -1 : 1))
    .join(", ");

/** The hidden things in one step of a replay: both sides' hands, knowledge and picks may show, and nothing else. */
function leaksInReplayFrame(frame: unknown, secret: MatchSecret): string[] {
  const { lio, sae } = secret.state.private;
  const shown = new Set(
    [lio, sae].flatMap((side) => [
      ...side.hand,
      ...side.knowledge,
      ...side.picks.flatMap(({ value }) => ("card" in value ? [value.card] : [])),
    ]),
  );
  return leaksIn(canonical(frame), secret).filter((leak) => {
    const card = /^card "(.*)"$/.exec(leak)?.[1];
    return card === undefined || !shown.has(card);
  });
}

/** The problems in one step of a replay: it must hold its step, the server's own omniscient view, events, and no more. */
function problemsInFrame(frame: unknown, secret: MatchSecret): string[] {
  const fields = isObject(frame) ? frame : {};
  const problems = leaksInReplayFrame(frame, secret).map((leak) => withoutCards(leak));
  const others = otherFields(fields, ["seq", "view", "events"]);
  if (others !== "") problems.push(`a frame with other fields: ${others}`);
  if (canonical(fields.view ?? null) !== canonical(replayView(secret))) {
    problems.push("a view that is not the server's own at this step");
  }
  return problems;
}

const NO_STATE = "no server state was read for this step to check it against";

/** The problems in a replay reply outside its frames, checked against `end`, the secret of its last step. */
function problemsAroundFrames(
  body: Record<string, unknown>,
  recording: Record<string, unknown>,
  end: MatchSecret | undefined,
): string[] {
  const problems: string[] = [];
  const besideReply = otherFields(body, ["recording"]);
  if (besideReply !== "") problems.push(`a reply with other fields: ${besideReply}`);
  const besideFour = otherFields(recording, ["matchId", "seedHash", "status", "frames"]);
  if (besideFour !== "") problems.push(`a replay with other fields: ${besideFour}`);
  if (end === undefined) return problems; // the last frame is reported with NO_STATE
  const { status } = end.state.public;
  if (status.kind !== "over") problems.push("a replay that does not end with the game over");
  if (canonical(recording.status ?? null) !== canonical(status)) problems.push("a status that is not the server's own");
  const rest = canonical({ ...body, recording: { ...recording, frames: [] } });
  return [...problems, ...leaksIn(rest, end).map((leak) => withoutCards(leak))];
}

/**
 * The problems in a reply of the replay function (#811). It serves omniscient frames, so it is right only for a game
 * that is over, with exactly the four fields a client may hold and every step of the game; each frame is checked against
 * its own step's secret. A refusal is a problem too: the screens ask once the game is over, so the gate must see the replay to check it.
 */
function replayProblems(response: Recorded, secrets: ReadonlyMap<number, MatchSecret>): string[] {
  const at = (seq: number, problem: string): string => `seq ${seq}, ${response.side}, ${REPLAY_PATH}: ${problem}`;
  const body = parse(response.text);
  const recording = isObject(body) ? body.recording : undefined;
  const frames = isObject(recording) && Array.isArray(recording.frames) ? (recording.frames as unknown[]) : [];
  if (!isObject(body) || !isObject(recording) || frames.length === 0) {
    const error = isObject(body) && isObject(body.error) ? body.error.code : undefined;
    return [at(response.atSeq, `no replay was served (${typeof error === "string" ? error : "no reason given"})`)];
  }
  const seqs = frames.map((frame) => (isObject(frame) && typeof frame.seq === "number" ? frame.seq : -1));
  const last = seqs.at(-1) as number;
  const inFrames = frames.flatMap((frame, i) => {
    const seq = seqs[i] as number;
    const secret = secrets.get(seq);
    const found = secret === undefined ? [NO_STATE] : problemsInFrame(frame, secret);
    return found.map((problem) => at(seq, problem));
  });
  const around = problemsAroundFrames(body, recording, secrets.get(last));
  const missing = [...secrets.keys()].filter((seq) => !seqs.includes(seq)).length;
  if (missing > 0) around.push(`a replay without ${missing} of the game's steps`);
  return [...around.map((problem) => at(last, problem)), ...inFrames];
}

/**
 * Checks every match-related body in `responses` against the secret of its own step. Returns how many bodies it
 * checked and one line per problem, each naming the step, the side, the path and the kind of leak.
 */
export function checkResponses(
  responses: Recorded[],
  secrets: ReadonlyMap<number, MatchSecret>,
): { checked: number; problems: string[] } {
  const problems: string[] = [];
  let checked = 0;
  for (const response of responses) {
    if (response.text === "" || !isMatchRelated(response.url)) continue;
    checked += 1;
    const path = new URL(response.url).pathname;
    if (path === REPLAY_PATH) {
      problems.push(...replayProblems(response, secrets));
      continue;
    }
    const where = `${response.side}, ${path}`;
    for (const piece of piecesOf(response)) {
      const secret = secrets.get(piece.seq);
      if (!secret) {
        problems.push(`seq ${piece.seq}, ${where}: ${NO_STATE}`);
        continue;
      }
      problems.push(...problemsIn(piece, response.side, where, secret));
    }
  }
  return { checked, problems };
}
