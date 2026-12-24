// The ActiveMatchStore contract (#1106): what both MemoryStore and SupabaseStore must do for the tool that ends matches
// on older rules, checked only through the port, against the fake (stores.contract.test.ts) and the real `match` table
// (stores.contract.stack.test.ts), which may hold other tests' matches: each check keeps only its own.
import { expect, it } from "vitest";
import type { ActiveMatch } from "../../activeMatchStore.ts";
import { writeOf } from "../stack.ts";
import { overAt } from "./replayEndStore.ts";
import type { ReplayEndStoreHarness } from "./replayEndStore.ts";
import type { ActiveMatchStore } from "../../activeMatchStore.ts";

export type ActiveMatchStoreHarness = Omit<ReplayEndStoreHarness, "store" | "unknownId"> & { store: ActiveMatchStore };

export function activeMatchStoreContract(setup: () => ActiveMatchStoreHarness, timeout?: number): void {
  it(
    "active pages through every match still being played once, with its ruleset, and leaves out one that is over",
    async () => {
      const { store, fresh, putIn } = setup();
      const games = [fresh(), fresh(), fresh()];
      for (const [n, game] of games.entries()) {
        const write = writeOf(game);
        await putIn({ ...write, record: { ...write.record, ruleset: `rules-${n}` } });
      }
      const over = overAt(fresh(), 1_700_000_123_456);
      await putIn(over);

      const seen: ActiveMatch[] = [];
      for (;;) {
        const page = await store.active(seen.at(-1)?.matchId ?? null, 2);
        expect(page.length).toBeLessThanOrEqual(2);
        if (page.length === 0) break;
        seen.push(...page);
      }
      expect(new Set(seen.map((match) => match.matchId)).size).toBe(seen.length);
      const ours = new Set([...games.map((game) => game.record.matchId), over.record.matchId]);
      const found = Object.fromEntries(seen.filter((m) => ours.has(m.matchId)).map((m) => [m.matchId, m.ruleset]));
      expect(found).toEqual(Object.fromEntries(games.map((game, n) => [game.record.matchId, `rules-${n}`])));
    },
    timeout,
  );
}
