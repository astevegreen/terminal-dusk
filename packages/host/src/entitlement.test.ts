import { describe, expect, it } from "vitest";
import {
  FREE_ONLINE_GAMES,
  FULL_ONLINE_GAMES,
  isEntitlement,
  isPlatform,
  joinRankedRefusal,
  onlineGameLimit,
  ownsFullGame,
  PLATFORMS,
} from "./entitlement.ts";
import type { Entitlement, Platform } from "./entitlement.ts";
import { deepFreeze } from "./test/deepFreeze.ts";

const web: Entitlement = { platform: "web", source: "checkout" };
const steam: Entitlement = { platform: "steam", source: "steam" };
const ios: Entitlement = { platform: "ios", source: "appStore" };

describe("entitlement: platforms and guards", () => {
  it("PLATFORMS lists web, steam, ios and android, in that order", () => {
    expect(PLATFORMS).toEqual(["web", "steam", "ios", "android"]);
  });

  it("isPlatform accepts the four platforms and nothing else", () => {
    for (const p of PLATFORMS) expect(isPlatform(p)).toBe(true);
    for (const bad of ["Web", "xbox", "", null, undefined, 1, {}, ["web"]]) expect(isPlatform(bad)).toBe(false);
  });

  it("isEntitlement needs a known platform and a non-empty source string", () => {
    expect(isEntitlement(web)).toBe(true);
    expect(isEntitlement({ platform: "android", source: "googlePlay" })).toBe(true);
    for (const bad of [
      null,
      undefined,
      "web",
      [],
      {},
      { platform: "web" },
      { platform: "web", source: "" },
      { platform: "web", source: 1 },
      { platform: "xbox", source: "store" },
      { source: "checkout" },
    ])
      expect(isEntitlement(bad)).toBe(false);
  });
});

describe("onlineGameLimit: how many online games a player may have at once (owner, 27 Dec 2026)", () => {
  const limit = (entitlements: unknown, platform: unknown) =>
    onlineGameLimit(entitlements as Entitlement[], platform as Platform | "any");

  it("one for a free player, 20 for an owner of the Full Game on this platform", () => {
    expect([FREE_ONLINE_GAMES, FULL_ONLINE_GAMES]).toEqual([1, 20]);
    expect(limit([], "web")).toBe(1);
    expect(limit([web], "web")).toBe(20);
    expect(limit([steam, web, ios], "ios")).toBe(20);
  });

  it("a copy for another platform does not count, unless any platform will do", () => {
    expect(limit([steam, ios], "web")).toBe(1);
    expect(limit([steam], "any")).toBe(20);
    expect(limit([], "any")).toBe(1);
  });

  it("a malformed list or platform gives the free limit, never a throw", () => {
    for (const bad of [null, undefined, web, "web", [web, null], [web, { platform: "steam", source: "" }]])
      for (const platform of ["web", "any"]) expect(limit(bad, platform)).toBe(1);
    for (const bad of ["xbox", "", null, undefined, 3]) expect(limit([web], bad)).toBe(1);
  });

  it("never changes its inputs (frozen inputs)", () => {
    const entitlements = deepFreeze([steam, web]);
    expect(onlineGameLimit(entitlements, "web")).toBe(20);
    expect(onlineGameLimit(entitlements, "any")).toBe(20);
    expect(entitlements).toEqual([steam, web]);
  });
});

describe("joinRankedRefusal: who may join a ranked game (#687)", () => {
  const ranked = (entitlements: unknown, platform: unknown) =>
    joinRankedRefusal(entitlements as Entitlement[], platform as Platform);

  it("no entitlements: refused with notEntitled; the words say joining a ranked game needs the full game", () => {
    const error = ranked([], "web");
    expect(error?.code).toBe("notEntitled");
    expect(error?.message).toMatch(/joining a ranked game needs the full game on this platform/i);
  });

  it("the words say private games stay open, one at a time, never that they are closed", () => {
    const message = ranked([], "web")?.message;
    expect(message).toContain("You can still play one private game at a time.");
    expect(message).not.toMatch(/can(no|')t|creat/i);
  });

  it("an entitlement for this platform: allowed", () => {
    expect(ranked([web], "web")).toBeNull();
    expect(ranked([steam, web, ios], "ios")).toBeNull();
  });

  it("only entitlements for other platforms: refused, since there is no cross-platform unlock", () => {
    expect(ranked([steam, ios], "web")?.code).toBe("notEntitled");
    expect(ranked([web], "android")?.code).toBe("notEntitled");
  });

  it("checks its whole input first: invalidConfig even beside a matching entitlement, never a throw", () => {
    const bad: [unknown, unknown][] = [
      [[web], "xbox"],
      [[web], undefined],
      [null, "web"],
      [web, "web"],
      [[web, null], "web"],
      [[web, { platform: "steam", source: "" }], "web"],
    ];
    for (const [entitlements, platform] of bad) expect(ranked(entitlements, platform)?.code).toBe("invalidConfig");
  });

  it("never changes its inputs (frozen inputs)", () => {
    const entitlements = deepFreeze([steam, web]);
    expect(joinRankedRefusal(entitlements, "web")).toBeNull();
    expect(joinRankedRefusal(entitlements, "ios")?.code).toBe("notEntitled");
    expect(entitlements).toEqual([steam, web]);
  });
});

describe("ownsFullGame: whether the player owns the Full Game on this platform (#647)", () => {
  const owns = (entitlements: unknown, platform: unknown) =>
    ownsFullGame(entitlements as Entitlement[], platform as Platform);

  it("an entitlement for that platform: true", () => {
    expect(owns([web], "web")).toBe(true);
    expect(owns([steam, web, ios], "ios")).toBe(true);
  });

  it("only entitlements for another platform: false", () => {
    expect(owns([steam, ios], "web")).toBe(false);
    expect(owns([web], "android")).toBe(false);
  });

  it("no entitlements: false", () => {
    expect(owns([], "web")).toBe(false);
  });

  it("a malformed list or platform: false, never a throw", () => {
    for (const bad of [null, undefined, web, "web", 1, {}]) expect(owns(bad, "web")).toBe(false);
    expect(owns([web, null], "web")).toBe(false);
    expect(owns([{ platform: "web", source: "" }], "web")).toBe(false);
    for (const bad of ["xbox", "", null, undefined]) expect(owns([web], bad)).toBe(false);
  });

  it("agrees with joinRankedRefusal on every well-formed input", () => {
    for (const list of [[], [web], [steam, ios], [steam, web, ios]])
      for (const platform of PLATFORMS)
        expect(ownsFullGame(list, platform)).toBe(joinRankedRefusal(list, platform) === null);
  });

  it("never changes its inputs (frozen inputs)", () => {
    const entitlements = deepFreeze([steam, web]);
    expect(ownsFullGame(entitlements, "web")).toBe(true);
    expect(entitlements).toEqual([steam, web]);
  });
});
