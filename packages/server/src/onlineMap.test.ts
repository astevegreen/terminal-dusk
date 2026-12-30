// Screen overhaul 2 (#768): online games are played on the six-region map. Both ways the server makes a match, a
// ranked pairing and a private invite, start from sixRegionMapConfig().setup, the full game; a match stored before
// the change keeps the setup it started with.
import { legalAnswers, pendingFor, SIDES } from "@terminal-dusk/engine";
import type { GameMap, Side } from "@terminal-dusk/engine";
import { hostCreate } from "@terminal-dusk/host";
import type { MatchConfig, PlayerId } from "@terminal-dusk/host";
import { era1FreeConfig, firstDeckConfig, firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import { describe, expect, it } from "vitest";
import { MemoryEntitlementStore } from "./entitlementStore.ts";
import { createInvite, joinInvite } from "./invite.ts";
import { createSeek, matchmake } from "./matchmake.ts";
import { MemoryNotifyStore } from "./notifyStore.ts";
import { PLACEHOLDER_PRESET_DEADLINE } from "./rankedPresets.ts";
import { readMatch } from "./read.ts";
import { MemorySeekStore } from "./seekStore.ts";
import { MemoryStore } from "./store.ts";
import type { MatchWrite } from "./store.ts";
import { submit } from "./submit.ts";
import { HOST, INVITE_NOW, inviteWorld, JOINER } from "./test/invites.ts";
import type { InviteWorld } from "./test/invites.ts";

const MAP_SETUP = sixRegionMapConfig().setup;
const T0 = 1_700_000_000_000;
/** The map as a frame shows it: its regions and countries, which the app draws. */
const drawn = (map: Pick<GameMap, "regions" | "countries"> | undefined) =>
  map && { regions: map.regions, countries: map.countries };

/** The match `hostCreate` makes from the six-region setup, as it should be stored (the effects are not stored). */
function fromMapSetup(config: Omit<MatchConfig, "setup">, seed: string, now: number): MatchWrite {
  const made = hostCreate(firstDeckRuleset, { ...config, setup: sixRegionMapConfig().setup }, seed, now);
  if (!made.ok) throw new Error(made.error.code);
  const { record, secret, frames } = made.value;
  return { record, secret, frames };
}

/** Every viewer's first frame draws the six-region map, in the full game's 10 turns and eras. */
function expectTheFullGameOnTheMap(write: MatchWrite): void {
  expect(MAP_SETUP.map!.countries).toHaveLength(42);
  for (const viewer of ["lio", "sae", "spectator"] as const) {
    const pub = write.frames[viewer].view.public;
    expect(drawn(pub.map), viewer).toEqual(drawn(MAP_SETUP.map));
    expect(pub.turns, viewer).toBe(firstDeckConfig().setup.turns);
    expect(pub.turns, viewer).not.toBe(era1FreeConfig().setup.turns);
  }
}

/** Creates an invite as HOST and has JOINER, who owns nothing, join it; returns the new match's id. */
async function inviteAndJoin(world: InviteWorld): Promise<string> {
  const made = await createInvite(world.deps, {
    host: HOST,
    sides: { mode: "host", hostSide: "lio" },
    platform: "web",
    now: INVITE_NOW,
  });
  if (!made.ok) throw new Error(`createInvite refused: ${made.error.code}`);
  const joined = await joinInvite(world.deps, { code: made.value.code, player: JOINER, now: INVITE_NOW + 1 });
  if (!joined.ok) throw new Error(`joinInvite refused: ${joined.error.code}`);
  return joined.value.matchId;
}

function rankedWorld(owners: PlayerId[]) {
  const matches = new MemoryStore();
  const seeks = new MemorySeekStore(matches);
  const entitlements = new MemoryEntitlementStore(
    owners.map((player) => ({ player, platform: "web", source: "test" })),
  );
  let ticket = 0;
  const search = (player: PlayerId, side: Side) =>
    createSeek(
      { seeks, entitlements, matches, ticketId: () => `t-${++ticket}` },
      { player, platform: "web", preset: "normal", side, now: T0 },
    );
  const deps = {
    seeks,
    entitlements,
    notify: new MemoryNotifyStore(),
    matchId: () => "ranked-1",
    seed: () => "seed-ranked",
  };
  return { matches, deps, search };
}

describe("matchmaking and invitations start from the six-region map (#768)", () => {
  it("a match made by matchmaking starts from sixRegionMapConfig().setup, its first frame carrying the map", async () => {
    const w = rankedWorld(["p1", "p2"]);
    await w.search("p1", "lio");
    await w.search("p2", "sae");
    expect(await matchmake(w.deps, T0)).toEqual([{ status: "paired", matchId: "ranked-1" }]);
    const stored = w.matches.stored("ranked-1")!;
    const expected = fromMapSetup(
      { matchId: "ranked-1", players: { lio: "p1", sae: "p2" }, deadline: PLACEHOLDER_PRESET_DEADLINE.normal },
      "seed-ranked",
      T0,
    );
    expect(stored).toEqual({ ...expected, record: { ...expected.record, ranked: true } });
    expectTheFullGameOnTheMap(stored);
  });

  it("a match made by invitation starts from sixRegionMapConfig().setup, its first frame carrying the map", async () => {
    const world = inviteWorld();
    const matchId = await inviteAndJoin(world);
    const stored = world.matches.stored(matchId)!;
    expect(stored).toEqual(fromMapSetup({ matchId, players: { lio: HOST, sae: JOINER } }, "seed-1", INVITE_NOW + 1));
    expectTheFullGameOnTheMap(stored);
  });

  it("a free player invited by an owner joins and plays that same full game on the map", async () => {
    const world = inviteWorld();
    expect(await world.entitlements.forPlayer(JOINER)).toEqual([]);
    const matchId = await inviteAndJoin(world);
    const stored = world.matches.stored(matchId)!;
    expect(stored.record.players.sae).toBe(JOINER);
    expectTheFullGameOnTheMap(stored);
    const read = await readMatch(world.matches, matchId, JOINER, -1);
    const mine = read!.views.find((row) => row.viewer === "sae")!;
    expect(drawn(mine.frame.view.public.map)).toEqual(drawn(MAP_SETUP.map));
  });

  it("a free player makes one game by invitation, not a second, and none by ranked search", async () => {
    const world = inviteWorld();
    const make = () =>
      createInvite(world.deps, { host: JOINER, sides: { mode: "random" }, platform: "web", now: INVITE_NOW });
    expect(await make()).toMatchObject({ ok: true });
    expect(await make()).toMatchObject({ ok: false, error: { code: "freeGameLimit" } });
    const w = rankedWorld([]);
    expect(await w.search("free-fay", "lio")).toMatchObject({ ok: false, error: { code: "notEntitled" } });
    expect(await matchmake(w.deps, T0)).toEqual([]);
  });
});

describe("a match stored before the change (#768)", () => {
  /** A match as the server made it before this change: the first deck with no map. */
  function oldMatch(): MatchWrite {
    const config = { ...firstDeckConfig(), matchId: "old-1", players: { lio: HOST, sae: JOINER } };
    const made = hostCreate(firstDeckRuleset, config, "old-seed", INVITE_NOW - 1_000);
    if (!made.ok) throw new Error(made.error.code);
    const { record, secret, frames } = made.value;
    return { record, secret, frames };
  }

  it("is not rewritten when new matches are made, and loads and plays on with its own setup", async () => {
    const world = inviteWorld();
    world.matches.insert("old-1", oldMatch());
    // A second game beside the old one needs the Full Game.
    await world.entitlements.grant(JOINER, { platform: "web", source: "test" });
    const before = world.matches.stored("old-1");

    await inviteAndJoin(world);
    expect(world.matches.stored("old-1")).toEqual(before);

    const loaded = (await world.matches.load("old-1"))!;
    expect(loaded.secret.state).toEqual(before!.secret.state);
    const side = SIDES.find((s) => pendingFor(loaded.secret.state, s) !== null)!;
    const body = {
      decisionId: pendingFor(loaded.secret.state, side)!.id,
      expectedSeq: loaded.record.seq,
      value: legalAnswers(firstDeckRuleset, loaded.secret.state, side)[0],
    };
    const player = loaded.record.players[side];
    const answered = await submit(world.submitDeps, { matchId: "old-1", player, body, now: INVITE_NOW + 2 });
    expect(answered).toMatchObject({ ok: true, value: { seq: 1 } });
    const after = world.matches.stored("old-1")!;
    expect(after.frames.spectator.view.public.map).toBeUndefined();
    expect(after.frames.spectator.view.public.turns).toBe(firstDeckConfig().setup.turns);
  });
});
