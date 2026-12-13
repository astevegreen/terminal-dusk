import { describe, expect, it, vi } from "vitest";
import { eraText, mapNames } from "../displayText.ts";
import { lineText, logEntry } from "../eventPresentation.ts";
import { cardName } from "../testMode/fixture.ts";
import { nextMove, POLL_MS, settle, watch } from "../transport/test/remoteGame.ts";
import type { Frame } from "@terminal-dusk/host";
import { DEFAULT_POLL_MS, turnOf } from "./onlineGame.ts";
import { isClockRead, onlineRig, play, poll } from "./test/onlineRig.ts";

describe("createOnlineGame: frames, log and turn", () => {
  it("the first frame: turn is loading before it, then the frame arrives and the listener is called", async () => {
    const r = onlineRig();
    const listener = vi.fn();
    r.game.subscribe(listener);
    expect(r.game.getSnapshot()).toEqual({
      frame: null,
      log: [],
      era: null,
      turn: "loading",
      deadline: null,
      refusal: null,
      signedOut: false,
    });
    await settle();
    const s = r.game.getSnapshot();
    expect(s.frame?.seq).toBe(0);
    expect(s.frame?.viewer).toBe("lio");
    expect(s.turn).toBe("mine");
    expect(listener).toHaveBeenCalled();
    expect(r.timers.waiting()).toEqual([POLL_MS]);
  });

  it("with pollMs left out, the next poll is set for 5000 ms, the session's default", async () => {
    const r = onlineRig("alice", { clock: null }, true);
    await settle();
    expect(DEFAULT_POLL_MS).toBe(5_000);
    expect(r.timers.waiting()).toEqual([5_000]);
  });

  it("the rival moving: a new frame arrives on the next poll and turn flips to mine", async () => {
    const r = onlineRig();
    await settle();
    await play(r); // alice's card choice, made by her own client
    expect(r.game.getSnapshot().turn).toBe("rival");
    expect(r.game.getSnapshot().frame?.seq).toBe(1);
    await play(r); // bob's
    expect(r.game.getSnapshot().turn).toBe("mine");
    expect(r.game.getSnapshot().frame?.seq).toBe(2);
  });

  it("log lines are kept once each, oldest first, and era follows the latest eraStarted", async () => {
    const r = onlineRig();
    const watched = watch(r.transportAs("alice"));
    await settle();
    expect(r.game.getSnapshot().era).toBeNull();
    for (let i = 0; i < 5; i++) {
      await play(r);
      await poll(r); // a poll with nothing new adds nothing
    }
    // Each frame's lines name its map's regions and countries (L7, #487).
    const expected = watched.frames.flatMap((f) =>
      f.events.map((e) => logEntry(e, { card: cardName, era: eraText, ...mapNames(f.view.public) })),
    );
    expect(expected.length).toBeGreaterThan(0);
    expect(r.game.getSnapshot().log).toEqual(expected);
    expect(r.game.getSnapshot().era).toBe("late");
  });

  it("a step the host played for a late side is marked under that side's name; its other lines stay plain (#605, #616)", async () => {
    const r = onlineRig();
    await settle();
    await play(r);
    const start = r.game.getSnapshot().log.length;
    expect(
      r.game
        .getSnapshot()
        .log.slice(0, start)
        .some((l) => lineText(l).startsWith("Played for")),
    ).toBe(false);
    // Cover each step's moving side. In this small test game a move shows no line of its own, so every covered
    // step reads as the default answer, and a new era's line inside a covered step stays plain.
    let plainInRun = 0;
    for (let i = 0; i < 8 && r.fake.current().record.status.kind === "active"; i++) {
      const mover = nextMove(r.fake.current()).s;
      const before = r.game.getSnapshot().log.length;
      r.fake.markNextStandIn(mover);
      await play(r);
      const added = r.game.getSnapshot().log.slice(before).map(lineText);
      const marked = added.filter((l) => l.startsWith("Played for "));
      expect(marked.length).toBeGreaterThan(0);
      for (const line of marked)
        expect(line.startsWith(`Played for ${mover.toUpperCase()} (deadline passed): `)).toBe(true);
      plainInRun += added.length - marked.length;
    }
    expect(plainInRun).toBeGreaterThan(0);
  });

  it("turn is over once the game is over", async () => {
    const r = onlineRig();
    await settle();
    r.fake.commit({ player: "bob", resign: true });
    await poll(r);
    expect(r.game.getSnapshot().frame?.view.public.status.kind).toBe("over");
    expect(r.game.getSnapshot().turn).toBe("over");
  });

  it("a spectator (signed in, not seated) looking at a pending decision sees rival, never mine", async () => {
    const r = onlineRig("carol");
    await settle();
    const s = r.game.getSnapshot();
    expect(s.frame?.viewer).toBe("spectator");
    expect(s.frame?.decision).toBeNull();
    expect(s.frame?.view.public.pending.length).toBeGreaterThan(0);
    expect(s.turn).toBe("rival");
  });

  it("turn is rival only when pending holds a decision for the other side; empty pending stays loading", async () => {
    const r = onlineRig();
    await settle();
    await play(r); // alice has answered; bob's card choice is pending
    const frame = r.game.getSnapshot().frame!;
    expect(frame.decision).toBeNull();
    expect(turnOf(frame)).toBe("rival");
    const withPending = (pending: Frame["view"]["public"]["pending"]): Frame => ({
      ...frame,
      view: { ...frame.view, public: { ...frame.view.public, pending } },
    });
    expect(turnOf(withPending([]))).toBe("loading");
    const own = frame.view.public.pending.map((d) => ({ ...d, side: "lio" as const }));
    expect(turnOf(withPending(own))).toBe("loading");
    expect(turnOf(null)).toBe("loading");
  });

  it("no snapshot holds the access token", async () => {
    const r = onlineRig();
    const seen: string[] = [];
    r.game.subscribe(() => seen.push(JSON.stringify(r.game.getSnapshot())));
    await settle();
    await play(r);
    expect(seen.length).toBeGreaterThan(0);
    for (const text of seen) expect(text).not.toContain("token-alice");
  });
});

