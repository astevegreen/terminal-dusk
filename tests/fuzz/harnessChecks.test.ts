// Tests for the fuzz harness itself, the checks half: invariants 4 to 6, the seed fingerprint, verifyGame and the
// failure reports. The game counts, generators and invariant 1 are in harness.test.ts; the shared setup is harnessKit.ts.
import { seedHash, verifyGame } from "@terminal-dusk/engine";
import type { Answer, GameEvent, GameState } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import {
  attempt,
  checkNoLeaks,
  checkRebuilds,
  checkSeedHash,
  checkStep,
  checkVerify,
  hiddenFrom,
  leaksIn,
  NEW_GAME,
} from "./checks.ts";
import { DECK, harnessSetup, SEED, started } from "./harnessKit.ts";
import { byCodeUnit } from "./order.ts";
import { checkReplay, playFuzzGame, playRecorded, randomGame, ruleset } from "./play.ts";
import type { GameRecord } from "./play.ts";
import { seededRng } from "./random.ts";

describe("invariant 4: no view gives away the seed, the generator state or a hidden card", () => {
  it("hides the draw pile and the other side's hand from a side, and both hands from a spectator", () => {
    const s = started();
    expect(hiddenFrom(s, "lio").sort(byCodeUnit)).toEqual([...DECK, "c2", "c5"].sort(byCodeUnit));
    expect(hiddenFrom(s, "sae").sort(byCodeUnit)).toEqual([...DECK, "c1", "c4"].sort(byCodeUnit));
    expect(hiddenFrom(s, "spectator").sort(byCodeUnit)).toEqual([...DECK, "c1", "c4", "c2", "c5"].sort(byCodeUnit));
  });

  it("looks for each hidden card ID as a whole quoted string, so c1 is not set off by c10", () => {
    const secrets = { seed: SEED, rng: [1, 2, 3, 4], hidden: ["c1"] };
    expect(leaksIn('{"discard":["c10"]}', secrets)).toEqual([]);
    expect(leaksIn('{"discard":["c1"]}', secrets)).toEqual(['card "c1"']);
  });

  it("finds the seed, and the generator state by its exact JSON text", () => {
    const secrets = { seed: SEED, rng: [12, 345, 6789, 10], hidden: [] };
    expect(leaksIn(`{"x":"${SEED}"}`, secrets)).toEqual(["the seed"]);
    expect(leaksIn(`{"x":"${SEED}-hash"}`, secrets)).toEqual([]);
    expect(leaksIn('{"x":[12,345,6789,10]}', secrets)).toEqual(["the generator state"]);
    expect(leaksIn('{"x":[12,345,6789,1]}', secrets)).toEqual([]);
  });

  it("passes the views of a fresh game", () => {
    expect(() => checkNoLeaks(started(), [], SEED)).not.toThrow();
  });

  it("fails a view that shows a card still in the draw pile", () => {
    const s = started();
    const leaky = { ...s, public: { ...s.public, discard: ["c10"] } };
    expect(() => checkNoLeaks(leaky, [], SEED)).toThrow(/view for 'lio' shows card "c10"/);
  });

  it("fails an event list that shows a card hidden from that viewer", () => {
    const events: GameEvent[] = [{ kind: "marker", visibility: "public", label: "c2" }];
    expect(() => checkNoLeaks(started(), events, SEED)).toThrow(/events for 'lio' show card "c2"/);
  });

  it("does not count a card a side drew as hidden from that side", () => {
    const events: GameEvent[] = [
      {
        kind: "cardDrawn",
        visibility: "lio",
        side: "lio",
        card: "c1",
        publicForm: { kind: "cardDrawnHidden", visibility: "public", side: "lio" },
      },
    ];
    expect(() => checkNoLeaks(started(), events, SEED)).not.toThrow();
  });
});

