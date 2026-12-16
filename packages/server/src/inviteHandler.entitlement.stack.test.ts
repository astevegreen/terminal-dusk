// O9c on the local Supabase stack: the served invite Edge Function refuses a create from a user with no
// entitlement row (403 notEntitled), and accepts it once the service role adds a row for the stated platform.
// An invite can be joined only while its host has a row.
// Without a running stack and the stack's served functions (`pnpm stack:start`) for the invite function, one test says so and how to
// start them.
import { expect, it } from "vitest";
import type { StackKeys } from "./migrations/localStack.ts";
import { callFunction, whyFunctionUnavailable } from "./test/functions.ts";
import { inviteStack } from "./test/inviteStack.ts";
import { accessToken, onLocalStack } from "./test/stack.ts";

await onLocalStack(
  "the invite Edge Function on the local Supabase stack: a free player cannot create a private game",
  (keys: StackKeys) => {
    const stack = inviteStack(keys);
    const call = async (token: string, body: unknown) => callFunction(keys, "invite", { method: "POST", token, body });

    it("a user with no entitlement row gets 403 notEntitled; once the service role adds one for the platform, create works", async () => {
      const token = await accessToken(stack.third);
      const create = { action: "create", sides: { mode: "random" }, platform: "ios" };

      const refused = await call(token, create);
      expect(refused).toEqual({
        status: 403,
        json: { ok: false, error: { code: "notEntitled", message: expect.any(String) } },
      });

      const granted = await stack.service
        .from("entitlement")
        .insert({ player: stack.third.id, platform: "ios", source: "test", created_at: 0 });
      expect(granted.error).toBeNull();

      const allowed = await call(token, create);
      expect(allowed).toEqual({ status: 200, json: { ok: true, code: expect.any(String) } });
      stack.codes.push((allowed.json as { code: string }).code);
    }, 60_000);

    it("a user with no entitlement row still joins a private game by its invite code (#687)", async () => {
      const owned = await stack.service.from("entitlement").select("platform").eq("player", stack.joiner.id);
      expect(owned).toMatchObject({ error: null, data: [] });

      const made = await call(await accessToken(stack.host), {
        action: "create",
        sides: { mode: "host", hostSide: "lio" },
        platform: "web",
      });
      expect(made.status).toBe(200);
      const { code } = made.json as { code: string };
      stack.codes.push(code);

      const joined = await call(await accessToken(stack.joiner), { action: "join", code });
      expect(joined).toEqual({ status: 200, json: { ok: true, matchId: expect.any(String), side: "sae" } });
      stack.matchIds.push((joined.json as { matchId: string }).matchId);
    }, 60_000);

    it("an invite whose host has no entitlement row gets 404; once the row is back, the join works", async () => {
      const made = await call(await accessToken(stack.host), {
        action: "create",
        sides: { mode: "host", hostSide: "lio" },
        platform: "web",
      });
      expect(made.status).toBe(200);
      const { code } = made.json as { code: string };
      stack.codes.push(code);

      const rows = () => stack.service.from("entitlement");
      const taken = await rows().delete().eq("player", stack.host.id).select();
      expect(taken.error).toBeNull();
      expect(taken.data).not.toEqual([]);
      const joiner = await accessToken(stack.joiner);
      const refused = { ok: false, error: { code: "inviteNotFound", message: expect.any(String) } };
      expect(await call(joiner, { action: "preview", code })).toEqual({ status: 404, json: refused });
      expect(await call(joiner, { action: "join", code })).toEqual({ status: 404, json: refused });

      expect((await rows().insert(taken.data ?? [])).error).toBeNull();
      const joined = await call(joiner, { action: "join", code });
      expect(joined).toEqual({ status: 200, json: { ok: true, matchId: expect.any(String), side: "sae" } });
      stack.matchIds.push((joined.json as { matchId: string }).matchId);
    }, 60_000);
  },
  async (keys) => whyFunctionUnavailable(keys, "invite"),
);
