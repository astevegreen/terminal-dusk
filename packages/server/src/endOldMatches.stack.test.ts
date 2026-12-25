// The tool that ends matches on older rules, on the local Supabase stack: it counts and ends real rows, both players
// read the void, and a match on other rules is left alone. Without a running local stack, one test says so.
import { RULES_CHANGED_REASON } from "@terminal-dusk/host";
import { expect, it } from "vitest";
import { runEndOldMatches } from "./endOldMatches.ts";
import { freshId } from "./migrations/localStack.ts";
import { SupabaseStore } from "./supabaseStore.ts";
import { NOW } from "./test/match.ts";
import { onLocalStack, putIn, storedRows, writeOf } from "./test/stack.ts";
import { stackGame } from "./test/stackGame.ts";

await onLocalStack("ending matches on older rules on the local Supabase stack", (keys) => {
  const game = stackGame(keys);

  it("counts without changing anything, then ends only the named ruleset's matches", async () => {
    // Ids no other test uses, so only this test's matches are counted and ended.
    const old = `rules-before-${freshId()}`;
    const other = `rules-other-${freshId()}`;
    const start = async (ruleset: string): Promise<string> => {
      const write = writeOf(game.fresh());
      await putIn(game.service, { ...write, record: { ...write.record, ruleset, ranked: true } });
      return write.record.matchId;
    };
    const ended = [await start(old), await start(old)];
    const kept = await start(other);
    const printed: string[] = [];
    const run = (...argv: string[]) =>
      runEndOldMatches(argv, {
        store: new SupabaseStore(game.service),
        current: "rules-now",
        now: () => NOW + 5,
        out: (line) => printed.push(line),
        err: (line) => printed.push(line),
      });

    const before = await storedRows(game.service, ended[0]!);
    expect(await run()).toBe(0);
    expect(printed).toContain(`  2  ${old}`);
    expect(await storedRows(game.service, ended[0]!)).toEqual(before);

    expect(await run("--end", old, "--expect", "2")).toBe(0);
    const status = { kind: "over", winner: null, reason: RULES_CHANGED_REASON };
    for (const matchId of ended) {
      const { match, views } = await storedRows(game.service, matchId);
      expect(match).toEqual([expect.objectContaining({ status, seed: null, seq: 1, next_deadline: null })]);
      expect(views.map((row) => row.frame.view.public.status)).toEqual([status, status, status]);
    }
    const { data, error } = await game.service.from("rating_change").select("match_id").in("match_id", ended);
    expect(error).toBeNull();
    expect(data).toEqual([]);
    expect((await storedRows(game.service, kept)).match).toEqual([
      expect.objectContaining({ status: { kind: "active" }, seq: 0 }),
    ]);
  }, 60_000);
});
