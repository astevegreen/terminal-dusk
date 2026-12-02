// Row-level security across the whole table catalogue, the writing half (the reading half is rlsCatalogue.test.ts;
// the CATALOGUE and the seeding are in test/rlsCatalogue.ts). For every table, a player of the test match, a
// signed-in stranger and a signed-out client are refused any insert, update or delete outright (only the server
// writes, with the service role). A failing check prints row positions, never rows.
// Without a running local stack, one test says so and how to start it.
import { expect, it } from "vitest";
import { onLocalStack } from "../test/stack.ts";
import { CATALOGUE, PERMISSION_DENIED, TABLES, WHO, setUpCatalogue } from "../test/rlsCatalogue.ts";

await onLocalStack("row-level security across every table on the local Supabase stack", (keys) => {
  const { state, ready, positions, rowsOf, clients } = setUpCatalogue(keys);

  it.each(TABLES)(
    "%s: a player, a stranger and a signed-out client are refused any insert, update or delete",
    async (table) => {
      const entry = CATALOGUE[table]!;
      const s = ready(state.seeded);
      const [column, value] = entry.scope(s);
      const before = await rowsOf(ready(state.service), table);
      const sample = before[0]!;
      for (const who of WHO) {
        const db = clients[who];
        const row = entry.fresh(sample, s);
        const inserted = await db.from(table).insert(row as never);
        // A wrongly accepted insert is removed before the check fails, with every row sharing its scope value (for
        // entitlement, the seeded one too, which afterAll would remove anyway), so a failing run leaves no stray row.
        if (!inserted.error)
          await ready(state.service)
            .from(table)
            .delete()
            .eq(column, row[column] as string);
        expect(inserted.error?.code, `${who} inserting into ${table}`).toBe(PERMISSION_DENIED);
        // Refused outright, not just hidden by row-level security: every table revokes insert, update and delete
        // from clients, so an update or delete that merely changes zero rows means the grant was left in place.
        // On a table clients may read, a write grant left in place shows here as no error; on one they may not,
        // Postgres refuses the filter anyway, and the read checks in rlsCatalogue.test.ts cover it.
        const updated = await db
          .from(table)
          .update(entry.touch(sample) as never)
          .eq(column, value);
        expect(updated.error?.code, `${who} updating ${table}`).toBe(PERMISSION_DENIED);
        const deleted = await db.from(table).delete().eq(column, value);
        expect(deleted.error?.code, `${who} deleting from ${table}`).toBe(PERMISSION_DENIED);
      }
      expect(positions(before, await rowsOf(ready(state.service), table)), `${table} rows unchanged`).toEqual(
        before.map((_, i) => i),
      );
    },
  );
});
