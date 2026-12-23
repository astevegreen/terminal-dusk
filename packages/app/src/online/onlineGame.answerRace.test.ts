// A decision both players answer at once (the lead cards): the slower player's answer must not be refused as
// "moved on" when the other player's answer reached the server first, while the slower player's own decision still
// waits. Only the server's submit writes the game (hard rule 7): the client just sends the same answer again
// against the newer seq, after reading the newer frame.
import { legalAnswers, pendingFor } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
import type { FetchLike } from "../transport/remoteHttp.ts";
import { ruleset, settle } from "../transport/test/remoteGame.ts";
import { onlineRig, poll } from "./test/onlineRig.ts";

describe("createOnlineGame: answering a both-sides decision just after the other player", () => {
  it("is taken, not refused as stale, when the other player's answer reached the server first", async () => {
    const r = onlineRig("alice");
    await settle();
    const before = r.game.getSnapshot().frame!;
    const mine = before.decision!;
    // The opening decision waits for both sides at once.
    expect(before.view.public.pending.map((d) => d.side).sort()).toEqual(["lio", "sae"]);
    const state = r.fake.current().secret.state;
    const bobs = pendingFor(state, "sae")!;
    r.fake.commit({
      player: "bob",
      decisionId: bobs.id,
      expectedSeq: r.fake.current().record.seq,
      value: legalAnswers(ruleset, state, "sae")[0]!,
    });
    // Alice's screen still shows the frame from before Bob's answer.
    expect(r.game.getSnapshot().frame).toBe(before);
    const seqBefore = r.fake.current().record.seq;
    await r.game.answer(legalAnswers(ruleset, state, "lio")[0]!);
    await settle();
    expect(r.game.getSnapshot().refusal).toBeNull();
    // Alice's answer was saved on top of Bob's.
    expect(r.fake.current().record.seq).toBe(seqBefore + 1);
    expect(pendingFor(r.fake.current().secret.state, "lio")?.id).not.toBe(mine.id);
    await poll(r);
    expect(r.game.getSnapshot().frame?.seq).toBe(seqBefore + 1);
    expect(r.game.getSnapshot().answering).toBe(false);
  });

  it("is still refused as stale when the decision it answered is gone", async () => {
    const r = onlineRig("alice");
    await settle();
    const state = r.fake.current().secret.state;
    const value = legalAnswers(ruleset, state, "lio")[0]!;
    // The same answer from Alice's other tab: her decision is answered, so this one has nothing left to answer.
    r.fake.commit({
      player: "alice",
      decisionId: pendingFor(state, "lio")!.id,
      expectedSeq: r.fake.current().record.seq,
      value,
    });
    const seq = r.fake.current().record.seq;
    await r.game.answer(value);
    expect(r.game.getSnapshot().refusal?.code).toBe("staleSeq");
    expect(r.fake.current().record.seq).toBe(seq);
    expect(r.game.getSnapshot().answering).toBe(false);
  });

  it("keeps the controls locked through a frame that arrives while the answer is being sent and sent again", async () => {
    const r = onlineRig("alice");
    await settle();
    const state = r.fake.current().secret.state;
    r.fake.commit({
      player: "bob",
      decisionId: pendingFor(state, "sae")!.id,
      expectedSeq: r.fake.current().record.seq,
      value: legalAnswers(ruleset, state, "sae")[0]!,
    });
    // Alice's first send waits on the way, so the poll showing Bob's answer arrives before it is refused.
    const real = r.fake.fetch;
    const held: (() => void)[] = [];
    let holding = true;
    const holdingFetch: FetchLike = async (url, init) => {
      if (holding && new URL(url).pathname === "/functions/v1/submit") {
        holding = false;
        await new Promise<void>((resolve) => held.push(resolve));
      }
      return real(url, init);
    };
    r.fake.fetch = holdingFetch;
    /** The seq of the frame shown each time the controls were unlocked. */
    const unlockedAt: (number | undefined)[] = [];
    r.game.subscribe(() => {
      const { answering, frame } = r.game.getSnapshot();
      if (!answering) unlockedAt.push(frame?.seq);
    });
    const sent = r.game.answer(legalAnswers(ruleset, state, "lio")[0]!);
    await settle();
    expect(held).toHaveLength(1);
    await poll(r);
    // The newer frame still asks Alice the same question, and her answer is still on its way.
    expect(r.game.getSnapshot().frame?.decision?.id).toBe(pendingFor(state, "lio")!.id);
    expect(r.game.getSnapshot().answering).toBe(true);
    held[0]!();
    await sent;
    await settle();
    expect(r.game.getSnapshot().refusal).toBeNull();
    // Only the frame with Alice's answer, read as soon as it is accepted, unlocks them.
    expect(r.game.getSnapshot().answering).toBe(false);
    expect(unlockedAt.length).toBeGreaterThan(0);
    expect(new Set(unlockedAt)).toEqual(new Set([r.fake.current().record.seq]));
  });
});
