// The in-memory seek store keys a ticket as the seek table does (#800): by its id, the table's only unique key. A
// second ticket with an id already stored is refused, as the primary key refuses it, after the limit is counted.
import { describe, expect, it } from "vitest";
import { MemorySeekStore } from "./seekStore.ts";
import type { SeekLimits, SeekTicket } from "./seekStore.ts";
import { MemoryStore } from "./store.ts";

const TICKET: SeekTicket = {
  id: "00000000-0000-4000-8000-000000000001",
  player: "owner",
  rating: 1500,
  preset: "normal",
  side: "lio",
  createdAt: 1_700_000_000_000,
  platform: "web",
};

const limits = (ranked: number, online = 20): SeekLimits => ({ ranked, online });

describe("MemorySeekStore refuses a duplicate seek as the SQL's unique key does", () => {
  it("refuses a second create of the same ticket, and keeps the first", async () => {
    const seeks = new MemorySeekStore(new MemoryStore());
    expect(await seeks.create(TICKET, limits(5))).toBe("saved");
    await expect(seeks.create({ ...TICKET, rating: 1600 }, limits(5))).rejects.toThrow(
      "duplicate key value violates unique constraint seek_pkey",
    );
    expect(await seeks.open()).toEqual([TICKET]);
  });

  it("keys by id alone, as the table's primary key: another player's ticket with the same id is refused too", async () => {
    const seeks = new MemorySeekStore(new MemoryStore());
    await seeks.create(TICKET, limits(5));
    await expect(seeks.create({ ...TICKET, player: "other" }, limits(5))).rejects.toThrow("seek_pkey");
    expect(await seeks.open()).toEqual([TICKET]);
  });

  it("the same player and search with a new id is a second ticket, not a duplicate", async () => {
    const seeks = new MemorySeekStore(new MemoryStore());
    const second = { ...TICKET, id: "00000000-0000-4000-8000-000000000002" };
    expect(await seeks.create(TICKET, limits(5))).toBe("saved");
    expect(await seeks.create(second, limits(5))).toBe("saved");
    expect(await seeks.open()).toEqual([TICKET, second]);
  });

  it("counts the limit first, as create_seek does: a duplicate from a player at the limit answers limit", async () => {
    const seeks = new MemorySeekStore(new MemoryStore());
    expect(await seeks.create(TICKET, limits(1))).toBe("saved");
    expect(await seeks.create(TICKET, limits(1))).toBe("limit");
  });

  it("counts a search among the player's online games of every kind, after the ranked limit", async () => {
    const seeks = new MemorySeekStore(new MemoryStore());
    expect(await seeks.create(TICKET, limits(5, 0))).toBe("onlineLimit");
    expect(await seeks.open()).toEqual([]);
    expect(await seeks.create(TICKET, limits(5, 1))).toBe("saved");
    const second = { ...TICKET, id: "00000000-0000-4000-8000-000000000002" };
    expect(await seeks.create(second, limits(5, 1))).toBe("onlineLimit");
    expect(await seeks.create(second, limits(1, 1))).toBe("limit");
    expect(await seeks.create({ ...second, player: "other" }, limits(5, 1))).toBe("saved");
  });
});