describe("createOnlineGame: frames seen (#780)", () => {
  it("a watch session (no player id) keeps every frame it receives, oldest first", async () => {
    const r = onlineRig(null);
    expect(r.game.getSnapshot().seen).toEqual([]);
    await settle();
    r.fake.commit({ player: "bob", resign: true });
    r.timers.fire();
    await settle();
    const { seen, frame } = r.game.getSnapshot();
    expect(seen!.map((s) => s.frame.seq)).toEqual([0, frame!.seq]);
    expect(seen!.at(-1)!.frame).toBe(frame);
    expect(seen![1]!.logCount).toBeGreaterThanOrEqual(seen![0]!.logCount);
  });

  it("every session keeps its latest frames for the game screen, the frame last", async () => {
    const r = onlineRig("alice");
    expect(r.game.getSnapshot().recent).toBeUndefined();
    await settle();
    r.fake.commit({ player: "bob", resign: true });
    r.timers.fire();
    await settle();
    const { recent, frame } = r.game.getSnapshot();
    expect(recent!.map((f) => f.seq)).toEqual([0, frame!.seq]);
    expect(recent!.at(-1)).toBe(frame);
  });

  it("a player's own game keeps none", async () => {
    const r = onlineRig("alice");
    await settle();
    r.fake.commit({ player: "bob", resign: true });
    r.timers.fire();
    await settle();
    expect(r.game.getSnapshot().frame!.seq).toBeGreaterThan(0);
    expect(r.game.getSnapshot()).not.toHaveProperty("seen");
  });
});

