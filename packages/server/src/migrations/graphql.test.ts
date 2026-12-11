// GraphQL follows the same grants and row-level security as the REST API, on the local Supabase stack. Supabase
// serves every table and view a role can see at /graphql/v1 as well as /rest/v1, so this is the same door by another
// route: a signed-out client sends one query and one mutation (hard rule 7: only the server `submit` function writes
// game state) and may read only what rlsCatalogue.test.ts says anyone may read, and write nothing.
// - the query asks for a public table (match: it must answer once GraphQL is enabled, and returns no data while the
//   pg_graphql extension is off, as today), then for tables clients may not read
//   (entitlement, gift_code, match_secret): each reads as no rows, or is refused as unknown or not permitted;
// - the mutation tries an insert, an update and a delete on match and an insert into entitlement; none may succeed,
//   and the service role then finds the test match and the player's entitlement exactly as seeded.
// A failing check prints row counts and positions, never rows. Without a running local stack, one test says so.
import { expect, it } from "vitest";
import { onLocalStack } from "../test/stack.ts";
import { setUpCatalogue } from "../test/rlsCatalogue.ts";

// The server package has no DOM types, so the runtime's fetch is typed here for the one call below.
type Reply = { status: number; json(): Promise<unknown> };
const fetchFn = (
  globalThis as unknown as {
    fetch: (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<Reply>;
  }
).fetch;

type Answer = { status: number; data: Record<string, unknown> | null; errors: string[] };

await onLocalStack("GraphQL follows the REST grants and row-level security on the local Supabase stack", (keys) => {
  const { state, ready } = setUpCatalogue(keys);

  /** One signed-out GraphQL request: the anon key is the only credential. */
  async function signedOut(query: string): Promise<Answer> {
    const response = await fetchFn(`${keys.url}/graphql/v1`, {
      method: "POST",
      headers: { apikey: keys.anonKey, "Content-Type": "application/json" },
      body: JSON.stringify({ query }),
    });
    const body = (await response.json()) as { data?: Record<string, unknown> | null; errors?: { message: string }[] };
    return { status: response.status, data: body.data ?? null, errors: (body.errors ?? []).map((e) => e.message) };
  }

  const edges = (data: Record<string, unknown> | null, field: string): number => {
    const collection = data?.[field] as { edges?: unknown[] } | null | undefined;
    return collection?.edges?.length ?? 0;
  };

  it("a signed-out query reads the public match row, and no row of a table clients may not read", async () => {
    const matchId = ready(state.seeded).matchId;
    const pub = await signedOut(
      `{ matchCollection(filter: {match_id: {eq: "${matchId}"}}) { edges { node { match_id seed } } } }`,
    );
    // The stack may serve no GraphQL at all (the pg_graphql extension is not enabled): the endpoint then says so and
    // returns no data, the safest answer. Once enabled, the public row must read, so the refusals below are not just
    // a dead endpoint, and the seed must still read as null.
    const enabled = !pub.errors.some((message) => message.includes("not enabled"));
    if (enabled) {
      expect(pub.errors, "public query errors").toEqual([]);
      expect(edges(pub.data, "matchCollection"), "public match rows").toBe(1);
      const rows = (pub.data as { matchCollection: { edges: { node: { seed: unknown } }[] } }).matchCollection.edges;
      expect(rows[0]!.node.seed === null, "the active match's seed reads as null").toBe(true);
    } else {
      expect(pub.data, "a disabled GraphQL returns no data").toBeNull();
    }

    for (const field of ["entitlementCollection", "gift_codeCollection", "match_secretCollection"]) {
      const answer = await signedOut(`{ ${field}(first: 5) { edges { node { __typename } } } }`);
      // Either the collection is not in the schema for this role (an error, no data) or it holds no visible row.
      expect(edges(answer.data, field), `${field} rows read signed out`).toBe(0);
    }
  });

  it("a signed-out mutation writes nothing: every insert, update and delete is refused or changes no row", async () => {
    const s = ready(state.seeded);
    const service = ready(state.service);
    const count = async (table: string, column: string, value: string) => {
      const { count: n, error } = await service
        .from(table)
        .select("*", { count: "exact", head: true })
        .eq(column, value);
      expect(error, `counting ${table}`).toBeNull();
      return n;
    };
    const before = {
      match: await count("match", "match_id", s.matchId),
      entitlement: await count("entitlement", "player", s.player),
    };
    const { data: matchBefore } = await service.from("match").select("*").eq("match_id", s.matchId);

    const mutations = [
      `mutation { updatematchCollection(set: {updated_at: 1}, filter: {match_id: {eq: "${s.matchId}"}}) { affectedCount } }`,
      `mutation { deleteFrommatchCollection(filter: {match_id: {eq: "${s.matchId}"}}) { affectedCount } }`,
      `mutation { insertIntomatchCollection(objects: [{match_id: "test-graphql-${s.receipt}"}]) { affectedCount } }`,
      `mutation { insertIntoentitlementCollection(objects: [{player: "${s.player}", platform: "web", source: "graphql", created_at: 1}]) { affectedCount } }`,
      `mutation { updateentitlementCollection(set: {source: "graphql"}, filter: {player: {eq: "${s.player}"}}) { affectedCount } }`,
      `mutation { deleteFromentitlementCollection(filter: {player: {eq: "${s.player}"}}) { affectedCount } }`,
    ];
    for (const [i, mutation] of mutations.entries()) {
      const answer = await signedOut(mutation);
      // Refused (errors, no data) or accepted with nothing changed (affectedCount 0): never a change.
      const counts = Object.values(answer.data ?? {}).map(
        (v) => (v as { affectedCount?: number } | null)?.affectedCount ?? 0,
      );
      expect(counts, `mutation ${i + 1} affected rows`).toEqual(counts.map(() => 0));
      if (answer.data === null) expect(answer.errors.length, `mutation ${i + 1} refused`).toBeGreaterThan(0);
    }

    const { data: matchAfter } = await service.from("match").select("*").eq("match_id", s.matchId);
    expect(JSON.stringify(matchAfter) === JSON.stringify(matchBefore), "the match row is unchanged").toBe(true);
    expect(await count("match", "match_id", `test-graphql-${s.receipt}`), "no match row was added").toBe(0);
    expect(await count("entitlement", "player", s.player), "entitlement rows").toBe(before.entitlement);
    expect(await count("match", "match_id", s.matchId), "match rows").toBe(before.match);
  });
});