describe("the seed fingerprint: every view shows the true hash of the seed", () => {
  it("passes a fresh game", () => {
    expect(() => checkSeedHash(started(), SEED)).not.toThrow();
  });

  it("fails when a view's meta.seedHash has been changed by hand", () => {
    const s = started();
    const forged = { ...s, meta: { ...s.meta, seedHash: seedHash("another-seed") } };
    expect(() => checkSeedHash(forged, SEED)).toThrow(/view for 'lio' shows a seedHash that is not the hash/);
  });

  it("is part of the checks on every step of a played game", () => {
    const s = started();
    const forged = { ...s, meta: { ...s.meta, seedHash: seedHash("another-seed") } };
    expect(() => checkStep(ruleset, harnessSetup, forged, [], SEED, NEW_GAME)).toThrow(/not the hash of the seed/);
  });
});

describe("invariant 5: reconstruct rebuilds the exact state", () => {
  it("passes a fresh game", () => {
    expect(() => checkRebuilds(started())).not.toThrow();
  });

  it("fails a state with a field outside the three compartments", () => {
    const odd = { ...started(), extra: 1 } as GameState;
    expect(() => checkRebuilds(odd)).toThrow(/reconstruct for 'lio' does not rebuild the state: state\.extra differs/);
  });
});

describe("invariant 6: replaying the answer log gives the same final state", () => {
  it("fails when the final state differs from the replay", () => {
    const { record, final } = playFuzzGame(2);
    expect(() => checkReplay(ruleset, record, final)).not.toThrow();
    const changed = { ...final, public: { ...final.public, turn: final.public.turn + 1 } };
    expect(() => checkReplay(ruleset, record, changed)).toThrow(/state\.public\.turn/);
  });
});

describe("verifyGame on a finished game", () => {
  const GAMES = 20;
  const ended = Array.from({ length: GAMES }, (_, i) => playFuzzGame(i + 1));

  it("refuses a wrong seed and a log missing its last answer, on about 20 random games", () => {
    for (const { record } of ended) {
      const wrongSeed = verifyGame(ruleset, record.setup, `${record.seed}-wrong`, record.answers);
      expect(!wrongSeed.ok && wrongSeed.error.code).toBe("seedMismatch");
      const cutShort = verifyGame(ruleset, record.setup, record.seed, record.answers.slice(0, -1));
      expect(!cutShort.ok && cutShort.error.code).toBe("unfinishedLog");
    }
  });

  it("checkVerify fails when the final state or the events differ from the game's own", () => {
    const { record, final } = ended[0]!;
    const r = verifyGame(ruleset, record.setup, record.seed, record.answers);
    if (!r.ok) throw new Error("verifyGame refused a finished game");
    expect(() => checkVerify(ruleset, record, final, r.value.events)).not.toThrow();
    const changed = { ...final, public: { ...final.public, turn: final.public.turn + 1 } };
    expect(() => checkVerify(ruleset, record, changed, r.value.events)).toThrow(
      /different final state: state.public.turn/,
    );
    expect(() => checkVerify(ruleset, record, final, r.value.events.slice(1))).toThrow(/different events/);
    expect(() =>
      checkVerify(ruleset, { ...record, answers: record.answers.slice(0, -1) }, final, r.value.events),
    ).toThrow(/unfinishedLog/);
  });
});

describe("failure reports", () => {
  it("an engine call that throws is reported with its name, not as a crash", () => {
    expect(() =>
      attempt("viewFor('lio')", () => {
        throw new TypeError("Cannot assign to read only property");
      }),
    ).toThrow("viewFor('lio') threw: TypeError: Cannot assign to read only property");
  });

  it("a failing game prints its seed and answer list, ready to keep as a fixed case", () => {
    const bad: Answer = {
      decisionId: "no-such-decision",
      side: "lio",
      value: { kind: "playCardAs", card: "c1", as: "event" },
    };
    const record: GameRecord = { setup: randomGame(seededRng(3), 3).setup, seed: "fuzz-3", answers: [bad] };
    let report = "";
    try {
      playRecorded("bad answer", record);
    } catch (err) {
      report = String(err);
    }
    expect(report).toContain('Fixed game "bad answer" failed at answer 1');
    expect(report).toContain("unknownDecision");
    expect(report).toContain('"fuzz-3"');
    expect(report).toContain(JSON.stringify([bad]));
    expect(report).toContain("tests/fuzz/fixedGames.ts");
  });
});