describe("createOnlineGame: answer", () => {
  it("answer submits for the current decision with its decisionId and the frame's seq", async () => {
    const r = onlineRig();
    await settle();
    const { args } = nextMove(r.fake.current());
    await r.game.answer(args.value);
    const post = r.fake.requests.find((q) => q.path === "/functions/v1/submit");
    expect(post?.body).toEqual({ matchId: "match-1", submission: args });
    expect(r.game.getSnapshot().refusal).toBeNull();
    await poll(r);
    expect(r.game.getSnapshot().turn).toBe("rival");
  });

  it("with no current decision, answer sends nothing", async () => {
    const r = onlineRig();
    await settle();
    await play(r);
    expect(r.game.getSnapshot().turn).toBe("rival");
    const before = r.fake.requests.length;
    await r.game.answer(nextMove(r.fake.current()).args.value);
    expect(r.fake.requests.length).toBe(before);
  });

  it("a refusal is put in refusal and the frame is kept; the next new frame clears it", async () => {
    const r = onlineRig();
    await settle();
    const { args, submission } = nextMove(r.fake.current());
    r.fake.commit(submission); // the same answer from another tab: this one is now stale
    const frame = r.game.getSnapshot().frame;
    await r.game.answer(args.value);
    expect(r.game.getSnapshot().refusal?.code).toBe("staleSeq");
    expect(r.game.getSnapshot().frame).toBe(frame);
    await poll(r);
    expect(r.game.getSnapshot().frame?.seq).toBe(1);
    expect(r.game.getSnapshot().refusal).toBeNull();
  });

  it("a network failure is a refusal too, and answering again clears it when called", async () => {
    const r = onlineRig();
    await settle();
    const { args } = nextMove(r.fake.current());
    r.fake.failNext("throw");
    await r.game.answer(args.value);
    expect(r.game.getSnapshot().refusal?.code).toBe("networkError");
    const refusals: unknown[] = [];
    r.game.subscribe(() => refusals.push(r.game.getSnapshot().refusal));
    const pending = r.game.answer(args.value);
    expect(r.game.getSnapshot().refusal).toBeNull();
    await pending;
    expect(refusals).toEqual([null]);
    expect(r.game.getSnapshot().refusal).toBeNull();
  });
});

describe("createOnlineGame: close", () => {
  it("close leaves no timer pending, sends no request and calls no listener", async () => {
    const r = onlineRig();
    const listener = vi.fn();
    r.game.subscribe(listener);
    await settle();
    r.game.close();
    expect(r.timers.waiting()).toEqual([]);
    const sent = r.sent.length;
    const calls = listener.mock.calls.length;
    r.fake.commit(nextMove(r.fake.current()).submission);
    r.timers.fire();
    await r.game.answer(nextMove(r.fake.current()).args.value);
    await settle();
    expect(r.sent.length).toBe(sent);
    expect(listener.mock.calls.length).toBe(calls);
  });

  it("an answer still in flight at close changes nothing and calls no listener", async () => {
    const r = onlineRig();
    await settle();
    const { args, submission } = nextMove(r.fake.current());
    r.fake.commit(submission); // so the answer will be refused
    const listener = vi.fn();
    const release = r.fake.hold();
    const pending = r.game.answer(args.value);
    // Sending locks the answer controls and tells listeners; the test listens from after that.
    r.game.subscribe(listener);
    await settle();
    r.game.close();
    release();
    await pending;
    await settle();
    expect(r.game.getSnapshot().refusal).toBeNull();
    expect(listener).not.toHaveBeenCalled();
  });
});

describe("createOnlineGame: one transport", () => {
  it("polls through one transport however many frames arrive: one timer, and the same requests on every quiet poll", async () => {
    const r = onlineRig();
    await settle();
    await play(r);
    await play(r);
    expect(r.game.getSnapshot().frame?.seq).toBe(2);
    // A second transport or subscription would keep its own poll timer and send its own reads.
    expect(r.timers.waiting()).toEqual([POLL_MS]);
    const perPoll: string[][] = [];
    for (let i = 0; i < 3; i++) {
      const before = r.sent.length;
      await poll(r);
      perPoll.push(r.sent.slice(before).filter((url) => !isClockRead(url)));
    }
    expect(perPoll[0]).toHaveLength(1);
    expect(perPoll[1]).toEqual(perPoll[0]);
    expect(perPoll[2]).toEqual(perPoll[0]);
    expect(r.timers.waiting()).toEqual([POLL_MS]);
  });
});
