// The seek Edge Function's "create" as the online-doors audit tries it (#800): handleSeek over in-memory stores, the
// caller signed in as JOINER holding the given entitlements.
import type { Entitlement, Platform } from "@terminal-dusk/host";
import { MemoryEntitlementStore } from "../entitlementStore.ts";
import { handleSeek } from "../seekHandler.ts";
import type { SeekHandlerDeps } from "../seekHandler.ts";
import { MemorySeekStore } from "../seekStore.ts";
import { MemoryStore } from "../store.ts";
import { fill } from "./fillGames.ts";
import { post } from "./handler.ts";
import { body } from "./inviteHandler.ts";
import { INVITE_NOW, JOINER } from "./invites.ts";

/** What the search gave: the refusal (null when let through) and whether a ticket was stored. */
export type SeekTried = { refusal: { code: string; message?: string | undefined } | null; stored: boolean };

/**
 * Sends a signed-in ranked search through handleSeek, as JOINER owning `entitlements`, playing on
 * `platform`, with `running` online games already.
 */
export async function trySeekHandler(entitlements: Entitlement[], platform: Platform, running = 0): Promise<SeekTried> {
  const matches = new MemoryStore();
  fill(matches, JOINER, running);
  const seeks = new MemorySeekStore(matches);
  const store = new MemoryEntitlementStore([]);
  for (const owned of entitlements) await store.grant(JOINER, owned);
  const deps: SeekHandlerDeps = {
    seeks,
    entitlements: store,
    matches,
    ticketId: () => "00000000-0000-4000-8000-000000000001",
    authenticate: (token) => Promise.resolve(token === "token-joiner" ? JOINER : null),
    now: () => INVITE_NOW,
  };
  const request = post("token-joiner", { action: "create", preset: "normal", platform });
  const reply = body(await handleSeek(deps, request)) as { error?: SeekTried["refusal"] };
  return { refusal: reply.error ?? null, stored: (await seeks.open()).length > 0 };
}
