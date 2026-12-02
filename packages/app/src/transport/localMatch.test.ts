// The local transport: subscribing, throwing subscribers, playing and refusals. Answering from inside onFrame and the
// replay archive are in localMatch.archive.test.ts; the shared fixture is test/localMatchFixture.ts.
import type { Viewer } from "@terminal-dusk/engine";
import { hostArchive, hostCreate, hostSubmit } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { createLocalMatch } from "./localMatch.ts";
import type { LocalMatch } from "./localMatch.ts";
import {
  clock,
  config,
  nextMove,
  record,
  resetClock,
  ruleset,
  SEED,
  setup,
  T0,
  VIEWERS,
} from "./test/localMatchFixture.ts";

describe("local transport: subscribing", () => {
  it("gives each viewer its own first frame at once, equal to the host's", () => {
    const { match, mirror } = setup();
    for (const viewer of VIEWERS) {
      const r = record(match, viewer);
      expect(r.frames).toEqual([mirror.current.frames[viewer]]);
    }
  });

  it("gives several subscribers to one viewer every frame, and stops after unsubscribing", async () => {
    const { match, mirror } = setup();
    const a = record(match, "lio");
    const b = record(match, "lio");
    const move = nextMove(mirror.current);
    a.stop();
    const result = await match.transportFor(move.s).submit(move.args);
    expect(result).toEqual({ ok: true });
    expect(a.frames).toHaveLength(1);
    expect(b.frames.map((f) => f.seq)).toEqual([0, 1]);
  });
});

describe("local transport: a subscriber that throws", () => {
  it("still accepts the submit, and every later subscriber of every viewer gets the new frame", async () => {
    const { match, mirror } = setup();
    let thrown = 0;
    match.transportFor("lio").subscribe((frame) => {
      if (frame.seq > 0) {
        thrown++;
        throw new Error("a broken screen");
      }
    });
    const lio = record(match, "lio");
    const sae = record(match, "sae");
    const spectator = record(match, "spectator");
    const move = nextMove(mirror.current);
    expect(await match.transportFor(move.s).submit(move.args)).toEqual({ ok: true });
    expect(thrown).toBe(1);
    for (const r of [lio, sae, spectator]) expect(r.frames.map((f) => f.seq)).toEqual([0, 1]);
  });
});

describe("local transport: telling the caller about a subscriber that throws (O15)", () => {
  const breakLio = (match: LocalMatch, error: unknown): void => {
    match.transportFor("lio").subscribe((frame) => {
      if (frame.seq > 0) throw error;
    });
  };
  const made = (onError?: (error: unknown, viewer: Viewer) => void) => {
    resetClock();
    const m = createLocalMatch(ruleset, config, SEED, clock, hostArchive, onError);
    if (!m.ok) throw new Error(m.error.code);
    const first = hostCreate(ruleset, config, SEED, T0);
    if (!first.ok) throw new Error(first.error.code);
    return { match: m.value, mirror: first.value };
  };
  it("passes the error and the viewer to onSubscriberError, and the match carries on", async () => {
    const seen: { error: unknown; viewer: Viewer }[] = [];
    const { match, mirror } = made((error, viewer) => seen.push({ error, viewer }));
    const boom = new Error("a broken screen");
    breakLio(match, boom);
    const sae = record(match, "sae");
    const move = nextMove(mirror);
    expect(await match.transportFor(move.s).submit(move.args)).toEqual({ ok: true });
    expect(seen).toEqual([{ error: boom, viewer: "lio" }]);
    expect(sae.frames.map((f) => f.seq)).toEqual([0, 1]);
  });
  it("is not called when no subscriber throws", async () => {
    let calls = 0;
    const { match, mirror } = made(() => calls++);
    record(match, "lio");
    const move = nextMove(mirror);
    await match.transportFor(move.s).submit(move.args);
    expect(calls).toBe(0);
  });
  it("carries on when onSubscriberError itself throws", async () => {
    const { match, mirror } = made(() => {
      throw new Error("a broken logger");
    });
    breakLio(match, new Error("a broken screen"));
    const sae = record(match, "sae");
    const move = nextMove(mirror);
    expect(await match.transportFor(move.s).submit(move.args)).toEqual({ ok: true });
    expect(sae.frames.map((f) => f.seq)).toEqual([0, 1]);
  });
});

describe("local transport: playing", () => {
  it("plays a short game; every new frame reaches that viewer's subscribers, equal to the host's frame", async () => {
    const { match, mirror } = setup();
    const seen = Object.fromEntries(VIEWERS.map((v) => [v, record(match, v)])) as Record<
      Viewer,
      ReturnType<typeof record>
    >;
    let steps = 0;
    while (mirror.current.record.status.kind === "active") {
      const move = nextMove(mirror.current);
      const hosted = hostSubmit(ruleset, mirror.current.record, mirror.current.secret, move.submission, T0 + steps + 1);
      if (!hosted.ok) throw new Error(hosted.error.code);
      mirror.current = hosted.value;
      steps++;
      expect(await seen[move.s].t.submit(move.args)).toEqual({ ok: true });
      for (const v of VIEWERS) expect(seen[v].frames.at(-1)).toEqual(mirror.current.frames[v]);
    }
    expect(steps).toBe(8);
    for (const v of VIEWERS) expect(seen[v].frames.map((f) => f.seq)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("refuses a stale answer, changing nothing and delivering nothing", async () => {
    const { match, mirror } = setup();
    const lio = record(match, "lio");
    const move = nextMove(mirror.current);
    const result = await match.transportFor(move.s).submit({ ...move.args, expectedSeq: 5 });
    expect(result).toMatchObject({ ok: false, error: { code: "staleSeq" } });
    expect(lio.frames).toHaveLength(1);
    expect(await match.transportFor(move.s).submit(move.args)).toEqual({ ok: true });
  });

  it("gives one acceptance and one staleSeq refusal for a double submit", async () => {
    const { match, mirror } = setup();
    const move = nextMove(mirror.current);
    const t = match.transportFor(move.s);
    const [first, second] = await Promise.all([t.submit(move.args), t.submit(move.args)]);
    expect(first).toEqual({ ok: true });
    expect(second).toMatchObject({ ok: false, error: { code: "staleSeq" } });
  });

  it("ends the game on a resignation and tells every viewer", async () => {
    const { match } = setup();
    const seen = VIEWERS.map((v) => record(match, v));
    expect(await match.transportFor("lio").resign()).toEqual({ ok: true });
    for (const r of seen) {
      expect(r.frames).toHaveLength(2);
      expect(r.frames[1]!.view.public.status.kind).not.toBe("active");
    }
    expect(await match.transportFor("sae").resign()).toMatchObject({ ok: false });
  });
});

describe("local transport: the spectator and refusals", () => {
  it("refuses the spectator's submit and resign with notPlayer, delivering nothing", async () => {
    const { match, mirror } = setup();
    const lio = record(match, "lio");
    const move = nextMove(mirror.current);
    const t = match.transportFor("spectator");
    expect(await t.submit(move.args)).toEqual({ ok: false, error: { code: "notPlayer" } });
    expect(await t.resign()).toEqual({ ok: false, error: { code: "notPlayer" } });
    expect(lio.frames).toHaveLength(1);
  });

  it("returns a refusal from hostCreate as it is", () => {
    const bad = createLocalMatch(ruleset, { ...config, matchId: "" }, SEED, clock);
    expect(bad).toMatchObject({ ok: false, error: { code: "invalidConfig" } });
  });
});
