// The ArchiveStore contract (#811): what both MemoryArchiveStore and SupabaseArchiveStore must do, checked only
// through the port, so one suite runs against the fake (stores.contract.test.ts) and the real bucket
// (stores.contract.stack.test.ts).
import { hostArchive } from "@terminal-dusk/host";
import type { ReplayArchive } from "@terminal-dusk/host";
import { expect, it } from "vitest";
import type { ArchiveStore } from "../../archiveStore.ts";
import { ruleset } from "../match.ts";
import { finishedMatch } from "../replays.ts";

/** What one contract test works with; `setup` gives a fresh one at the start of each test. */
export type ArchiveStoreHarness = {
  store: ArchiveStore;
  /** A fresh match id that nothing stores; kept for clean-up. */
  freshId(): string;
};

/** A real archive of a finished test game, renamed to `matchId`. */
async function archiveFor(matchId: string, how: "play" | "resign" = "play"): Promise<ReplayArchive> {
  const { record, secret } = await finishedMatch(how);
  const built = hostArchive(ruleset, record, secret);
  if (!built.ok) throw new Error(`hostArchive failed: ${built.error.code}`);
  return { ...built.value, matchId };
}

export function archiveStoreContract(setup: () => ArchiveStoreHarness, timeout?: number): void {
  it(
    "put then get gives an equal archive",
    async () => {
      const { store, freshId } = setup();
      const id = freshId();
      const archive = await archiveFor(id);
      await store.put(id, archive);
      expect(await store.get(id)).toEqual(archive);
    },
    timeout,
  );

  it(
    "an unknown match gives null",
    async () => {
      const { store, freshId } = setup();
      expect(await store.get(freshId())).toBeNull();
    },
    timeout,
  );

  it(
    "a second put replaces the first, leaving one archive (criterion 3)",
    async () => {
      const { store, freshId } = setup();
      const id = freshId();
      await store.put(id, await archiveFor(id, "play"));
      const second = await archiveFor(id, "resign");
      await store.put(id, second);
      expect(await store.get(id)).toEqual(second);
    },
    timeout,
  );

  it(
    "two puts of the same archive at once leave that archive",
    async () => {
      const { store, freshId } = setup();
      const id = freshId();
      const archive = await archiveFor(id);
      await Promise.all([store.put(id, archive), store.put(id, archive)]);
      expect(await store.get(id)).toEqual(archive);
    },
    timeout,
  );

  it(
    "list gives the match id of every stored archive (#862)",
    async () => {
      const { store, freshId } = setup();
      const [a, b] = [freshId(), freshId()];
      await store.put(a, stubArchive(a));
      await store.put(b, stubArchive(b));
      const listed = await store.list();
      expect(listed).toEqual(expect.arrayContaining([a, b]));
      expect(new Set(listed).size).toBe(listed.length);
    },
    timeout,
  );

  it(
    "remove deletes only the named archives, and removing them again, or one never stored, is no error (#862)",
    async () => {
      const { store, freshId } = setup();
      const [gone, kept, never] = [freshId(), freshId(), freshId()];
      await store.put(gone, stubArchive(gone));
      await store.put(kept, stubArchive(kept));
      await store.remove([gone, never]);
      expect(await store.get(gone)).toBeNull();
      expect(await store.get(kept)).toEqual(stubArchive(kept));
      await store.remove([gone]);
      await store.remove([]);
      const listed = await store.list();
      expect(listed).toContain(kept);
      expect(listed).not.toContain(gone);
    },
    timeout,
  );

  it(
    "two removes of the same archive at once both succeed and leave none (#862)",
    async () => {
      const { store, freshId } = setup();
      const id = freshId();
      await store.put(id, stubArchive(id));
      await Promise.all([store.remove([id]), store.remove([id])]);
      expect(await store.get(id)).toBeNull();
    },
    timeout,
  );
}

/** A small stand-in archive for the list and remove tests, which never look inside a file. */
export const stubArchive = (matchId: string): ReplayArchive => ({ matchId, frames: [] }) as unknown as ReplayArchive;
