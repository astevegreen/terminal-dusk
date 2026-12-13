// P8: a request that never answers times out into the ordinary "could not reach the server" path.
import { describe, expect, it } from "vitest";
import { fakeTimers, nextMove, settle } from "../transport/test/remoteGame.ts";
import { REQUEST_TIMEOUT_MS } from "../transport/remoteHttp.ts";
import { refusalLine } from "../refusalText.ts";
import { postFunction, outcome } from "./lobbyHttp.ts";
import { started } from "./test/onlineGameViewKit.tsx";

describe("request time-outs", () => {
  it("a hung answer is refused as networkError, and the screen's sentence is the plain one", async () => {
    const r = await started();
    const { args } = nextMove(r.fake.current());
    r.hang(true);
    const sending = r.game.answer(args.value);
    await settle();
    expect(r.clockTimers.waiting()).toContain(REQUEST_TIMEOUT_MS);
    expect(r.game.getSnapshot().refusal).toBeNull();
    r.clockTimers.fire();
    await sending;
    const code = r.game.getSnapshot().refusal?.code;
    expect(code).toBe("networkError");
    expect(refusalLine(code!)).toBe("Could not reach the server. Check your connection and try again.");
  });

  it("a hung poll gives up, and the next poll reads again", async () => {
    const r = await started();
    r.hang(true);
    r.timers.fire();
    await settle();
    r.clockTimers.fire();
    await settle();
    r.hang(false);
    r.fake.commit(nextMove(r.fake.current()).submission);
    r.timers.fire();
    await settle();
    expect(r.game.getSnapshot().frame?.seq).toBe(1);
  });

  it("a lobby call that hangs comes back as the network refusal", async () => {
    const timers = fakeTimers();
    const endpoint = { url: "https://x.test", anonKey: "k", fetch: () => new Promise<never>(() => undefined), timers };
    const reply = postFunction(endpoint, "t", "create-invite", {});
    await settle();
    timers.fire();
    expect(outcome(await reply, () => true)).toEqual({ ok: false, error: { code: "network" } });
  });

  it("a reply that comes in time clears its timer", async () => {
    const r = await started();
    expect(r.clockTimers.waiting()).toEqual([]);
  });
});
