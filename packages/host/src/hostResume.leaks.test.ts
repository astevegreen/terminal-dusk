// A resumed game gives away nothing hidden (#1144): after a game played some turns in is saved and resumed into a
// fresh host, every frame sent from then on (each side's and the spectator's) holds no seed, generator state, deck
// order, draw pile or era card, no rival's hand, picks or knowledge, and no secret compartment. Two ways to resume are
// checked: the saved record and secret stored as JSON and loaded back (the server's way), and the accepted moves
// replayed through a new host from the seed (the app's way against the AI, transport/localMatch.ts).
import { SIDES } from "@terminal-dusk/engine";
import type { Viewer } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { hostCreate } from "./hostCreate.ts";
import { makeConfig, NOW, ruleset, SEED } from "./test/match.ts";
import { accept, nextSide, started, submissionFor } from "./test/play.ts";
import { leaksFor, withoutCards } from "./test/secretLeaks.ts";
import type { HostResult, Submission } from "./types.ts";

const VIEWERS: readonly Viewer[] = [...SIDES, "spectator"];
const SAVED_AFTER = 3;

/** The game played on from `host` to its end; every step it went through, `host` first. */
function playOn(host: HostResult): HostResult[] {
  const steps = [host];
  while (steps.at(-1)!.record.status.kind === "active") {
    const last = steps.at(-1)!;
    steps.push(accept(last, submissionFor(last, nextSide(last)), NOW + 100 + steps.length));
  }
  return steps;
}

/** A game played SAVED_AFTER moves in: the moves made, and the host it had reached. */
function playedToSave(): { saved: HostResult; moves: Submission[] } {
  let host = started();
  const moves: Submission[] = [];
  for (let i = 0; i < SAVED_AFTER; i++) {
    const submission = submissionFor(host, nextSide(host));
    moves.push(submission);
    host = accept(host, submission, NOW + 1 + i);
  }
  return { saved: host, moves };
}

/** What every frame of `steps` gives away to its viewer, by step and viewer; never the card itself. */
function leaksOf(steps: HostResult[]): string[] {
  return steps.flatMap((s, i) =>
    VIEWERS.flatMap((viewer) =>
      leaksFor(JSON.stringify(s.frames[viewer]), s.secret, viewer).map(
        (leak) => `step ${i}, ${viewer}: ${withoutCards(leak)}`,
      ),
    ),
  );
}

describe("a resumed game's frames give away nothing hidden", () => {
  const { saved, moves } = playedToSave();

  it("the game is played turns in before it is saved, so the save is not just the start", () => {
    expect(saved.record.seq).toBeGreaterThanOrEqual(SAVED_AFTER);
    expect(saved.record.status.kind).toBe("active");
  });

  it("loaded back from the stored record and secret, every later frame of every viewer is clean", () => {
    const loaded: HostResult = {
      ...saved,
      record: JSON.parse(JSON.stringify(saved.record)),
      secret: JSON.parse(JSON.stringify(saved.secret)),
    };
    const steps = playOn(loaded);
    expect(steps.length).toBeGreaterThan(1);
    expect(leaksOf(steps.slice(1))).toEqual([]);
  });

  it("replayed from the seed into a new host, every frame of every viewer is clean", () => {
    const fresh = hostCreate(ruleset, makeConfig(), SEED, NOW);
    if (!fresh.ok) throw new Error(`hostCreate failed: ${fresh.error.code}`);
    const steps = [fresh.value];
    for (const [i, move] of moves.entries()) steps.push(accept(steps.at(-1)!, move, NOW + 1 + i));
    expect(steps.at(-1)!.record.seq).toBe(saved.record.seq);
    steps.push(...playOn(steps.at(-1)!).slice(1));
    expect(leaksOf(steps)).toEqual([]);
  });

  it("each side's frame after the resume still shows its own hand, so the check is not passing by showing nothing", () => {
    const after = playOn(saved)[1]!;
    for (const side of SIDES) {
      const text = JSON.stringify(after.frames[side]);
      for (const card of after.secret.state.private[side].hand) expect(text).toContain(JSON.stringify(card));
    }
  });
});
