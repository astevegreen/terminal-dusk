// Private games (docs/architecture.md, Decision 5): a host creates an invite and shares its code, anyone with
// the code can see how the sides will be assigned, and a second player joins with it, which creates the match. The
// host can list their open invites and cancel one.
// Plain TypeScript; the Edge Functions (a later task) wrap it. Nothing here logs codes or seeds.
import { SIDES } from "@terminal-dusk/engine";
import type { Seed, Side } from "@terminal-dusk/engine";
import { hostCreate, isEntitlement, isPlatform, onlineGameLimit } from "@terminal-dusk/host";
import type { HostEffect, HostError, MatchDeadline, Platform, PlayerId } from "@terminal-dusk/host";
import { firstDeckRuleset, sixRegionMapConfig } from "@terminal-dusk/host/first-deck";
import type { EntitlementStore } from "./entitlementStore.ts";
import { inviteCode } from "./inviteCode.ts";
import { INVITE_LIFE_MS, isLive } from "./inviteStore.ts";
import type { Invite, InviteStore, SideMode } from "./inviteStore.ts";
import type { NotifyStore } from "./notifyStore.ts";
import { onlineLimitRefusal } from "./onlineLimit.ts";
import type { OnlineLimitCode } from "./onlineLimit.ts";
import { queueAlerts } from "./queueAlerts.ts";
import type { MatchWrite } from "./store.ts";

/**
 * What the invite functions need: where invites (and the matches they make) live, and the random parts,
 * injected so tests are repeatable: a fresh match id, a fresh seed, the side the host gets in a random
 * invite, and the invite code (defaults to `inviteCode`, a secure random 8-character code). `entitlements`
 * decide how many online games a player may have at once: the stated platform's when creating, any platform's for both
 * players when joining, since a join names none (docs/architecture.md, "The free and paid limits"). A joined
 * invite queues the new match's turn alerts in `notify`; like `SubmitDeps`, every deps names it, `undefined`
 * only where no alert is wanted (tests).
 */
export type InviteDeps = {
  invites: InviteStore;
  entitlements: EntitlementStore;
  matchId: () => string;
  seed: () => Seed;
  randomHostSide: () => Side;
  code?: () => string;
  notify: NotifyStore | undefined;
};

export type InviteErrorCode =
  | "invalidInvite"
  | "notSignedIn"
  | "invalidTime"
  | "illegalSide"
  | "inviteNotFound"
  | "inviteExpired"
  | "inviteLimit"
  | "inviteStarted"
  | "ownInvite"
  | "sideRequired"
  | "sideNotChoosable"
  | "storageFailed"
  | OnlineLimitCode;
export type InviteError = { code: InviteErrorCode | HostError["code"]; message?: string };
export type InviteOutcome<T> = { ok: true; value: T } | { ok: false; error: InviteError };

/**
 * `platform` is the platform the app says it is on; the full game there raises the host's limit. `deadline` is
 * the deadline rule and days the host chose; the match made from the invite keeps it. Without one it has no clock.
 */
export type CreateInviteRequest = {
  host: PlayerId;
  sides: SideMode;
  platform: Platform;
  now: number;
  deadline?: MatchDeadline | undefined;
};
/** `side` is the side the joiner wants; only an "invitee chooses" invite takes one. `undefined` counts as not given. */
export type JoinInviteRequest = { code: string; player: PlayerId; side?: Side | undefined; now: number };
/**
 * The joiner's side, the new match, and `hostCreate`'s effects (so a later task can tell the host the game
 * has started). Adapters do not send the effects to clients.
 */
export type JoinedInvite = { matchId: string; side: Side; effects: HostEffect[] };

/** How many codes `createInvite` tries before giving up, when each one is already taken. */
export const CODE_TRIES = 3;

/**
 * Stores a new, unused invite and returns its code. Checks run in this order: signed in, time, platform, side
 * mode, deadline (when given), then how many online games the host has against their limit on that platform (looked up
 * only once the others pass), which the store checks in the same step as it saves. A refusal stores nothing. It never
 * throws and never changes its inputs.
 */
export async function createInvite(
  deps: InviteDeps,
  request: CreateInviteRequest,
): Promise<InviteOutcome<{ code: string }>> {
  return guarded(async () => {
    const { host, platform, now } = request;
    if (!isPlayer(host)) return refuse("notSignedIn", "Sign in to create an invite.");
    if (!isTime(now)) return refuse("invalidTime", "The time must be a whole number, 0 or more.");
    if (!isPlatform(platform)) return refuse("invalidInvite", "The platform must be web, steam, ios or android.");
    const sides = sideModeOf(request.sides);
    if (sides === null) return refuse("invalidInvite", "The invite needs a side mode: random, host or invitee.");
    const deadline = request.deadline === undefined ? undefined : deadlineOf(request.deadline);
    if (deadline === null) return refuse("invalidInvite", "The deadline needs a rule and 1, 3 or 7 days.");
    const limit = await limitOf(deps, host, platform);
    if (limit === null) return refuse("storageFailed", "The host's entitlements could not be read.");
    const invite = { host, sides, createdAt: now, ...(deadline === undefined ? {} : { deadline }) };
    return saveWithNewCode(deps, invite, limit);
  });
}

