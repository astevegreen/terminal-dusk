// `keepWaiting` (queueAlerts.ts) on its own: who gets their alert kept after a saved move, and that a failing
// or missing notify store never changes the caller's outcome.
import type { HostEffect } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { MemoryNotifyStore } from "./notifyStore.ts";
import type { NotifyStore } from "./notifyStore.ts";
import { keepWaiting } from "./queueAlerts.ts";
import type { MatchWrite } from "./store.ts";
import { withNotify } from "./test/alerts.ts";
import { recordingNotify } from "./test/seen.ts";

type Waiting = { lio: boolean; sae: boolean };

/** Just the parts `keepWaiting` reads: the players, the new seq, and whether each frame holds a decision. */
function writeOf(waiting: Waiting, seq = 4): Pick<MatchWrite, "record" | "frames"> {
  const frame = (has: boolean) => ({ decision: has ? { kind: "stub" } : null });
  return {
    record: { seq, players: { lio: "alice", sae: "bob" } },
    frames: { lio: frame(waiting.lio), sae: frame(waiting.sae) },
  } as unknown as Pick<MatchWrite, "record" | "frames">;
}

const notifying = (...players: string[]): HostEffect[] =>
  players.map((notify) => ({ notify }) as unknown as HostEffect);

async function run(waiting: Waiting, effects: HostEffect[], notify?: NotifyStore): Promise<string[]> {
  const calls: string[] = [];
  await keepWaiting(notify ?? recordingNotify(new MemoryNotifyStore(), calls), "match-1", writeOf(waiting), effects);
  return calls;
}

describe("keepWaiting", () => {
  it("keeps, at the new seq, each player who has a decision and got no notify effect", async () => {
    expect(await run({ lio: true, sae: true }, [])).toEqual(["keep match-1 alice 4", "keep match-1 bob 4"]);
  });

  it("skips a player the move notified, and a player with no decision", async () => {
    expect(await run({ lio: true, sae: true }, notifying("alice"))).toEqual(["keep match-1 bob 4"]);
    expect(await run({ lio: false, sae: true }, [])).toEqual(["keep match-1 bob 4"]);
    expect(await run({ lio: false, sae: false }, [])).toEqual([]);
  });

  it("does nothing without a notify store", async () => {
    await expect(keepWaiting(undefined, "match-1", writeOf({ lio: true, sae: true }), [])).resolves.toBeUndefined();
  });

  it("swallows a failing keep and still tries the other player", async () => {
    const tried: string[] = [];
    const notify = withNotify(new MemoryNotifyStore(), {
      keep: (_match, player) => {
        tried.push(player);
        return player === "alice" ? Promise.reject(new Error("down")) : Promise.resolve();
      },
    });
    await expect(run({ lio: true, sae: true }, [], notify)).resolves.toEqual([]);
    expect(tried).toEqual(["alice", "bob"]);
  });
});
