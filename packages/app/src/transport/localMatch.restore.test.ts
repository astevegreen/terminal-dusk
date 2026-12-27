// The local match's record of accepted moves and rebuilding a match from it (Continue game: an unfinished game
// against the AI is saved as its moves). The shared fixture is test/localMatchFixture.ts.
import { describe, expect, it } from "vitest";
import type { Frame } from "@terminal-dusk/host";
import { createLocalMatch } from "./localMatch.ts";
import type { LocalMatch } from "./localMatch.ts";
import { clock, config, record, resetClock, ruleset, SEED } from "./test/localMatchFixture.ts";
import type { Side } from "@terminal-dusk/engine";

function made(): LocalMatch {
  resetClock();
  const m = createLocalMatch(ruleset, config, SEED, clock);
  if (!m.ok) throw new Error(m.error.code);
  return m.value;
}

/** Plays `count` moves with each waiting side's first legal answer, through the transports. */
async function play(match: LocalMatch, count: number): Promise<void> {
  const latest: Record<Side, Frame | null> = { lio: null, sae: null };
  for (const side of ["lio", "sae"] as const) match.transportFor(side).subscribe((f) => (latest[side] = f));
  for (let n = 0; n < count; n++) {
    const side = (["lio", "sae"] as const).find((s) => latest[s]?.decision);
    const frame = side && latest[side];
    if (!side || !frame?.decision) return;
    const value = match.legalAnswers(side)[0];
    if (value === undefined) throw new Error("no legal answer");
    const result = await match
      .transportFor(side)
      .submit({ decisionId: frame.decision.id, expectedSeq: frame.seq, value });
    expect(result).toEqual({ ok: true });
  }
}

describe("local match: the moves it accepted", () => {
  it("starts with none", () => {
    expect(made().moves()).toEqual([]);
  });

  it("lists each accepted answer in order, with its side, decision, seq and value", async () => {
    const match = made();
    await play(match, 3);
    const moves = match.moves();
    expect(moves).toHaveLength(3);
    expect(moves.map((m) => ("expectedSeq" in m ? m.expectedSeq : -1))).toEqual([0, 1, 2]);
    for (const move of moves) {
      expect(["lio", "sae"]).toContain(move.side);
      expect(move).toHaveProperty("decisionId");
      expect(move).toHaveProperty("value");
    }
  });

  it("leaves out a refused answer", async () => {
    const match = made();
    const result = await match
      .transportFor("lio")
      .submit({ decisionId: "nope", expectedSeq: 0, value: { kind: "yesNo", yes: true } });
    expect(result.ok).toBe(false);
    expect(match.moves()).toEqual([]);
  });

  it("lists a resignation as the side's resign", async () => {
    const match = made();
    await play(match, 1);
    expect(await match.transportFor("sae").resign()).toEqual({ ok: true });
    expect(match.moves().at(-1)).toEqual({ side: "sae", resign: true });
  });

  it("hands out a copy: changing the list it gave changes nothing", async () => {
    const match = made();
    await play(match, 2);
    const moves = match.moves() as unknown[];
    moves.length = 0;
    expect(match.moves()).toHaveLength(2);
  });
});

describe("local match: restoring the moves of an earlier match", () => {
  it("gives every viewer the same frame as the match the moves came from", async () => {
    const first = made();
    await play(first, 4);
    const before = { lio: record(first, "lio"), sae: record(first, "sae"), spectator: record(first, "spectator") };
    const again = made();
    expect(again.restore(first.moves())).toEqual({ ok: true });
    for (const viewer of ["lio", "sae", "spectator"] as const) {
      const now = record(again, viewer).frames[0];
      const was = before[viewer].frames[0];
      expect(now?.seq).toBe(was?.seq);
      expect(now?.view).toEqual(was?.view);
      expect(now?.decision).toEqual(was?.decision);
      expect(now?.events).toEqual(was?.events);
    }
    expect(again.moves()).toEqual(first.moves());
  });

  it("delivers each restored move's frame to a subscriber made before the restore, in order", async () => {
    const first = made();
    await play(first, 3);
    const again = made();
    const lio = record(again, "lio");
    again.restore(first.moves());
    expect(lio.frames.map((f) => f.seq)).toEqual([0, 1, 2, 3]);
  });

  it("plays on after the restore as the earlier match would", async () => {
    const first = made();
    await play(first, 2);
    const again = made();
    again.restore(first.moves());
    await play(first, 1);
    await play(again, 1);
    expect(again.moves()).toEqual(first.moves());
  });

  it("restores a finished game, whose archive is then ready", async () => {
    const first = made();
    await play(first, 100);
    expect(first.archive()).not.toBeNull();
    const again = made();
    expect(again.restore(first.moves())).toEqual({ ok: true });
    expect(again.archive()).not.toBeNull();
  });

  it("keeps the coach's mark on the answers it was asked about, through a restore and into the archive", async () => {
    resetClock();
    const m = createLocalMatch(ruleset, config, SEED, clock, undefined, undefined, (side) => side === "lio");
    if (!m.ok) throw new Error(m.error.code);
    await play(m.value, 100);
    const moves = m.value.moves();
    for (const move of moves) expect("coached" in move, move.side).toBe(move.side === "lio");
    const again = made();
    expect(again.restore(moves)).toEqual({ ok: true });
    expect(again.moves()).toEqual(moves);
    expect(again.archiveError()).toBeNull();
    expect(again.archive()).not.toBeNull();
  });

  it("refuses a move the rules refuse, keeping the moves made before it", async () => {
    const first = made();
    await play(first, 2);
    const [one] = first.moves();
    if (!one) throw new Error("no move");
    const again = made();
    const result = again.restore([
      one,
      { side: "lio", decisionId: "nope", expectedSeq: 1, value: { kind: "yesNo", yes: true } },
    ]);
    expect(result.ok).toBe(false);
    expect(again.moves()).toEqual([one]);
  });

  it("refuses once a move has been made, and changes nothing", async () => {
    const first = made();
    await play(first, 2);
    const again = made();
    await play(again, 1);
    expect(again.restore(first.moves())).toEqual({ ok: false, error: { code: "alreadyStarted" } });
    expect(again.moves()).toHaveLength(1);
  });

  it("restoring no moves is the fresh match", () => {
    const match = made();
    expect(match.restore([])).toEqual({ ok: true });
    expect(match.moves()).toEqual([]);
  });
});
