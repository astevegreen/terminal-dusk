// Resigning an online game through the session (the owner's decision of 13 Dec 2026): the server ends the game with
// the other side the winner; the session locks its controls until the finished game arrives.
import { describe, expect, it } from "vitest";
import { settle } from "../transport/test/remoteGame.ts";
import { onlineRig, poll } from "./test/onlineRig.ts";

describe("OnlineGame.resign", () => {
  it("ends the game with the other side the winner, and the next frame shows it over", async () => {
    const r = onlineRig("alice");
    await settle();
    expect(r.game.getSnapshot().frame?.viewer).toBe("lio");
    await r.game.resign?.();
    expect(r.fake.current().record.status).toEqual({ kind: "over", winner: "sae", reason: "resigned" });
    // Locked like an answer, until the next frame arrives.
    expect(r.game.getSnapshot().answering).toBe(true);
    await poll(r);
    const s = r.game.getSnapshot();
    expect(s.turn).toBe("over");
    expect(s.answering).toBe(false);
    expect(s.frame?.view.public.status).toEqual({ kind: "over", winner: "sae", reason: "resigned" });
  });

  it("a second resign while the first is sent does nothing", async () => {
    const r = onlineRig("alice");
    await settle();
    const first = r.game.resign?.();
    await r.game.resign?.();
    await first;
    expect(r.fake.requests.filter((q) => q.path === "/functions/v1/submit")).toHaveLength(1);
  });

  it("a refusal shows in the snapshot and unlocks the controls", async () => {
    const r = onlineRig("alice");
    await settle();
    r.fake.failNext(500);
    await r.game.resign?.();
    const s = r.game.getSnapshot();
    expect(s.refusal).not.toBeNull();
    expect(s.answering).toBe(false);
    expect(r.fake.current().record.status.kind).toBe("active");
  });

  it("does nothing once the session is closed", async () => {
    const r = onlineRig("alice");
    await settle();
    r.game.close();
    await r.game.resign?.();
    expect(r.fake.current().record.status.kind).toBe("active");
  });
});