/** Saves `invite` under a code nobody has, unless its host has `limit` online games or 5 open invites already. */
async function saveWithNewCode(
  deps: InviteDeps,
  invite: Omit<Invite, "code">,
  limit: number,
): Promise<InviteOutcome<{ code: string }>> {
  for (let tries = 0; tries < CODE_TRIES; tries++) {
    const code = (deps.code ?? inviteCode)();
    const saved = await deps.invites.save({ code, ...invite }, limit);
    if (saved === "saved") return { ok: true, value: { code } };
    if (saved === "limit") return { ok: false, error: onlineLimitRefusal(limit) };
    if (saved === "full")
      return refuse("inviteLimit", "You already have 5 open invites. Cancel one, or wait for a friend to join one.");
  }
  return refuse("storageFailed", "No free invite code was found. Try again.");
}

/**
 * How the sides of an unused invite will be assigned. Never the host's id, a seed or any match data. With `now` it also
 * refuses an expired invite; the handler always passes it, and `joinInvite` always checks.
 */
export async function previewInvite(
  deps: InviteDeps,
  code: string,
  now?: number,
): Promise<InviteOutcome<{ sides: SideMode }>> {
  return guarded(async () => {
    const open = await openInvite(deps, code, now);
    if (!open.ok) return open;
    const { sides } = open.value;
    return { ok: true, value: { sides: sideModeOf(sides) ?? sides } };
  });
}

/**
 * Joins an unused invite: assigns the sides as its mode says, creates a first-deck match on the six-region map
 * with a fresh id and seed, and stores it while marking the invite used. The match runs on the invite's deadline
 * (rule and days), or has no clock when the invite has none. Checks run in a fixed order and the first that
 * fails is the answer; the two players' limits come last, and the store checks them in the same step as it saves. A
 * host already at their limit in running games (a refund lowers it) reads as `inviteNotFound`. A refusal stores
 * nothing. It never throws and never changes its inputs.
 */
export async function joinInvite(deps: InviteDeps, request: JoinInviteRequest): Promise<InviteOutcome<JoinedInvite>> {
  return guarded(async () => {
    const { code, player, side, now } = request;
    if (!isPlayer(player)) return refuse("notSignedIn", "Sign in to join a game.");
    if (!isTime(now)) return refuse("invalidTime", "The time must be a whole number, 0 or more.");
    if (side !== undefined && !isSide(side)) return refuse("illegalSide", "The side must be lio or sae.");
    const open = await openInvite(deps, code, now);
    if (!open.ok) return open;
    const found = open.value;
    if (found.host === player) return refuse("ownInvite", "You cannot join your own invite.");
    const { sides } = found;
    if (sides.mode === "invitee" && side === undefined) return refuse("sideRequired", "Choose LIO or SAE to join.");
    if (sides.mode !== "invitee" && side !== undefined) {
      return refuse("sideNotChoosable", "This invite does not let the joiner choose a side.");
    }
    const [joiner, host] = [await limitOf(deps, player, "any"), await limitOf(deps, found.host, "any")];
    if (joiner === null || host === null)
      return refuse("storageFailed", "The players' entitlements could not be read.");
    const joinerSide = joinerSideFor(deps, sides, side);
    const players = { [joinerSide]: player, [other(joinerSide)]: found.host } as Record<Side, PlayerId>;
    const matchId = deps.matchId();
    const config = {
      matchId,
      players,
      setup: sixRegionMapConfig().setup,
      ...(found.deadline === undefined ? {} : { deadline: found.deadline }),
    };
    const created = hostCreate(firstDeckRuleset, config, deps.seed(), now);
    if (!created.ok) return { ok: false, error: created.error };
    const { effects, ...write } = created.value;
    const accepted = await deps.invites.accept(code, player, write satisfies MatchWrite, { joiner, host });
    if (accepted === "limit") return { ok: false, error: onlineLimitRefusal(joiner) };
    if (accepted !== "accepted") return notFound();
    await queueAlerts(deps.notify, matchId, write.record.seq, effects, now);
    return { ok: true, value: { matchId, side: joinerSide, effects } };
  });
}

/** One of the host's own open invites. It can be joined until `expiresAt` (not including it). */
export type OpenInvite = { code: string; sides: SideMode; deadline: MatchDeadline | null; expiresAt: number };

