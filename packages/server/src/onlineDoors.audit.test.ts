// #687, "audit first": every server path that creates an online match, or joins a ranked one, must ask the host
// whether the player owns the Full Game. DOORS lists those paths. The audit reads the server's source and
// migrations and fails when it finds a place that makes a match and no door covers it; each door is then tried as
// a free player. A new path (#681's ranked join) is added as one more door, kind "ranked".
import { createOnlineRefusal, joinRankedRefusal } from "@terminal-dusk/host";
import type { Entitlement, Platform } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { MemoryEntitlementStore } from "./entitlementStore.ts";
import { createInvite } from "./invite.ts";
import { createSeek } from "./matchmake.ts";
import { MemorySeekStore } from "./seekStore.ts";
import { MemoryStore } from "./store.ts";
import { handleInvite } from "./inviteHandler.ts";
import { post } from "./test/handler.ts";
import { body, inviteHandlerWorld } from "./test/inviteHandler.ts";
import { INVITE_NOW, inviteWorld, JOINER } from "./test/invites.ts";
import { findMatchMakers, isRankedMarker, type Sources } from "./test/matchMakers.ts";
import { trySeekHandler } from "./test/seekDoor.ts";

/** What trying a door gave: the refusal (null when let through) and whether a game was opened or made. */
type Tried = { refusal: { code: string; message?: string | undefined } | null; stored: boolean };

type Door = {
  name: string;
  kind: "create" | "ranked";
  /** The finder's markers that sit behind this door's check. */
  covers: string[];
  /** Tries the door as a signed-in player who holds `entitlements` and says the app is on `platform`. */
  tryAs(entitlements: Entitlement[], platform: Platform): Promise<Tried>;
};

/** The host rule each kind of door must answer with. */
const RULES = { create: createOnlineRefusal, ranked: joinRankedRefusal };

