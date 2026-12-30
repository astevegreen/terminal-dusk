// The finder behind the online-doors audit (onlineDoors.audit.test.ts): it reports every new path that makes, opens or
// joins an online match, so a path that no door covers fails the audit.
import { describe, expect, it } from "vitest";
import { findMatchMakers } from "./test/matchMakers.ts";

describe("audit: the finder reports a new path that nothing covers", () => {
  const insert = (table: string) => `insert into public.${table} (match_id) values ('m');`;
  const sqlFunction = (name: string, text: string) =>
    `create or replace function public.${name}() returns void language plpgsql as $$ begin ${text} end; $$;`;

  it("a new SQL function that writes a match, and the code that calls it", () => {
    const sources = {
      "supabase/migrations/new.sql": sqlFunction("pair_players", insert("match")),
      "src/pair.ts": 'await db.rpc("pair_players", {});',
    };
    expect(findMatchMakers(sources)).toEqual([
      "sql: function pair_players writes new match rows",
      "src/pair.ts: calls pair_players",
    ]);
  });

  it("a direct write, a new hostCreate caller, and an invite saved from somewhere else", () => {
    const sources = {
      "src/quick.ts": [
        'import { hostCreate } from "@terminal-dusk/host";',
        'await db\n  .from("match")\n  .upsert(row);',
        "await deps.invites.save(invite);",
      ].join("\n"),
      "supabase/seed.sql": insert("match_invite"),
    };
    expect(findMatchMakers(sources)).toEqual([
      "src/quick.ts: calls invites.save",
      "src/quick.ts: names hostCreate",
      "src/quick.ts: writes new match rows",
      "supabase/seed.sql: writes new match_invite rows outside a function",
    ]);
  });

  it("a second call in a file that a door already covers, once for each call", () => {
    const sources = {
      "src/invite.ts": [
        'import { hostCreate } from "@terminal-dusk/host";',
        "hostCreate(rules, first);",
        "await deps.invites.save(first);",
        "hostCreate(rules, second);",
        "await deps.invites.save(second);",
      ].join("\n"),
    };
    expect(findMatchMakers(sources)).toEqual([
      "src/invite.ts: calls hostCreate",
      "src/invite.ts: calls hostCreate",
      "src/invite.ts: calls invites.save",
      "src/invite.ts: calls invites.save",
      "src/invite.ts: names hostCreate",
    ]);
  });

  it("hostCreate reached without a named import", () => {
    const sources = {
      "src/space.ts": 'import * as host from "@terminal-dusk/host";\nhost.hostCreate(rules, config);',
      "src/late.ts": 'const { hostCreate: make } = await import("@terminal-dusk/host");\nmake(rules, config);',
    };
    expect(findMatchMakers(sources)).toEqual([
      "src/late.ts: names hostCreate",
      "src/space.ts: calls hostCreate",
      "src/space.ts: names hostCreate",
    ]);
  });

  it("names every ranked word in a file, so a new one changes the marker", () => {
    const rating = "export const rated = (after) => after.ranked === true;";
    expect(findMatchMakers({ "src/rate.ts": rating })).toEqual(["src/rate.ts: ranked or matchmaking code (ranked)"]);
    const joining = `${rating}
export const join = () => joinRankedQueue();`;
    expect(findMatchMakers({ "src/rate.ts": joining })).toEqual([
      "src/rate.ts: ranked or matchmaking code (joinRankedQueue, ranked)",
    ]);
  });

  it("ranked or matchmaking code, in TypeScript or SQL", () => {
    const sources = {
      "src/seek.ts": "export const seek = () => 1;",
      "supabase/migrations/queue.sql": "create table public.ranked_queue (player uuid);",
    };
    expect(findMatchMakers(sources)).toEqual([
      "src/seek.ts: ranked or matchmaking code (seek)",
      "supabase/migrations/queue.sql: ranked or matchmaking code (ranked_queue)",
    ]);
  });

  it("not comments, reads, updates or other tables", () => {
    const sources = {
      "src/notes.ts": [
        '// hostCreate makes it; db.from("match").insert(row) would too, for a ranked game.',
        '/* await deps.invites.save(invite); import { hostCreate } from "x"; */',
        'await db.from("match").update(row); await db.from("match_view").insert(row);',
      ].join("\n"),
      "supabase/migrations/old.sql": `-- insert into public.match, one day ranked\n${insert("match_view")}`,
    };
    expect(findMatchMakers(sources)).toEqual([]);
  });
});
