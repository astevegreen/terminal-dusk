// The delete-account Edge Function served by the local Supabase stack, with users made up for the run: a signed-in
// player's account goes, their active match ends as their resignation (or is voided, when it can't be resigned), and
// the opponent keeps the match. A signed-out
// or unconfirmed call changes nothing. Without a running stack and the stack's served functions (`pnpm stack:start`), one test says so.
import { hostCreate, VOID_REASON } from "@terminal-dusk/host";
import { firstDeckConfig, firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { expect, it } from "vitest";
import { freshId, type StackKeys } from "./migrations/localStack.ts";
import { callFunction, whyFunctionUnavailable } from "./test/functions.ts";
import { NOW } from "./test/match.ts";
import { accessToken, freshMatchId, makeUser, onLocalStack, putIn, storedRows, writeOf } from "./test/stack.ts";
import type { TestUser } from "./test/stack.ts";
import { stackGame } from "./test/stackGame.ts";

/** A ruleset id no server has: a match on it can't be resigned, only voided. */
const RETIRED = "retired-ruleset";

await onLocalStack(
  "the delete-account Edge Function on the local Supabase stack",
  (keys: StackKeys) => {
    const game = stackGame(keys);

    /**
     * A fresh user with an open search and an active first-deck match against the second test user. With `retired`,
     * the match names a ruleset the server no longer has, so it can't be resigned.
     */
    async function leaver(retired = false): Promise<{ user: TestUser; matchId: string }> {
      const user = await makeUser(keys, game.service, "leaver");
      game.users.push(user);
      const matchId = freshMatchId();
      const players = { lio: user.id, sae: game.users[1]!.id };
      const made = hostCreate(firstDeckRuleset, { ...firstDeckConfig(), matchId, players }, `seed-${matchId}`, NOW);
      if (!made.ok) throw new Error(`hostCreate failed: ${made.error.code}`);
      game.matchIds.push(matchId);
      const write = writeOf(made.value);
      if (retired) write.record = { ...write.record, ruleset: RETIRED, ranked: true };
      await putIn(game.service, write);
      const seek = { id: freshId(), player: user.id, rating: 1500, preset: "normal", platform: "web", created_at: NOW };
      const { error } = await game.service.from("seek").insert(seek);
      if (error) throw new Error(`could not put in the seek test row: ${error.code}`);
      return { user, matchId };
    }
    const seeks = async (player: string) =>
      (await game.service.from("seek").select("id").eq("player", player)).data!.length;

    it("ends the active match as a resignation, withdraws the search and removes the user", async () => {
      const { user, matchId } = await leaver();
      const token = await accessToken(user);
      const reply = await callFunction(keys, "delete-account", { method: "POST", token, body: { confirm: true } });
      expect(reply).toEqual({ status: 200, json: { ok: true } });

      const { match } = await storedRows(game.service, matchId);
      expect(match).toEqual([
        expect.objectContaining({
          lio_player: null,
          sae_player: game.users[1]!.id,
          status: expect.objectContaining({ kind: "over", winner: "sae" }),
        }),
      ]);
      expect(await seeks(user.id)).toBe(0);
      expect((await game.service.auth.admin.getUserById(user.id)).data.user).toBeNull();

      const again = await callFunction(keys, "delete-account", { method: "POST", token, body: { confirm: true } });
      expect(again.status, "the old token no longer signs in").toBe(401);
    }, 60_000);

    it("a match on a ruleset the server no longer has is voided: the user goes, nobody is rated, the seed stays hidden", async () => {
      const { user, matchId } = await leaver(true);
      const token = await accessToken(user);
      const reply = await callFunction(keys, "delete-account", { method: "POST", token, body: { confirm: true } });
      expect(reply).toEqual({ status: 200, json: { ok: true } });

      const voided = { kind: "over", winner: null, reason: VOID_REASON };
      const { match, views } = await storedRows(game.service, matchId);
      expect(match).toEqual([
        expect.objectContaining({
          lio_player: null,
          sae_player: game.users[1]!.id,
          status: voided,
          seed: null,
          seq: 1,
        }),
      ]);
      const opponent = views.find((view) => view.viewer === "sae")!;
      expect(opponent.frame.view.public.status).toEqual(voided);
      expect(opponent.frame.decision).toBeNull();
      const changes = await game.service.from("rating_change").select("player").eq("match_id", matchId);
      expect(changes.data).toEqual([]);
      expect((await game.service.auth.admin.getUserById(user.id)).data.user).toBeNull();
    }, 60_000);

    it("a signed-out or unconfirmed call changes nothing", async () => {
      const { user, matchId } = await leaver();
      const before = await storedRows(game.service, matchId);
      const call = async (token: string | null, body: unknown) =>
        (await callFunction(keys, "delete-account", { method: "POST", token, body })).status;
      expect(await call(keys.anonKey, { confirm: true })).toBe(401);
      expect(await call(null, { confirm: true })).toBe(401);
      expect(await call(await accessToken(user), {})).toBe(400);
      expect(await storedRows(game.service, matchId)).toEqual(before);
      expect(await seeks(user.id)).toBe(1);
      expect((await game.service.auth.admin.getUserById(user.id)).data.user?.id).toBe(user.id);
      await game.service.from("seek").delete().eq("player", user.id);
    }, 60_000);

    it("a player can't delete someone else: an id in the body is ignored", async () => {
      const { user } = await leaver();
      const other = game.users[1]!;
      const body = { confirm: true, player: other.id };
      const reply = await callFunction(keys, "delete-account", {
        method: "POST",
        token: await accessToken(user),
        body,
      });
      expect(reply.status).toBe(200);
      expect((await game.service.auth.admin.getUserById(other.id)).data.user?.id).toBe(other.id);
    }, 60_000);
  },
  (keys) => whyFunctionUnavailable(keys, "delete-account"),
);
