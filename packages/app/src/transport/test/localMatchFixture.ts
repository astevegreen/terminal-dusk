// Shared fixture of the local match tests (localMatch.test.ts and localMatch.archive.test.ts): a small two-turn
// match, a clock that ticks once per call, and helpers to record frames and make the next legal move.
import { legalAnswers, pendingFor, SIDES } from "@terminal-dusk/engine";
import type { AnswerValue, CardDef, CardId, Ruleset, Side, Viewer } from "@terminal-dusk/engine";
import { hostCreate } from "@terminal-dusk/host";
import type { Frame, HostResult, MatchConfig, Submission } from "@terminal-dusk/host";
import { createLocalMatch } from "../localMatch.ts";
import type { LocalMatch } from "../localMatch.ts";
import type { MatchTransport } from "../matchTransport.ts";

export const SEED = "local-seed-1";
export const T0 = 1_700_000_000_000;
export const VIEWERS: Viewer[] = ["lio", "sae", "spectator"];

const side = (id: CardId): Side | "neutral" => (id.startsWith("l") ? "lio" : id.startsWith("s") ? "sae" : "neutral");
const card = (id: CardId): CardDef => ({
  id,
  era: id.startsWith("e") ? "late" : "test",
  ops: 1,
  affiliation: side(id),
  effect: [],
});
const LIO = ["l1", "l2", "l3", "l4"];
const SAE = ["s1", "s2", "s3", "s4"];
export const ruleset: Ruleset = {
  id: "local-test-ruleset",
  cards: [...LIO, ...SAE, "n1", "n2", "z1", "z2", "z3", "e1", "e2"].map(card),
};
export const config: MatchConfig = {
  matchId: "match-1",
  players: { lio: "alice", sae: "bob" },
  setup: {
    hands: { lio: [...LIO, "n1"], sae: [...SAE, "n2"] },
    deck: ["z1", "z2", "z3"],
    turns: 2,
    playsPerTurn: 1,
    // The smallest hand size: the dealt hands never drop below it, so this match draws no cards.
    handSize: 2,
    eras: [{ era: "late", turn: 2, cards: ["e1", "e2"] }],
    contingency: { lio: [1, 2, 3, 4, 5, 6], sae: [1, 2, 3, 4, 5, 6], world: [1, 2, 3, 4, 5, 6] },
  },
};

let tick = 0;
export const resetClock = (): void => {
  tick = 0;
};
export const clock = (): number => T0 + tick++;

/** A local match, plus a mirror of the host called directly with the same inputs. */
export function setup() {
  tick = 0;
  const made = createLocalMatch(ruleset, config, SEED, clock);
  if (!made.ok) throw new Error(made.error.code);
  const first = hostCreate(ruleset, config, SEED, T0);
  if (!first.ok) throw new Error(first.error.code);
  return { match: made.value, mirror: { current: first.value as HostResult } };
}

/** Records every frame a viewer's transport delivers. */
export function record(match: LocalMatch, viewer: Viewer): { frames: Frame[]; stop: () => void; t: MatchTransport } {
  const t = match.transportFor(viewer);
  const frames: Frame[] = [];
  const stop = t.subscribe((f) => frames.push(f));
  return { frames, stop, t };
}

const waitingSide = (h: HostResult): Side => SIDES.find((s) => pendingFor(h.secret.state, s) !== null)!;
export const firstAnswer = (h: HostResult, s: Side): AnswerValue => legalAnswers(ruleset, h.secret.state, s)[0]!;

/** The send arguments, and the equal host submission, for the side now waiting. */
export function nextMove(h: HostResult) {
  const s = waitingSide(h);
  const decisionId = pendingFor(h.secret.state, s)!.id;
  const args = { decisionId, expectedSeq: h.record.seq, value: firstAnswer(h, s) };
  const submission: Submission = { player: h.record.players[s], ...args };
  return { s, args, submission };
}
