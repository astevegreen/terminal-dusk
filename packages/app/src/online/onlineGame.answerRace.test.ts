// A decision both players answer at once (the lead cards): the slower player's answer must not be refused as
// "moved on" when the other player's answer reached the server first, while the slower player's own decision still
// waits. Only the server's submit writes the game (hard rule 7): the client just sends the same answer again
// against the newer seq, after reading the newer frame.
import { legalAnswers, pendingFor } from "@terminal-dusk/engine";
import { describe, expect, it } from "vitest";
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
});
