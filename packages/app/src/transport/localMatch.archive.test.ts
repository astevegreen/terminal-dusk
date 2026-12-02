// The local transport, the half about answering from inside onFrame and the replay archive. Subscribing, throwing
// subscribers, playing and refusals are in localMatch.test.ts; the shared fixture is test/localMatchFixture.ts.
import { hostArchive, hostSubmit } from "@terminal-dusk/host";
import type { Frame, HostResult } from "@terminal-dusk/host";
import type { Side } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import { createLocalMatch } from "./localMatch.ts";
import type { LocalMatch } from "./localMatch.ts";
import {
  clock,
  config,
  firstAnswer,
  nextMove,
  record,
  resetClock,
  ruleset,
  SEED,
  setup,
  T0,
} from "./test/localMatchFixture.ts";
import type { MatchTransport } from "./matchTransport.ts";

describe("local transport: answering from inside onFrame", () => {
  it("still gives every viewer's subscribers every frame, in seq order", async () => {
    const { match, mirror } = setup();
    const lio = match.transportFor("lio");
    const sae = match.transportFor("sae");
    const spectator = record(match, "spectator");
    const lioSeen: number[] = [];
    const saeSeen: number[] = [];
    const pending: Promise<unknown>[] = [];
    // The LIO subscriber answers for whichever side waits, as soon as it sees a new frame.
    let h = mirror.current;
    const answerFrom = (own: MatchTransport, ownSide: Side, log: number[]) => (frame: Frame) => {
      log.push(frame.seq);
      if (frame.decision && frame.decision.side === ownSide && frame.seq === h.record.seq) {
        const value = firstAnswer(h, ownSide);
        const next = hostSubmit(
          ruleset,
          h.record,
          h.secret,
          {
            player: h.record.players[ownSide],
            expectedSeq: h.record.seq,
            decisionId: frame.decision.id,
            value,
          },
          T0 + 1000 + frame.seq,
        );
        if (next.ok) h = next.value;
        pending.push(own.submit({ decisionId: frame.decision.id, expectedSeq: frame.seq, value }));
      }
    };
    lio.subscribe(answerFrom(lio, "lio", lioSeen));
    sae.subscribe(answerFrom(sae, "sae", saeSeen));
    for (let i = 0; i < 20 && pending.length <= i; i++) await Promise.resolve();
    while (pending.length > 0) await pending.shift();
    await new Promise((r) => setTimeout(r, 0));
    const finalSeq = spectator.frames.at(-1)!.seq;
    expect(finalSeq).toBeGreaterThan(1);
    const upTo = Array.from({ length: finalSeq + 1 }, (_, i) => i);
    expect(spectator.frames.map((f) => f.seq)).toEqual(upTo);
    expect(lioSeen).toEqual(upTo);
    expect(saeSeen).toEqual(upTo);
  });
});

describe("local transport: the replay archive", () => {
  /** Plays the fixture game to its end through the lio and sae transports. */
  async function playToEnd(match: LocalMatch, mirror: { current: HostResult }): Promise<number> {
    let steps = 0;
    while (mirror.current.record.status.kind === "active") {
      const move = nextMove(mirror.current);
      const hosted = hostSubmit(ruleset, mirror.current.record, mirror.current.secret, move.submission, T0 + steps + 1);
      if (!hosted.ok) throw new Error(hosted.error.code);
      mirror.current = hosted.value;
      steps++;
      expect(await match.transportFor(move.s).submit(move.args)).toEqual({ ok: true });
    }
    return steps;
  }

  it("is null during the game and after a refused submission", async () => {
    const { match, mirror } = setup();
    expect(match.archive()).toBeNull();
    const move = nextMove(mirror.current);
    await match.transportFor(move.s).submit({ ...move.args, expectedSeq: 5 });
    expect(match.archive()).toBeNull();
    expect(match.archiveError()).toBeNull();
  });

  it("holds one frame per answer plus the first once the game ends, with the last frame's status", async () => {
    const { match, mirror } = setup();
    const steps = await playToEnd(match, mirror);
    const archive = match.archive();
    expect(archive).not.toBeNull();
    expect(archive!.frames).toHaveLength(steps + 1);
    expect(archive!.status).toEqual(archive!.frames.at(-1)!.view.public.status);
    expect(archive!.status.kind).toBe("over");
    expect(match.archiveError()).toBeNull();
  });

  it("is already there when a subscriber handles the game-over frame", async () => {
    const { match, mirror } = setup();
    const seenAtEnd: boolean[] = [];
    match.transportFor("spectator").subscribe((frame) => {
      if (frame.view.public.status.kind !== "active") seenAtEnd.push(match.archive() !== null);
    });
    await playToEnd(match, mirror);
    expect(seenAtEnd).toEqual([true]);
  });

  it("archives a resignation", async () => {
    const { match } = setup();
    await match.transportFor("lio").resign();
    expect(match.archive()).not.toBeNull();
    expect(match.archive()!.frames).toHaveLength(2);
  });

  it("runs the archive step once, however many frames are delivered", async () => {
    resetClock();
    let calls = 0;
    const made = createLocalMatch(ruleset, config, SEED, clock, (...args) => {
      calls++;
      return hostArchive(...args);
    });
    if (!made.ok) throw new Error(made.error.code);
    record(made.value, "lio");
    await made.value.transportFor("lio").resign();
    // More frames reach new subscribers after the end, and a later submission is refused; none re-archives.
    record(made.value, "spectator");
    record(made.value, "sae");
    await made.value.transportFor("sae").resign();
    expect(calls).toBe(1);
    expect(made.value.archive()).not.toBeNull();
  });

  it("leaves archive() null and reports the code when the archive step fails; the game itself is unaffected", async () => {
    resetClock();
    const made = createLocalMatch(ruleset, config, SEED, clock, () => ({
      ok: false,
      error: { code: "verifyFailed" },
    }));
    if (!made.ok) throw new Error(made.error.code);
    const lio = record(made.value, "lio");
    expect(await made.value.transportFor("lio").resign()).toEqual({ ok: true });
    expect(made.value.archive()).toBeNull();
    expect(made.value.archiveError()).toBe("verifyFailed");
    expect(lio.frames.at(-1)!.view.public.status.kind).not.toBe("active");
  });
});
