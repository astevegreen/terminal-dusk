// Fills a player's online games for the limit tests: running matches put straight into the in-memory store.
import { hostCreate } from "@terminal-dusk/host";
import type { PlayerId } from "@terminal-dusk/host";
import { firstDeckConfig, firstDeckRuleset } from "@terminal-dusk/host/first-deck";
import type { MemoryStore } from "../store.ts";

/** Gives `player` `count` more running matches, each against someone new. */
export function fill(matches: MemoryStore, player: PlayerId, count: number): void {
  for (let n = 1; n <= count; n++) {
    const matchId = `filler-${player}-${n}`;
    const config = { ...firstDeckConfig(), matchId, players: { lio: player, sae: `rival-${matchId}` } };
    const made = hostCreate(firstDeckRuleset, config, `seed-${matchId}`, 1);
    if (!made.ok) throw new Error(made.error.code);
    const { record, secret, frames } = made.value;
    matches.insert(matchId, { record, secret, frames });
  }
}
