// #687, "audit first": every server path that creates or joins an online match must hold the player to their limit of
// online games (one for a free player, 20 with the Full Game), and one that joins a ranked match must also ask the host
// whether the player owns the Full Game. DOORS lists those paths. The audit reads the server's source and
// migrations and fails when it finds a place that makes a match and no door covers it; each door is then tried as
// a free player. A new path (#681's ranked join) is added as one more door, kind "ranked".
import { joinRankedRefusal } from "@terminal-dusk/host";
import type { Entitlement, Platform } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { MemoryEntitlementStore } from "./entitlementStore.ts";
import { createInvite, joinInvite } from "./invite.ts";
import { createSeek } from "./matchmake.ts";
import { MemorySeekStore } from "./seekStore.ts";
import { MemoryStore } from "./store.ts";
import { handleInvite } from "./inviteHandler.ts";
import { fill } from "./test/fillGames.ts";
import { post } from "./test/handler.ts";
import { body, inviteHandlerWorld } from "./test/inviteHandler.ts";
import { HOST, INVITE_NOW, inviteWorld, JOINER } from "./test/invites.ts";
import { findMatchMakers, isRankedMarker, type Sources } from "./test/matchMakers.ts";
import { trySeekHandler } from "./test/seekDoor.ts";

/** What trying a door gave: the refusal (null when let through) and whether a game was opened or made. */
type Tried = { refusal: { code: string; message?: string | undefined } | null; stored: boolean };

type Door = {
  name: string;
  /** A join names no platform, so a copy on any platform raises its limit. */
  kind: "create" | "join" | "ranked";
  /** The finder's markers that sit behind this door's check. */
  covers: string[];
  /**
   * Tries the door as a signed-in player who holds `entitlements`, says the app is on `platform` and already has
   * `running` online games.
   */
  tryAs(entitlements: Entitlement[], platform: Platform, running?: number): Promise<Tried>;
};