const DOORS: Door[] = [
  {
    // The one way to an online match today: the invite is the checked step, and joining it makes the match.
    name: "createInvite (a private game)",
    kind: "create",
    covers: [
      "sql: function accept_invite writes new match rows",
      "src/invite.ts: calls hostCreate",
      "src/invite.ts: calls invites.accept",
      "src/invite.ts: calls invites.save",
      "src/invite.ts: names hostCreate",
      "src/supabaseInviteStore.ts: calls accept_invite",
      "src/supabaseInviteStore.ts: writes new match_invite rows",
    ],
    async tryAs(entitlements, platform) {
      const world = inviteWorld();
      for (const owned of entitlements) await world.entitlements.grant(JOINER, owned);
      const request = { host: JOINER, sides: { mode: "random" as const }, platform, now: INVITE_NOW };
      const made = await createInvite(world.deps, request);
      return { refusal: made.ok ? null : made.error, stored: (await world.invites.find("CODE0001")) !== null };
    },
  },
  {
    name: 'the invite Edge Function\'s "create"',
    kind: "create",
    covers: [],
    async tryAs(entitlements, platform) {
      const { deps, world } = inviteHandlerWorld();
      for (const owned of entitlements) await world.entitlements.grant(JOINER, owned);
      const request = post("token-joiner", { action: "create", sides: { mode: "random" }, platform });
      const reply = body(await handleInvite(deps, request)) as { error?: Tried["refusal"] };
      return { refusal: reply.error ?? null, stored: (await world.invites.find("CODE0001")) !== null };
    },
  },
  {
    // #681: the ticket is the checked step. The matchmake sweep only pairs tickets that passed it, and its
    // match-making code (the pair_seeks function, hostCreate in matchmake.ts) is covered here.
    name: "createSeek (a ranked search)",
    kind: "ranked",
    covers: [
      "sql: function pair_seeks writes new match rows",
      "src/matchmake.ts: calls hostCreate",
      "src/matchmake.ts: names hostCreate",
      "src/matchmake.ts: ranked or matchmaking code (MATCHMAKE_STATUSES, MatchmakeDeps, MatchmakeResult, RANKED_LIMIT, RankedPreset, SeekDeps, SeekError, SeekErrorCode, SeekOutcome, SeekStore, SeekTicket, isRankedPreset, joinRankedRefusal, matchmake, ranked, rankedPresets, seekStore, seeks)",
      "src/rankedPresets.ts: ranked or matchmaking code (RANKED_PRESETS, RankedPreset, isRankedPreset)",
      "src/seekStore.ts: ranked or matchmaking code (RankedPreset, SeekStore, SeekTicket, rankedPresets, seek_pkey, unfinishedRanked)",
      "src/supabaseSeekStore.ts: calls pair_seeks",
      "src/supabaseSeekStore.ts: ranked or matchmaking code (SEEK_PAGE, Seek, SeekRow, SeekStorageError, SeekStore, SeekTicket, isRankedPreset, rankedPresets, seek, seekStore)",
      "src/sweepEdge.ts: ranked or matchmaking code (MATCHMAKE_STATUSES, MatchmakeDeps, MatchmakeEdgeDeps, MatchmakeResult, handleMatchmake, matchmake, matchmakeFetchHandler)",
      "supabase/functions/matchmake/index.ts: ranked or matchmaking code (matchmake, matchmakeFetchHandler, seeks)",
      "supabase/migrations/20261104000000_seek.sql: ranked or matchmaking code (matchmake, matchmake_job, ranked, seek, seek_player)",
      "supabase/migrations/20261107000000_seek_platform.sql: ranked or matchmaking code (ranked, seek)",
      // #862: replaces call_sweep to add expire-replays, so it repeats the seek migration's 'matchmake' name.
      "supabase/migrations/20261203000000_expire_replays.sql: ranked or matchmaking code (matchmake)",
    ],
    async tryAs(entitlements, platform) {
      const matches = new MemoryStore();
      const seeks = new MemorySeekStore(matches);
      const store = new MemoryEntitlementStore([]);
      for (const owned of entitlements) await store.grant(JOINER, owned);
      const deps = { seeks, entitlements: store, matches, ticketId: () => "ticket-1" };
      const made = await createSeek(deps, { player: JOINER, platform, preset: "normal", now: INVITE_NOW });
      return { refusal: made.ok ? null : made.error, stored: (await seeks.open()).length > 0 };
    },
  },
  {
    // #682, #800: the seek Edge Function's "create", tried through handleSeek itself, so the audit's free-player,
    // wrong-platform and entitled-player checks run through it. Moved here from createSeek's covers: the seek
    // function's files sit behind this door now, still each listed once.
    name: 'the seek Edge Function\'s "create" (handleSeek)',
    kind: "ranked",
    covers: [
      "src/functionDeps.ts: ranked or matchmaking code (SeekHandlerDeps, seekFunctionDeps, seekHandler, seeks)",
      "src/seekEdge.ts: ranked or matchmaking code (SeekHandlerDeps, seekFetchHandler, seekHandler)",
      "src/seekHandler.ts: ranked or matchmaking code (RankedPreset, SeekDeps, SeekErrorCode, SeekHandlerDeps, SeekHandlerErrorCode, SeekStore, matchmake, ranked, rankedPresets, seek, seekStore, seeks)",
      "supabase/functions/seek/index.ts: ranked or matchmaking code (seekEdge, seekFetchHandler, seekFunctionDeps)",
    ],
    tryAs: trySeekHandler,
  },
];

/**
 * Ranked words in files that only rate a ranked match once it has finished (#679): they join or create nothing, so
 * no door covers them. Each marker is exact, so a new ranked word in one of these files, or a new file, still fails.
 * When #681 adds the ranked door, the file that joins a ranked match goes in that door's `covers`, not here.
 */
const RATES_A_FINISH = "rates a finished ranked match; joins or creates nothing (#679)";
const RANKED_RESULTS: { marker: string; reason: string }[] = [
  { marker: "src/matchRow.ts: ranked or matchmaking code (ranked)", reason: `copies match.ranked; ${RATES_A_FINISH}` },
  {
    marker: "src/ratings.ts: ranked or matchmaking code (RANKED_RULESETS, ranked, ranked_games)",
    reason: `decides whether a finish is rated; ${RATES_A_FINISH}`,
  },
  {
    marker: "src/rows.ts: ranked or matchmaking code (ranked)",
    reason: `the match row's ranked column; ${RATES_A_FINISH}`,
  },
  {
    marker: "src/store.ts: ranked or matchmaking code (ranked, ranked_games, unfinishedRanked)",
    reason: `the in-memory store checks a rating row's count and counts a player's running ranked matches for the limit; it creates nothing`,
  },
  {
    marker: "src/supabaseStore.ts: ranked or matchmaking code (ranked, ranked_games)",
    reason: `loads match.ranked and reads rating rows; ${RATES_A_FINISH}`,
  },
  {
    marker: "supabase/migrations/20261102000000_rating.sql: ranked or matchmaking code (ranked, ranked_games)",
    reason: `the rating table and commit_match's rating writes; ${RATES_A_FINISH}`,
  },
  {
    marker: "supabase/migrations/20261105000000_rating_change.sql: ranked or matchmaking code (ranked_games)",
    reason: `the rating_change table and commit_match's change writes; ${RATES_A_FINISH}`,
  },
  // Deleting an account (#744) withdraws the player's searches; the owner agreed to these two entries, 3 Dec 2026.
  { marker: "src/supabaseAccountStore.ts: ranked or matchmaking code (seek)", reason: "only deletes searches" },
  {
    marker: "supabase/migrations/20261204000000_delete_account.sql: ranked or matchmaking code (seek)",
    reason: "only deletes searches",
  },
];
const fileOf = (marker: string): string => marker.slice(0, marker.indexOf(": "));

