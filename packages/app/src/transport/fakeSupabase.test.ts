import { describe, expect, it } from "vitest";
import { ANON_KEY, URL_BASE } from "./test/fakeSupabase.ts";
import { nextMove, rig, TOKENS } from "./test/remoteGame.ts";

describe("the fake server's submit", () => {
  it("answers a caller outside the match as the real function does: the unknown match's 404", async () => {
    const r = rig();
    const move = nextMove(r.fake.current());
    const carol = Object.keys(TOKENS).find((t) => TOKENS[t] === "carol")!;
    const reply = await r.fake.fetch(`${URL_BASE}/functions/v1/submit`, {
      method: "POST",
      headers: { apikey: ANON_KEY, Authorization: `Bearer ${carol}` },
      body: JSON.stringify({ matchId: r.fake.current().record.matchId, submission: move.args }),
    });
    expect(reply.status).toBe(404);
    expect(await reply.json()).toEqual({
      ok: false,
      error: { code: "matchNotFound", message: "There is no match with that id." },
    });
  });
});
