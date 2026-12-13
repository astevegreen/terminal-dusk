// The Hard search bench (#1202): its arguments, how it picks views, and its numbers. Timing itself is not tested.
import { test } from "node:test";
import assert from "node:assert/strict";
import { choosesCard, formatBench, median, parseArgs, spread, summary } from "./hard.mjs";

test("the defaults, and each option read from the command line", () => {
  assert.deepEqual(parseArgs([]), { games: 2, views: 24, repeat: 3, seed: "bench", json: false });
  assert.deepEqual(parseArgs(["--games", "1", "--views", "5", "--repeat", "2", "--seed", "x", "--json"]), {
    games: 1,
    views: 5,
    repeat: 2,
    seed: "x",
    json: true,
  });
});

test("a wrong argument or value is refused with the usage line", () => {
  assert.throws(() => parseArgs(["--fast"]), /Unknown argument "--fast"[\s\S]*Usage/);
  assert.throws(() => parseArgs(["--views"]), /--views needs a value/);
  assert.throws(() => parseArgs(["--repeat", "0"]), /positive whole number, not "0"/);
});

test("only a card play waiting on the side counts as a searched view", () => {
  const view = (kind, side) => ({ public: { pending: [{ kind, side }] } });
  assert.equal(choosesCard(view("playCardAs", "lio"), "lio"), true);
  assert.equal(choosesCard(view("chooseCard", "sae"), "sae"), true);
  assert.equal(choosesCard(view("extraPlay", "lio"), "lio"), true);
  assert.equal(choosesCard(view("playCardAs", "sae"), "lio"), false);
  assert.equal(choosesCard(view("placeInfluence", "lio"), "lio"), false);
});

test("views are spread evenly from the first, and all are kept when there are not more than asked", () => {
  assert.deepEqual(spread([0, 1, 2, 3, 4, 5, 6, 7], 4), [0, 2, 4, 6]);
  assert.deepEqual(spread([0, 1, 2], 5), [0, 1, 2]);
});

test("the median, mean and 95th percentile", () => {
  assert.equal(median([3, 1, 2]), 2);
  assert.equal(median([4, 1, 3, 2]), 2.5);
  const numbers = Array.from({ length: 20 }, (_, i) => i + 1);
  assert.deepEqual(summary(numbers), { mean: 10.5, p95: 19 });
  assert.match(
    formatBench({ views: 20, repeat: 3, mean: 10.5, p95: 19, fingerprint: "abc" }),
    /20 views .*mean 10.5 ms, p95 19 ms.*abc/,
  );
});
