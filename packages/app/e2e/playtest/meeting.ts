// How the scripted rival finds the tester on the local stack (rival.ts): their open invite or ranked search, read with
// the service key, and the pairing the real server's every-minute job does (packages/server/src/matchmake.ts), asked for
// as that job does, with the sweep secret.
import type { RankedPreset } from "../../src/online/ranked.ts";
import type { StackKeys } from "../../src/transport/test/localStack.ts";

export type Preset = RankedPreset;

const service = (keys: StackKeys) => ({ apikey: keys.serviceKey, Authorization: `Bearer ${keys.serviceKey}` });

async function rows<T>(keys: StackKeys, query: string): Promise<T[]> {
  const reply = await fetch(`${keys.url}/rest/v1/${query}`, { headers: service(keys) });
  if (reply.status !== 200) throw new Error(`could not read ${query.split("?")[0]}: status ${reply.status}`);
  return (await reply.json()) as T[];
}

/** The codes of the invites this player has open, newest first. */
export async function openInvites(keys: StackKeys, player: string): Promise<string[]> {
  const query = `match_invite?select=code&host_id=eq.${player}&match_id=is.null&order=created_at.desc`;
  return (await rows<{ code: string }>(keys, query)).map((r) => r.code);
}

/** The time per move this player is searching a ranked game at, or null when they are not searching. */
export async function openSearch(keys: StackKeys, player: string): Promise<Preset | null> {
  const query = `seek?select=preset&player=eq.${player}&order=created_at.desc&limit=1`;
  return (await rows<{ preset: Preset }>(keys, query))[0]?.preset ?? null;
}

/** Pairs the open ranked searches now. `secret` is the SWEEP_SECRET the stack's functions were started with. */
export async function pairSearches(keys: StackKeys, secret = process.env.SWEEP_SECRET): Promise<void> {
  if (!secret) throw new Error("ranked games need SWEEP_SECRET: see docs/playtests/README.md, The online game");
  const headers = { "x-sweep-secret": secret };
  const reply = await fetch(`${keys.url}/functions/v1/matchmake`, { method: "POST", headers });
  if (reply.status !== 200) throw new Error(`could not pair the searches: status ${reply.status}`);
}
