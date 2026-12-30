// Test helpers for the replay handler (#811): a finished match in memory, fake sign-in by token, a settable clock
// and a logger that keeps every line.
import { mayReadReplay } from "../archive.ts";
import { MemoryArchiveStore } from "../archiveStore.ts";
import type { ArchiveStore } from "../archiveStore.ts";
import { later } from "../later.ts";
import type { ReplayHandlerDeps } from "../replayHandler.ts";
import { createReplayRebuilds } from "../replayRebuilds.ts";
import { TOKENS } from "./handler.ts";
import { ruleset } from "./match.ts";
import { finishedMatch } from "./replays.ts";
import type { FinishedWorld } from "./replays.ts";

export type ReplayWorld = Omit<FinishedWorld, "deps"> & {
  deps: ReplayHandlerDeps;
  logged: string[];
  /** Sets the handler's clock. It starts one minute after the game ended. */
  setNow(at: number): void;
};

/**
 * "match-1" between alice and bob played to its end (`how`), and replay handler deps over the same stores. With
 * `keep: false` the archive written at the end is removed, as if that write had failed.
 */
export async function replayHandlerWorld(
  how: "play" | "resign" = "play",
  options: { keep?: boolean; archives?: ArchiveStore } = {},
): Promise<ReplayWorld> {
  const world = await finishedMatch(how);
  const archives = options.archives ?? (options.keep === false ? new MemoryArchiveStore() : world.archives);
  const logged: string[] = [];
  let now = world.record.updatedAt + 60_000;
  const deps: ReplayHandlerDeps = {
    authenticate: (token) => later(() => TOKENS[token] ?? null),
    store: world.store,
    archives,
    ends: world.store,
    ruleset: (id) => (id === ruleset.id ? ruleset : undefined),
    mayRead: mayReadReplay,
    rebuilds: createReplayRebuilds({ now: () => now }),
    now: () => now,
    log: (line) => logged.push(line),
  };
  return {
    ...world,
    deps,
    logged,
    setNow: (at) => {
      now = at;
    },
  };
}