const DOORS: Door[] = [
  {
    // The invite is the host's checked step, and holds their place until a friend joins it.
    name: "createInvite (a private game)",
    kind: "create",
    covers: [
      "sql: function create_invite writes new match_invite rows",
      "src/invite.ts: calls invites.save",
      "src/supabaseInviteStore.ts: calls create_invite",
    ],
    async tryAs(entitlements, platform, running = 0) {
      const world = inviteWorld();
      fill(world.matches, JOINER, running);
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
    async tryAs(entitlements, platform, running = 0) {
      const { deps, world } = inviteHandlerWorld();
      fill(world.matches, JOINER, running);
      for (const owned of entitlements) await world.entitlements.grant(JOINER, owned);
      const request = post("token-joiner", { action: "create", sides: { mode: "random" }, platform });
      const reply = body(await handleInvite(deps, request)) as { error?: Tried["refusal"] };
      return { refusal: reply.error ?? null, stored: (await world.invites.find("CODE0001")) !== null };
    },
  },
  {
    name: "joinInvite (a private game by its code)",
    kind: "join",
    covers: [
      "sql: function accept_invite writes new match rows",
      "src/invite.ts: calls hostCreate",
      "src/invite.ts: calls invites.accept",
      "src/invite.ts: names hostCreate",
      "src/supabaseInviteStore.ts: calls accept_invite",
    ],
    async tryAs(entitlements, _platform, running = 0) {
      const world = inviteWorld();
      fill(world.matches, JOINER, running);
      for (const owned of entitlements) await world.entitlements.grant(JOINER, owned);
      const request = { host: HOST, sides: { mode: "random" as const }, platform: "web" as const, now: INVITE_NOW };
      const made = await createInvite(world.deps, request);
      if (!made.ok) throw new Error(made.error.code);
      const joined = await joinInvite(world.deps, { code: made.value.code, player: JOINER, now: INVITE_NOW });
      return { refusal: joined.ok ? null : joined.error, stored: world.matches.stored("match-1") !== null };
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
      "src/seekStore.ts: ranked or matchmaking code (RankedPreset, SeekLimits, SeekStore, SeekTicket, ranked, rankedPresets, seek_pkey, unfinishedRanked)",
      "src/supabaseSeekStore.ts: calls pair_seeks",
      "src/supabaseSeekStore.ts: ranked or matchmaking code (SEEK_PAGE, Seek, SeekLimits, SeekRow, SeekStorageError, SeekStore, SeekTicket, isRankedPreset, ranked, rankedPresets, seek, seekStore)",
      "src/sweepEdge.ts: ranked or matchmaking code (MATCHMAKE_STATUSES, MatchmakeDeps, MatchmakeEdgeDeps, MatchmakeResult, handleMatchmake, matchmake, matchmakeFetchHandler)",
      "supabase/functions/matchmake/index.ts: ranked or matchmaking code (matchmake, matchmakeFetchHandler, seeks)",
      "supabase/migrations/20261104000000_seek.sql: ranked or matchmaking code (matchmake, matchmake_job, ranked, seek, seek_player)",
      "supabase/migrations/20261107000000_seek_platform.sql: ranked or matchmaking code (ranked, seek)",
      "supabase/migrations/20261229000000_online_limit.sql: ranked or matchmaking code (ranked, seek)",
      // #862: replaces call_sweep to add expire-replays, so it repeats the seek migration's 'matchmake' name.
      "supabase/migrations/20261203000000_expire_replays.sql: ranked or matchmaking code (matchmake)",
      // Replaces call_sweep again, for the same four jobs, to send the sweep secret.
      "supabase/migrations/20261231010000_sweep_secret.sql: ranked or matchmaking code (matchmake)",
      // Lets only the server use the seek table, which this door's own code writes.
      "supabase/migrations/20261231000000_service_role_grants.sql: ranked or matchmaking code (seek)",
    ],
    async tryAs(entitlements, platform, running = 0) {
      const matches = new MemoryStore();
      fill(matches, JOINER, running);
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

describe("audit: every server path to an online match checks what the player may have", () => {
  const sources = serverSources();
  const found = findMatchMakers(sources);

  it("reads the migrations, the Edge Functions and the server source", () => {
    const read = Object.keys(sources);
    expect(read).toContain("src/invite.ts");
    expect(read).toContain("supabase/functions/invite/index.ts");
    expect(read).toContain("supabase/migrations/20261028000000_accept_invite_clock.sql");
  });

  it("every place that makes an online match is behind a create or join door", () => {
    // A ranked door also covers the match-making code behind it (the pair_seeks function and its caller).
    const listed = [
      ...covered("create"),
      ...covered("join"),
      ...covered("ranked").filter((marker) => !isRankedMarker(marker)),
    ].sort();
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

  const [web, steam]: Entitlement[] = [
    { platform: "web", source: "test" },
    { platform: "steam", source: "test" },
  ];
  for (const door of DOORS) {
    describe(door.name, () => {
      if (door.kind === "ranked") {
        it("refuses a free player with the host's refusal, and nothing is stored", async () => {
          const tried = await door.tryAs([], "web");
          expect(tried).toEqual({ refusal: joinRankedRefusal([], "web"), stored: false });
          expect(tried.refusal?.code).toBe("notEntitled");
        });

        it("refuses a player who owns the Full Game only on another platform", async () => {
          const tried = await door.tryAs([steam!], "web");
          expect(tried.refusal?.code).toBe("notEntitled");
          expect(tried.stored).toBe(false);
        });
      } else {
        it("gives a free player their one game, and refuses a second with freeGameLimit, storing nothing", async () => {
          expect(await door.tryAs([], "web")).toEqual({ refusal: null, stored: true });
          const second = await door.tryAs([], "web", 1);
          expect(second).toMatchObject({ refusal: { code: "freeGameLimit" }, stored: false });
        });

        it("a copy on another platform raises the limit only for a join, which names no platform", async () => {
          const second = await door.tryAs([steam!], "web", 1);
          expect(second.refusal?.code).toBe(door.kind === "join" ? undefined : "freeGameLimit");
          expect(second.stored).toBe(door.kind === "join");
        });
      }

      it("lets a player who owns it on the platform played on have 20 games, and no more", async () => {
        expect(await door.tryAs([web!], "web")).toEqual({ refusal: null, stored: true });
        expect(await door.tryAs([web!], "web", 19)).toEqual({ refusal: null, stored: true });
        const next = await door.tryAs([web!], "web", 20);
        expect(next).toMatchObject({ refusal: { code: "onlineGameLimit" }, stored: false });
      });
    });
  }
});

describe("a free player who is invited can play (#687)", () => {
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