/** The open invites `host` made (not joined, under 7 days old), newest first. Needs no entitlement. */
export async function openInvites(
  deps: InviteDeps,
  host: PlayerId,
  now: number,
): Promise<InviteOutcome<{ invites: OpenInvite[] }>> {
  return guarded(async () => {
    if (!isPlayer(host)) return refuse("notSignedIn", "Sign in to see your invites.");
    if (!isTime(now)) return refuse("invalidTime", "The time must be a whole number, 0 or more.");
    const open = await deps.invites.openOf(host, now);
    const invites = open.map(({ code, sides, deadline, createdAt }) => ({
      code,
      sides,
      deadline: deadline ?? null,
      expiresAt: createdAt + INVITE_LIFE_MS,
    }));
    return { ok: true, value: { invites } };
  });
}

/**
 * Cancels `host`'s own open invite, so nobody can join it and its place under the 5 is free. If a friend joined first the
 * match stands: `inviteStarted`. An unknown code, an expired one and another player's all get the same `inviteNotFound`,
 * so the answer says nothing about other players' invites. Needs no entitlement.
 */
export async function cancelInvite(
  deps: InviteDeps,
  request: { code: string; host: PlayerId; now: number },
): Promise<InviteOutcome<{ code: string }>> {
  return guarded(async () => {
    const { code, host, now } = request;
    if (!isPlayer(host)) return refuse("notSignedIn", "Sign in to cancel an invite.");
    if (!isTime(now)) return refuse("invalidTime", "The time must be a whole number, 0 or more.");
    if (typeof code !== "string") return notFound();
    const result = await deps.invites.cancel(code, host, now);
    if (result === "started")
      return refuse("inviteStarted", "A friend already joined this invite. The game has started.");
    return result === "cancelled" ? { ok: true, value: { code } } : notFound();
  });
}

/** The unused invite with `code`, or a refusal when there is none or, given `now`, when it has expired. */
async function openInvite(deps: InviteDeps, code: string, now: number | undefined): Promise<InviteOutcome<Invite>> {
  const found = typeof code === "string" ? await deps.invites.find(code) : null;
  if (found === null || found.accepted !== null) return notFound();
  if (now !== undefined && !isLive(found.createdAt, now)) return expired();
  return { ok: true, value: found };
}

/** How many online games `player` may have at once, or null when their entitlements are malformed. */
async function limitOf(deps: InviteDeps, player: PlayerId, platform: Platform | "any"): Promise<number | null> {
  const owned: unknown = await deps.entitlements.forPlayer(player);
  if (!Array.isArray(owned) || !owned.every(isEntitlement)) return null;
  return onlineGameLimit(owned, platform);
}

/** The joiner's side. Only called once the side checks have passed. */
function joinerSideFor(deps: InviteDeps, sides: SideMode, side: Side | undefined): Side {
  if (sides.mode === "host") return other(sides.hostSide);
  if (sides.mode === "invitee") return side as Side;
  return other(deps.randomHostSide());
}

/** A copy of `value` when it is exactly one of the three side modes, else null. */
export function sideModeOf(value: unknown): SideMode | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const fields = value as Record<string, unknown>;
  const keys = Object.keys(fields).sort(byCodeUnit).join(",");
  if ((fields.mode === "random" || fields.mode === "invitee") && keys === "mode") return { mode: fields.mode };
  if (fields.mode === "host" && keys === "hostSide,mode" && isSide(fields.hostSide)) {
    return { mode: "host", hostSide: fields.hostSide };
  }
  return null;
}

/** A copy of `value` when it is exactly a deadline rule and 1, 3 or 7 days, else null. */
export function deadlineOf(value: unknown): MatchDeadline | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const fields = value as Record<string, unknown>;
  if (Object.keys(fields).sort(byCodeUnit).join(",") !== "days,rule") return null;
  const { rule, days } = fields;
  if (rule !== "lossOnTime" && rule !== "graceThenLoss" && rule !== "defaultAnswer") return null;
  if (days !== 1 && days !== 3 && days !== 7) return null;
  return { rule, days };
}

/** UTF-16 code-unit order, the order of a sort with no compare function (not `localeCompare`). */
const byCodeUnit = (a: string, b: string): number => {
  if (a < b) return -1;
  return a > b ? 1 : 0;
};
const other = (side: Side): Side => (side === "lio" ? "sae" : "lio");
const isSide = (value: unknown): value is Side => SIDES.includes(value as Side);
const isPlayer = (value: unknown): value is PlayerId => typeof value === "string" && value.length > 0;
const isTime = (value: unknown): value is number => Number.isInteger(value) && (value as number) >= 0;

const refuse = (code: InviteErrorCode, message: string): { ok: false; error: InviteError } => ({
  ok: false,
  error: { code, message },
});
const expired = () => refuse("inviteExpired", "This invite has expired. Ask your friend for a new one.");
const notFound = () => refuse("inviteNotFound", "There is no open invite with that code.");

/**
 * Runs one invite call. A throw or rejection anywhere (the store, or an injected generator) becomes
 * `storageFailed`, with none of the thrown text, so the functions never throw.
 */
async function guarded<T>(call: () => Promise<InviteOutcome<T>>): Promise<InviteOutcome<T>> {
  try {
    return await call();
  } catch {
    return refuse("storageFailed", "The invite could not be read or saved.");
  }
}
