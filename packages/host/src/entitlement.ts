// Who may join a ranked online game, and how many online games a player may have at once (docs/architecture.md, "The
// free and paid limits"; #687). The server looks up a player's entitlements and counts their games; the host only
// decides the limit.
import type { HostError } from "./types.ts";

/** The platforms a game is played on, and so the platforms an entitlement can be for. */
export const PLATFORMS = ["web", "steam", "ios", "android"] as const;
export type Platform = (typeof PLATFORMS)[number];

/** One owned copy of the full game: the platform it is for, and where it came from (a store, a gift code). */
export type Entitlement = { platform: Platform; source: string };

const KNOWN: readonly unknown[] = PLATFORMS;

/** True when `value` is one of the four platforms. */
export const isPlatform = (value: unknown): value is Platform => KNOWN.includes(value);

/** True when `value` is an entitlement: a known platform and a non-empty `source` string. */
export function isEntitlement(value: unknown): value is Entitlement {
  if (typeof value !== "object" || value === null) return false;
  const e = value as Partial<Entitlement>;
  return isPlatform(e.platform) && typeof e.source === "string" && e.source.length > 0;
}

/** The whole input is well formed: a known platform and a list of valid entitlements. */
const wellFormed = (entitlements: unknown, platform: unknown): boolean =>
  isPlatform(platform) && Array.isArray(entitlements) && entitlements.every(isEntitlement);

/**
 * True when the player owns the Full Game on `platform`: one of their entitlements is for exactly that platform
 * (#647). A malformed platform or entitlement list is false, never a throw.
 */
export function ownsFullGame(entitlements: Entitlement[], platform: Platform): boolean {
  return wellFormed(entitlements, platform) && entitlements.some((e) => e.platform === platform);
}

/** How many online games a free player, and an owner of the Full Game, may have at once (owner, 27 Dec 2026). */
export const FREE_ONLINE_GAMES = 1;
export const FULL_ONLINE_GAMES = 20;

/**
 * How many online games the player may have at once on `platform`: 20 with the Full Game there, else 1. With "any" a
 * copy on any platform is enough. A malformed platform or entitlement list counts as free, never a throw.
 */
export function onlineGameLimit(entitlements: Entitlement[], platform: Platform | "any"): number {
  const owns =
    platform === "any"
      ? PLATFORMS.some((one) => ownsFullGame(entitlements, one))
      : ownsFullGame(entitlements, platform);
  return owns ? FULL_ONLINE_GAMES : FREE_ONLINE_GAMES;
}

/**
 * Null when the player may join a ranked game on `platform`: one of their entitlements is for exactly that platform
 * (#687). Otherwise a `notEntitled` refusal. The whole input is checked first, so a malformed platform or entitlement
 * list is `invalidConfig` even when a matching entitlement is also present.
 */
export function joinRankedRefusal(entitlements: Entitlement[], platform: Platform): HostError | null {
  if (!isPlatform(platform)) return { code: "invalidConfig", message: "Unknown platform." };
  if (!Array.isArray(entitlements) || !entitlements.every(isEntitlement))
    return { code: "invalidConfig", message: "The player's entitlements are not a list of valid entitlements." };
  if (ownsFullGame(entitlements, platform)) return null;
  return {
    code: "notEntitled",
    message:
      "Joining a ranked game needs the full game on this platform. You can still play one private game at a time.",
  };
}
