// The browser gate's rule for the replay a screen asks for when the game ends (#811), proved on a real finished game
// without a browser or a stack: both hands at every step are allowed once the game is over, and nothing else hidden is.
import { createEasyPlayer } from "@terminal-dusk/ai";
import type { Side } from "@terminal-dusk/engine";
import { hostArchive, hostCreate, hostSubmit } from "@terminal-dusk/host";
import type { MatchSecret } from "@terminal-dusk/host";
import { firstDeckConfig, firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { toRecording } from "../src/replay/recording.ts";
import { URL_BASE } from "../src/transport/test/fakeSupabase.ts";
import { bodyExpected, checkResponses } from "./leakCheck.ts";
import type { Recorded } from "./leakCheck.ts";

const PLAYERS: Record<Side, string> = { lio: "alice", sae: "bob" };
const REPLAY = `${URL_BASE}/functions/v1/replay`;

/** A whole Easy-against-Easy game: what the server held at each step, and the replay its screens are served. */
function finishedGame() {
  const made = hostCreate(firstDeckRuleset, { ...firstDeckConfig(), matchId: "m1", players: PLAYERS }, "seed-1", 1_000);
  if (!made.ok) throw new Error(made.error.code);
  let now = made.value;
  const secrets = new Map<number, MatchSecret>();
  const players = {
    lio: createEasyPlayer(firstDeckRuleset, "lio", 1),
    sae: createEasyPlayer(firstDeckRuleset, "sae", 2),
  };
  for (;;) {
    secrets.set(now.secret.state.meta.seq, now.secret);
    if (now.secret.state.public.status.kind === "over") break;
    const side: Side = now.frames.lio.decision ? "lio" : "sae";
    const { decision, seq, view } = now.frames[side];
    const value = players[side](view);
    if (!decision || value === null) throw new Error(`no answer at seq ${seq}`);
    const answer = { player: PLAYERS[side], expectedSeq: seq, decisionId: decision.id, value };
    const next = hostSubmit(firstDeckRuleset, now.record, now.secret, answer, 1_001 + seq);
    if (!next.ok) throw new Error(next.error.code);
    now = next.value;
  }
  const archive = hostArchive(firstDeckRuleset, now.record, now.secret);
  if (!archive.ok) throw new Error(archive.error.code);
  return { secrets, archive: archive.value, recording: toRecording(archive.value) };
}

const { secrets, archive, recording } = finishedGame();
const LAST = recording.frames.at(-1)!.seq;
const MIDDLE = Math.floor(recording.frames.length / 2);
const reply = (body: unknown): Recorded => ({ side: "lio", url: REPLAY, text: JSON.stringify(body), atSeq: LAST });
const problems = (body: unknown): string[] => checkResponses([reply(body)], secrets).problems;
/** The served replay with its middle frame's `extra` fields added. */
const withInMiddle = (extra: object) => ({
  recording: { ...recording, frames: recording.frames.map((f, i) => (i === MIDDLE ? { ...f, ...extra } : f)) },
});

describe("the replay reply, checked by the browser gate", () => {
  it("passes a finished game's replay, which shows both hands, and counts it", () => {
    expect(checkResponses([reply({ recording })], secrets)).toEqual({ checked: 1, problems: [] });
  });

  it("finds a replay of a game that was not over, even when its reply came late", () => {
    const early = { recording: { ...recording, frames: recording.frames.slice(0, MIDDLE) } };
    expect(problems(early)).toEqual([
      `seq ${recording.frames[MIDDLE - 1]!.seq}, lio, /functions/v1/replay: a replay that does not end with the game over`,
    ]);
  });

  it("finds the seed, the setup, the move log and the players beside the four served fields", () => {
    const found = problems({ recording: archive });
    expect(found).toContain(
      `seq ${LAST}, lio, /functions/v1/replay: a replay with other fields: log, players, ruleset, seed, setup`,
    );
    expect(found).toContain(`seq ${LAST}, lio, /functions/v1/replay: the seed`);
    expect(problems({ recording, log: archive.log })).toContain(
      `seq ${LAST}, lio, /functions/v1/replay: a reply with other fields: log`,
    );
  });

  it("finds a deck's order, the generator state and a draw pile card in a frame, without naming the card", () => {
    const middle = recording.frames[MIDDLE]!.seq;
    const { state } = secrets.get(middle)!;
    const where = `seq ${middle}, lio, /functions/v1/replay`;
    expect(problems(withInMiddle({ rng: state.secret.rng }))).toEqual([`${where}: the generator state`]);
    expect(problems(withInMiddle({ order: state.secret.contingency.sae }))).toEqual([
      `${where}: sae's Contingency order`,
    ]);
    const drawn = [...state.secret.deck, ...state.secret.eras.flatMap((era) => era.cards)][0]!;
    expect(problems(withInMiddle({ top: drawn }))).toEqual([`${where}: a hidden card`]);
  });

  it("says when a screen was refused its replay, or got something that is not one", () => {
    const refused = { ok: false, error: { code: "matchNotFound", message: "There is no such match." } };
    expect(problems(refused)).toEqual([`seq ${LAST}, lio, /functions/v1/replay: no replay was served (matchNotFound)`]);
    expect(problems({ recording: { ...recording, frames: [] } })).toEqual([
      `seq ${LAST}, lio, /functions/v1/replay: no replay was served (no reason given)`,
    ]);
  });

  it("says when no state was read for a step the replay shows", () => {
    const some = new Map([...secrets].filter(([seq]) => seq !== recording.frames[MIDDLE]!.seq));
    expect(checkResponses([reply({ recording })], some).problems).toEqual([
      `seq ${recording.frames[MIDDLE]!.seq}, lio, /functions/v1/replay: no server state was read for this step to check it against`,
    ]);
  });
});

describe("which replies must have a readable body", () => {
  it("is every match-related reply but a preflight, a 204 or a redirect", () => {
    expect(bodyExpected(REPLAY, "POST", 200)).toBe(true);
    expect(bodyExpected(`${URL_BASE}/rest/v1/match_view`, "GET", 500)).toBe(true);
    expect(bodyExpected(REPLAY, "OPTIONS", 200)).toBe(false);
    expect(bodyExpected(`${URL_BASE}/rest/v1/match`, "POST", 204)).toBe(false);
    expect(bodyExpected(`${URL_BASE}/rest/v1/match`, "GET", 304)).toBe(false);
    expect(bodyExpected(`${URL_BASE}/auth/v1/otp`, "POST", 200)).toBe(false);
  });
});
