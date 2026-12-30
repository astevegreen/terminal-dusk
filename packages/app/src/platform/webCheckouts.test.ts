// The checkouts this browser remembers (#685): whose payment is on its way, for how long, and that nothing odd in the
// store counts as one.
import { describe, expect, it } from "vitest";
import { memoryStore } from "./storage.ts";
import { CHECKOUTS_KEY, PAID_FOR_MS, createCheckouts } from "./webCheckouts.ts";

const START = 10_000_000_000;
function setUp() {
  const store = memoryStore();
  const clock = { now: START };
  return { store, clock, checkouts: createCheckouts({ store, now: () => clock.now }) };
}

describe("the checkouts a browser remembers", () => {
  it("knows a payment only once it is made, and only of its player", async () => {
    const { checkouts } = setUp();
    await checkouts.opened("txn_a", "ana");
    await checkouts.opened("txn_b", "bo");
    expect(await checkouts.paidUntil("ana")).toBeNull();
    expect(await checkouts.paid("txn_a")).toBe("ana");
    expect(await checkouts.paidUntil("ana")).toBe(START + PAID_FOR_MS);
    expect(await checkouts.paidUntil("bo")).toBeNull();
    expect(await checkouts.paid("txn_unknown")).toBeNull();
  });

  it("counts the day from the payment, however often its address is opened, and then forgets it", async () => {
    const { checkouts, clock } = setUp();
    await checkouts.opened("txn_a", "ana");
    await checkouts.paid("txn_a");
    clock.now += PAID_FOR_MS - 1;
    await checkouts.paid("txn_a");
    expect(await checkouts.paidUntil("ana")).toBe(START + PAID_FOR_MS);
    clock.now += 1;
    expect(await checkouts.paidUntil("ana")).toBeNull();
    expect(await checkouts.paid("txn_a")).toBeNull();
  });

  it("forgets a player's payments once their purchase is there, and nobody else's", async () => {
    const { checkouts, store } = setUp();
    for (const player of ["ana", "bo"]) {
      await checkouts.opened(`txn_${player}`, player);
      await checkouts.paid(`txn_${player}`);
    }
    await checkouts.arrived("ana");
    expect(await checkouts.paidUntil("ana")).toBeNull();
    expect(await checkouts.paidUntil("bo")).not.toBeNull();
    await checkouts.arrived("bo");
    expect(await store.get(CHECKOUTS_KEY)).toBeNull();
  });

  it("keeps a payment however many checkouts are opened after it, and only the newest of those", async () => {
    const { checkouts, store } = setUp();
    await checkouts.opened("txn_a", "ana");
    await checkouts.paid("txn_a");
    for (let i = 0; i < 30; i++) await checkouts.opened(`txn_${i}`, "bo");
    expect(await checkouts.paidUntil("ana")).not.toBeNull();
    expect(await checkouts.paid("txn_0")).toBeNull();
    expect(await checkouts.paid("txn_29")).toBe("bo");
    expect(JSON.parse((await store.get(CHECKOUTS_KEY))!)).toHaveLength(11);
  });

  it.each([
    "not JSON",
    "7",
    "{}",
    "[null, 3]",
    '[{"transaction":"txn_a","player":"ana"}]',
    '[{"transaction":"txn_a","player":"ana","paidAt":"now"}]',
    '[{"transaction":"txn_a","player":"ana","paidAt":1.5}]',
    '[{"transaction":"<a>","player":"ana","paidAt":10000000000}]',
    '[{"transaction":"txn_a","player":"","paidAt":10000000000}]',
    '[{"transaction":"txn_a","player":"ana","paidAt":99999999999999}]',
  ])("takes %s in the store as no payment, and can note one after it", async (raw) => {
    const { checkouts, store } = setUp();
    await store.set(CHECKOUTS_KEY, raw);
    expect(await checkouts.paidUntil("ana")).toBeNull();
    expect(await checkouts.paidUntil("")).toBeNull();
    await checkouts.opened("txn_new", "ana");
    await checkouts.paid("txn_new");
    expect(await checkouts.paidUntil("ana")).toBe(START + PAID_FOR_MS);
  });
});
