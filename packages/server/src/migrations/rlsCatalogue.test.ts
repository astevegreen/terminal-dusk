// Row-level security across the whole table catalogue, on the local Supabase stack. Each table's own migration
// test checks its policies in detail; this one makes sure no table is left out. It lists every table the database
// exposes and fails when one is missing from CATALOGUE (test/rlsCatalogue.ts), so a new table must say there who may
// read its rows. Then, for every table, a player of the test match, a signed-in stranger and a signed-out client:
// - read only the rows CATALOGUE says they may read: the player their own side's rows and their own entitlement,
//   the stranger and the signed-out client only the rows anyone may read;
// - are refused any insert, update or delete outright (only the server writes, with the service role): that half is
//   in rlsCatalogueWrites.test.ts;
// - read the active match's seed as null, since every match row is public.
// A failing check prints row positions, never rows, so no secret state or seed reaches a CI log.
// Without a running local stack, one test says so and how to start it.
import { expect, it } from "vitest";
import { onLocalStack } from "../test/stack.ts";
import { CATALOGUE, TABLES, WHO, exposedTables, setUpCatalogue } from "../test/rlsCatalogue.ts";

await onLocalStack("row-level security across every table on the local Supabase stack", (keys) => {
  const { state, ready, positions, positionsWhere, rowsOf, clients } = setUpCatalogue(keys);

  it("the database exposes exactly the tables in the catalogue, so a new table must say who may read it", async () => {
    expect(await exposedTables(keys)).toEqual(TABLES);
  });

  it("the setup put in at least one row in every table, so each check below has something to find", async () => {
    for (const table of TABLES) expect(await rowsOf(ready(state.service), table), table).not.toEqual([]);
  });

  it.each(TABLES)("%s: a stranger and a signed-out client read only the rows anyone may read", async (table) => {
    const all = await rowsOf(ready(state.service), table);
    const expected = positionsWhere(all, CATALOGUE[table]!.public);
    expect(positions(all, await rowsOf(clients.stranger, table)), "stranger").toEqual(expected);
    expect(positions(all, await rowsOf(clients.signedOut, table)), "signed out").toEqual(expected);
  });

  it.each(TABLES)("%s: the LIO player reads only the rows CATALOGUE says they may read", async (table) => {
    const all = await rowsOf(ready(state.service), table);
    expect(positions(all, await rowsOf(clients.player, table))).toEqual(positionsWhere(all, CATALOGUE[table]!.player));
  });

  it("the active test match's seed reads as null for everyone, the server included, until the game is over", async () => {
    // Every match row is public, so the seed column must hold nothing while the game is active.
    for (const [who, db] of [["service", ready(state.service)], ...WHO.map((w) => [w, clients[w]] as const)] as const) {
      const { data, error } = await db.from("match").select("seed").eq("match_id", ready(state.seeded).matchId);
      expect(error?.code, `${who} reading the match`).toBeUndefined();
      const seeds = (data as { seed: unknown }[]).map((row) => (row.seed === null ? "null" : "a seed"));
      expect(seeds, `${who} reading the seed`).toEqual(["null"]);
    }
  });
});