/** The server's own code and SQL, as text. Tests and test helpers are not server paths. */
function serverSources(): Sources {
  const files = import.meta.glob(["./**/*.ts", "../supabase/functions/**/*.ts", "../supabase/**/*.sql"], {
    query: "?raw",
    import: "default",
    eager: true,
  });
  const entries = Object.entries(files)
    .map(([path, text]) => [path.replace(/^\.\//, "src/").replace(/^\.\.\//, ""), text] as const)
    .filter(([path]) => !path.endsWith(".test.ts") && !path.endsWith(".d.ts") && !path.startsWith("src/test/"));
  return Object.fromEntries(entries);
}

const covered = (kind: Door["kind"]): string[] =>
  DOORS.filter((door) => door.kind === kind)
    .flatMap((door) => door.covers)
    .sort();

describe("audit: every server path to an online match has an entitlement check", () => {
  const sources = serverSources();
  const found = findMatchMakers(sources);

  it("reads the migrations, the Edge Functions and the server source", () => {
    const read = Object.keys(sources);
    expect(read).toContain("src/invite.ts");
    expect(read).toContain("supabase/functions/invite/index.ts");
    expect(read).toContain("supabase/migrations/20261028000000_accept_invite_clock.sql");
  });

  it("every place that makes an online match is behind a create door", () => {
    // A ranked door also covers the match-making code behind it (the pair_seeks function and its caller).
    const listed = [...covered("create"), ...covered("ranked").filter((marker) => !isRankedMarker(marker))].sort();
    expect(found.filter((marker) => !isRankedMarker(marker))).toEqual(listed);
  });

  it("every ranked-join path is behind a ranked door", () => {
    const listed = [
      ...covered("ranked").filter(isRankedMarker),
      ...RANKED_RESULTS.map((result) => result.marker),
    ].sort();
    expect(found.filter(isRankedMarker)).toEqual(listed);
  });

  it("no file listed as only rating a finish makes, opens or joins a match", () => {
    const listed = new Set(RANKED_RESULTS.map((result) => fileOf(result.marker)));
    const makers = found.filter((marker) => !isRankedMarker(marker));
    expect(makers.filter((marker) => listed.has(fileOf(marker)))).toEqual([]);
    expect(makers.filter((marker) => marker.startsWith("sql: function commit_match"))).toEqual([]);
  });

  for (const door of DOORS) {
    describe(door.name, () => {
      const rule = RULES[door.kind];

      it("refuses a free player with the host's refusal, and nothing is stored", async () => {
        const tried = await door.tryAs([], "web");
        expect(tried).toEqual({ refusal: rule([], "web"), stored: false });
        expect(tried.refusal?.code).toBe("notEntitled");
      });

      it("refuses a player who owns the Full Game only on another platform", async () => {
        const tried = await door.tryAs([{ platform: "steam", source: "test" }], "web");
        expect(tried.refusal?.code).toBe("notEntitled");
        expect(tried.stored).toBe(false);
      });

      it("lets through a player who owns it on the platform played on", async () => {
        const tried = await door.tryAs([{ platform: "web", source: "test" }], "web");
        expect(tried).toEqual({ refusal: null, stored: true });
      });
    });
  }
});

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

describe("the check never reaches a free player who is invited (#687)", () => {
  it("a free player joins a private game by its invite code, and the match is made", async () => {
    const { deps, world } = inviteHandlerWorld();
    expect(await world.entitlements.forPlayer(JOINER)).toEqual([]);
    const create = { action: "create", sides: { mode: "host", hostSide: "lio" }, platform: "web" };
    const { code } = body(await handleInvite(deps, post("token-host", create))) as { code: string };
    const joined = await handleInvite(deps, post("token-joiner", { action: "join", code }));
    expect(joined.status).toBe(200);
    expect(body(joined)).toEqual({ ok: true, matchId: "match-1", side: "sae" });
    expect(world.matches.stored("match-1")?.record.players.sae).toBe(JOINER);
  });
});
