// The replay archive on the local Supabase stack (#811, criteria 1, 5, 6, 7 and 16): a first-deck game ended through
// `submit` with the Supabase stores leaves its file in the bucket; the served replay function gives it to each
// player, a stranger and a signed-out caller, and refuses an active match; on a test clock the handler serves it
// 5 days less a minute after the end and refuses it 5 days plus a minute after. Without a running stack (and
// the stack's served functions (`pnpm stack:start`) for the served checks), one test per block says so and how to start them.
import { hostCreate } from "@terminal-dusk/host";
import type { HostResult } from "@terminal-dusk/host";
import { firstDeckConfig, firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import { afterAll, expect, it } from "vitest";
import { mayReadReplay, REPLAY_KEEP_MS } from "./archive.ts";
import { createReplayRebuilds } from "./replayRebuilds.ts";
import { archiveFileName } from "./archiveStore.ts";
import type { StackKeys } from "./migrations/localStack.ts";
import { handleReplay } from "./replayHandler.ts";
import { submit } from "./submit.ts";
import { REPLAY_BUCKET, SupabaseArchiveStore } from "./supabaseArchiveStore.ts";
import { supabaseAuthenticate } from "./edge.ts";
import { SupabaseStore } from "./supabaseStore.ts";
import { callFunction, whyFunctionUnavailable } from "./test/functions.ts";
import { post } from "./test/handler.ts";
import { NOW } from "./test/match.ts";
import { accessToken, freshMatchId, makeUser, onLocalStack, putIn, writeOf } from "./test/stack.ts";
import type { TestUser } from "./test/stack.ts";
import { stackGame } from "./test/stackGame.ts";
import type { StackGame } from "./test/stackGame.ts";

const MINUTE = 60_000;

/** Registers a stranger and the bucket clean-up, and gives a way to make first-deck matches between the two users. */
function replayStack(keys: StackKeys): { game: StackGame; stranger: () => TestUser; match: () => Promise<HostResult> } {
  const game = stackGame(keys);
  let stranger: TestUser | undefined;
  afterAll(async () => {
    if (game.matchIds.length > 0)
      await game.service.storage.from(REPLAY_BUCKET).remove(game.matchIds.map(archiveFileName));
  }, 60_000);
  return {
    game,
    stranger: () => stranger!,
    match: async () => {
      if (!stranger) {
        stranger = await makeUser(keys, game.service, "replay-stranger");
        game.users.push(stranger);
      }
      const matchId = freshMatchId();
      const players = { lio: game.users[0]!.id, sae: game.users[1]!.id };
      const made = hostCreate(firstDeckRuleset, { ...firstDeckConfig(), matchId, players }, `seed-${matchId}`, NOW);
      if (!made.ok) throw new Error(`hostCreate failed: ${made.error.code}`);
      game.matchIds.push(matchId);
      await putIn(game.service, writeOf(made.value));
      return made.value;
    },
  };
}

/** Ends the match through `submit` with the Supabase stores: LIO resigns at `at`. */
async function resignThroughSubmit(game: StackGame, start: HostResult, at: number): Promise<void> {
  const deps = {
    store: new SupabaseStore(game.service),
    archives: new SupabaseArchiveStore(game.service),
    ruleset: (id: string) => (id === firstDeckRuleset.id ? firstDeckRuleset : undefined),
    notify: undefined,
  };
  const ended = await submit(deps, {
    matchId: start.record.matchId,
    player: start.record.players.lio,
    body: { resign: true },
    now: at,
  });
  expect(ended).toEqual({ ok: true, value: { seq: 1, effects: expect.any(Array) } });
}

await onLocalStack(
  "the replay Edge Function on the local Supabase stack",
  (keys) => {
    const { game, stranger, match } = replayStack(keys);

    it("a game ended through submit leaves its file; players, a stranger and a signed-out caller all get it", async () => {
      const start = await match();
      const matchId = start.record.matchId;
      await resignThroughSubmit(game, start, Date.now());
      const stored = await new SupabaseArchiveStore(game.service).get(matchId);
      expect(stored?.frames).toHaveLength(stored!.log.length + 1);

      const tokens = [
        await accessToken(game.users[0]!),
        await accessToken(game.users[1]!),
        await accessToken(stranger()),
        keys.anonKey,
        null,
      ];
      for (const token of tokens) {
        const reply = await callFunction(keys, "replay", { method: "POST", token, body: { matchId } });
        expect(reply.status).toBe(200);
        const recording = (
          reply.json as { recording: { frames: { view: { public: { status: { kind: string } } } }[] } }
        ).recording;
        expect(Object.keys(recording).sort()).toEqual(["frames", "matchId", "seedHash", "status"]);
        expect(recording.frames).toHaveLength(stored!.log.length + 1);
        expect(recording.frames.at(-1)!.view.public.status.kind).toBe("over");
        expect(JSON.stringify(reply.json)).not.toContain(JSON.stringify(stored!.seed));
      }
    }, 120_000);

    it("an active match gives 409 gameNotOver", async () => {
      const start = await match();
      const reply = await callFunction(keys, "replay", {
        method: "POST",
        token: await accessToken(game.users[0]!),
        body: { matchId: start.record.matchId },
      });
      expect(reply).toEqual({
        status: 409,
        json: { ok: false, error: { code: "gameNotOver", message: expect.any(String) } },
      });
      expect(JSON.stringify(reply.json)).not.toContain(JSON.stringify(start.secret.seed));
    }, 60_000);
  },
  (keys) => whyFunctionUnavailable(keys, "replay"),
);

await onLocalStack("the replay handler's 5-day limit on the local Supabase stack, with a test clock", (keys) => {
  const { game, match } = replayStack(keys);

  for (const [label, offset, status] of [
    ["5 days less a minute after the end is served", REPLAY_KEEP_MS - MINUTE, 200],
    ["5 days plus a minute after the end gives 410 replayExpired", REPLAY_KEEP_MS + MINUTE, 410],
  ] as const) {
    it(
      label,
      async () => {
        const start = await match();
        const endedAt = NOW + 1;
        await resignThroughSubmit(game, start, endedAt);
        const deps = {
          authenticate: supabaseAuthenticate(game.service),
          store: new SupabaseStore(game.service),
          archives: new SupabaseArchiveStore(game.service),
          ends: new SupabaseStore(game.service),
          ruleset: (id: string) => (id === firstDeckRuleset.id ? firstDeckRuleset : undefined),
          mayRead: mayReadReplay,
          rebuilds: createReplayRebuilds({ now: () => endedAt + offset }),
          now: () => endedAt + offset,
        };
        const reply = await handleReplay(deps, post(null, { matchId: start.record.matchId }));
        expect(reply.status).toBe(status);
      },
      60_000,
    );
  }
});
