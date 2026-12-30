// The limit of online games on the local Supabase stack: the served invite Edge Function gives a user with no
// entitlement row one game (409 freeGameLimit after it), and more once the service role adds a row for the stated
// platform. A host whose row is gone has one game too.
// Without a running stack and the stack's served functions (`pnpm stack:start`) for the invite function, one test says so and how to
// start them.
import { expect, it } from "vitest";
import type { StackKeys } from "./migrations/localStack.ts";
import { callFunction, whyFunctionUnavailable } from "./test/functions.ts";
import { inviteStack } from "./test/inviteStack.ts";
import { accessToken, onLocalStack } from "./test/stack.ts";

await onLocalStack(
  "the invite Edge Function on the local Supabase stack: a free player has one online game at a time",
  (keys: StackKeys) => {
    const stack = inviteStack(keys);
    const call = async (token: string, body: unknown) => callFunction(keys, "invite", { method: "POST", token, body });

    const refusal = (code: string) => ({ ok: false, error: { code, message: expect.any(String) } });
    const make = async (token: string, platform = "web") => {
      const made = await call(token, { action: "create", sides: { mode: "host", hostSide: "lio" }, platform });
      if (made.status === 200) stack.codes.push((made.json as { code: string }).code);
      return made;
    };

    it("a user with no entitlement row makes one invite and the second gets 409; a row for the platform lifts the limit", async () => {
      const token = await accessToken(stack.third);
      expect((await make(token, "ios")).status).toBe(200);
      expect(await make(token, "ios")).toEqual({ status: 409, json: refusal("freeGameLimit") });

      const granted = await stack.service
        .from("entitlement")
        .insert({ player: stack.third.id, platform: "ios", source: "test", created_at: 0 });
      expect(granted.error).toBeNull();
      expect(await make(token, "web")).toEqual({ status: 409, json: refusal("freeGameLimit") });
      expect(await make(token, "ios")).toEqual({ status: 200, json: { ok: true, code: expect.any(String) } });
    }, 60_000);

    it("a user with no entitlement row joins one private game by its code (#687), and the next join gets 409", async () => {
      const owned = await stack.service.from("entitlement").select("platform").eq("player", stack.joiner.id);
      expect(owned).toMatchObject({ error: null, data: [] });
      const host = await accessToken(stack.host);
      const joiner = await accessToken(stack.joiner);
      const [first, second] = [await make(host), await make(host)].map((m) => (m.json as { code: string }).code);

      const joined = await call(joiner, { action: "join", code: first });
      expect(joined).toEqual({ status: 200, json: { ok: true, matchId: expect.any(String), side: "sae" } });
      stack.matchIds.push((joined.json as { matchId: string }).matchId);
      expect(await call(joiner, { action: "join", code: second })).toEqual({
        status: 409,
        json: refusal("freeGameLimit"),
      });
    }, 60_000);

    it("an invite whose host lost their row while in a game gets 404; once the row is back, the join works", async () => {
      // The test above left the host in one running game.
      const made = await make(await accessToken(stack.host));
      const { code } = made.json as { code: string };
      const rows = () => stack.service.from("entitlement");
      const taken = await rows().delete().eq("player", stack.host.id).select();
      expect(taken.error).toBeNull();
      expect(taken.data).not.toEqual([]);
      const third = await accessToken(stack.third);
      expect(await call(third, { action: "join", code })).toEqual({ status: 404, json: refusal("inviteNotFound") });

      expect((await rows().insert(taken.data ?? [])).error).toBeNull();
      const joined = await call(third, { action: "join", code });
      expect(joined).toEqual({ status: 200, json: { ok: true, matchId: expect.any(String), side: "sae" } });
      stack.matchIds.push((joined.json as { matchId: string }).matchId);
    }, 60_000);
  },
  async (keys) => whyFunctionUnavailable(keys, "invite"),
);
