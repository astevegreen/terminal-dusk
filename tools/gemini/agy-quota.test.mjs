import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { askFirstAvailable, byLine, gaugeAllows, geminiLeft, quotaFile, resetsAt } from "./agy.mjs";
import { discard, makeTempDir } from "../hooks/test-helpers.mjs";

// Sample ids, as agy names them. Which models a review asks is tested in agy-models.test.mjs; these stand for any
// model a quota file or an old report may still name.
const FLASH = "gemini-3.8-flash-high";
const ARGON = "gemini-4-argon-high";
const OPUS = "claude-opus-5-5-high";
const SONNET = "claude-sonnet-5-5-high";

// The message agy actually returned when the Argon quota ran out (2026-10-16).
const QUOTA =
  "Individual quota reached. Please upgrade your subscription to increase your limits. Resets in 151h45m8s.";
const NOW = Date.parse("2026-10-24T12:00:00Z");
const HOUR = 3_600_000;

function fakeAgy(outcomes) {
  const asked = [];
  const ask = (model) => {
    asked.push(model);
    const outcome = outcomes[model];
    if (outcome instanceof Error) throw outcome;
    return outcome;
  };
  return { ask, asked };
}

// A quota memory held in a plain object, so no test touches the real file.
function memory(out = {}) {
  return {
    out,
    outUntil: (model, now) => (out[model] > now ? new Date(out[model]) : null),
    markOut: (model, until) => {
      out[model] = until.getTime();
    },
  };
}

const ask = (models, outcomes, store = memory()) => {
  const agy = fakeAgy(outcomes);
  return { result: askFirstAvailable(models, agy.ask, store, () => NOW), asked: agy.asked, store };
};

test("when the first model answers, the next is never asked", () => {
  const { result, asked } = ask(["a", "b"], { a: "looks fine", b: "unused" });
  assert.deepEqual(result, { model: "a", response: "looks fine", passed: [], seconds: 0, tokens: null });
  assert.deepEqual(asked, ["a"]);
});

test("a model out of quota passes to the next, and is remembered until agy says it resets", () => {
  const { result, asked, store } = ask(["a", "b"], { a: new Error(QUOTA), b: "two concerns" });
  assert.equal(result.model, "b");
  assert.equal(result.response, "two concerns");
  assert.deepEqual(asked, ["a", "b"]);
  assert.equal(store.out.a, NOW + ((151 * 60 + 45) * 60 + 8) * 1000);
});

test("a model remembered as out of usage is skipped without asking agy", () => {
  const store = memory({ a: NOW + HOUR });
  const { result, asked } = ask(["a", "b"], { a: "unused", b: "no findings" }, store);
  assert.equal(result.model, "b");
  assert.deepEqual(asked, ["b"]);
  assert.deepEqual(result.passed, [{ model: "a", until: new Date(NOW + HOUR) }]);
});

test("a model whose remembered reset has passed is asked again", () => {
  const { result, asked } = ask(["a", "b"], { a: "back", b: "unused" }, memory({ a: NOW - 1 }));
  assert.equal(result.model, "a");
  assert.deepEqual(asked, ["a"]);
});

test("a model too busy to answer passes to the next but is not remembered", () => {
  const { result, store } = ask(["a", "b"], { a: new Error("RESOURCE_EXHAUSTED (code 429): try later"), b: "ok" });
  assert.equal(result.model, "b");
  assert.deepEqual(result.passed, [{ model: "a", why: "was too busy" }]);
  assert.deepEqual(store.out, {});
});

test("a per-minute rate limit that mentions a quota is busy, not used up, so it is not remembered", () => {
  const limit = new Error("RESOURCE_EXHAUSTED: Quota exceeded for quota metric 'Generate requests' per minute");
  const { result, store } = ask(["a", "b"], { a: limit, b: "ok" });
  assert.deepEqual(result.passed, [{ model: "a", why: "was too busy" }]);
  assert.deepEqual(store.out, {});
});

test("a model that runs out of time passes to the next, which may be faster", () => {
  const slow = new Error("the model ran out of time (10m0s) before finishing its answer");
  const { result, store } = ask(["a", "b"], { a: slow, b: "one note" });
  assert.equal(result.model, "b");
  assert.deepEqual(result.passed, [{ model: "a", why: "ran out of time" }]);
  assert.deepEqual(store.out, {});
});

test("a model that tried a blocked command passes to the next, which may keep to the rule, and is not remembered", () => {
  // On 2026-10-24 Opus tried a command during YODC's second look and was blocked with no answer.
  const blocked = new Error("the model gave no answer after trying something it is not allowed to do (RunCommand)");
  const { result, asked, store } = ask(["a", "b"], { a: blocked, b: "no findings" });
  assert.equal(result.model, "b");
  assert.deepEqual(asked, ["a", "b"]);
  assert.deepEqual(result.passed, [{ model: "a", why: "tried a command it may not run" }]);
  assert.deepEqual(store.out, {});
});

test("any other failure is reported with the model's name, without trying another model", () => {
  const agy = fakeAgy({ [FLASH]: new Error("agy is not installed"), [SONNET]: "unused" });
  assert.throws(() => askFirstAvailable([FLASH, SONNET], agy.ask, memory(), () => NOW), {
    message: "Gemini 3.8 Flash (high): agy is not installed",
  });
  assert.deepEqual(agy.asked, [FLASH]);
});

test("when no model answers, the error names each one and why", () => {
  const store = memory({ [ARGON]: NOW + HOUR });
  const agy = fakeAgy({ [OPUS]: new Error(QUOTA) });
  assert.throws(
    () => askFirstAvailable([ARGON, OPUS], agy.ask, store, () => NOW),
    (err) => {
      assert.match(err.message, /^no model answered: Gemini 4 Argon \(high\) is out of usage until /);
      assert.match(err.message, /; Claude Opus 5\.5 \(high\) is out of usage until /);
      return true;
    },
  );
});

test("the reset time is read from agy's message, or is an hour away when it gives none", () => {
  assert.equal(resetsAt("Resets in 2h5m", NOW).getTime(), NOW + 2 * HOUR + 5 * 60_000);
  assert.equal(resetsAt("Resets in 30s.", NOW).getTime(), NOW + 30_000);
  assert.equal(resetsAt("Individual quota reached.", NOW).getTime(), NOW + HOUR);
});

test("the quota file keeps one reset time per model and survives a missing or broken file", () => {
  const dir = makeTempDir("agy-quota-test-");
  try {
    const file = path.join(dir, "quota.json");
    const store = quotaFile(file);
    assert.equal(store.outUntil(ARGON, NOW), null);
    store.markOut(ARGON, new Date(NOW + HOUR));
    store.markOut(OPUS, new Date(NOW - HOUR));
    assert.deepEqual(store.outUntil(ARGON, NOW), new Date(NOW + HOUR));
    assert.equal(store.outUntil(OPUS, NOW), null);
    assert.deepEqual(Object.keys(JSON.parse(readFileSync(file, "utf8"))), [ARGON, OPUS]);
    assert.deepEqual(
      readdirSync(dir),
      ["quota.json"],
      "written through a temp file renamed into place, none left over",
    );
    writeFileSync(file, "not json");
    assert.equal(store.outUntil(ARGON, NOW), null);
  } finally {
    discard(dir);
  }
});

test("the by-line says which model answered, how deep a review it was and why, and whom it stood in for", () => {
  const line = byLine({
    model: OPUS,
    depth: "deep",
    why: "it touches packages/engine/src/a.ts",
    passed: [
      { model: ARGON, until: new Date(NOW + HOUR) },
      { model: FLASH, why: "was too busy" },
    ],
  });
  assert.match(line, /^Claude Opus 5\.5 \(high\), a deep review because it touches packages\/engine\/src\/a\.ts\. /);
  assert.match(line, /Gemini 4 Argon \(high\) is out of usage until .+\. Gemini 3\.8 Flash \(high\) was too busy\.$/);
});

// What `agy -p "/usage" --output-format json` printed on 2026-12-22, cut to what is read.
const usage = (buckets) => ({
  status: 0,
  stdout: JSON.stringify({
    status: "SUCCESS",
    command: {
      name: "usage",
      data: {
        groups: [
          { name: "Claude and GPT models", buckets: [{ id: "3p-weekly", remaining_fraction: 0 }] },
          { name: "Gemini Models", buckets },
        ],
      },
    },
  }),
});

test("the gauge is the share of the week's Gemini usage left, read from agy's /usage", () => {
  const asked = [];
  const run = (args) => {
    asked.push(args);
    return usage([
      { id: "gemini-5h", remaining_fraction: 1 },
      { id: "gemini-weekly", remaining_fraction: 0.92 },
    ]);
  };
  assert.equal(geminiLeft(run), 0.92);
  assert.deepEqual(asked, [["-p", "/usage", "--output-format", "json"]]);
});

test("an unreadable gauge is null: agy missing, an old agy's answer, or a changed JSON", () => {
  for (const r of [
    { error: { code: "ENOENT" } },
    { status: 1, stdout: "unknown command" },
    { status: 0, stdout: "{}" },
    usage([]),
    usage([{ id: "gemini-weekly" }]),
    usage([{ id: "gemini-weekly", remaining_fraction: "92%" }]),
  ])
    assert.equal(
      geminiLeft(() => r),
      null,
      JSON.stringify(r),
    );
});

test("a gauge from a failed run is not trusted, even when it holds a number", () => {
  const good = usage([{ id: "gemini-weekly", remaining_fraction: 0.1 }]);
  assert.equal(
    geminiLeft(() => ({ ...good, status: 1 })),
    null,
  );
  assert.equal(
    geminiLeft(() => ({ ...good, error: { code: "ETIMEDOUT" } })),
    null,
  );
});

test("the gauge allows a review above 40%, not at it, and when it can't be read", () => {
  assert.deepEqual([0.41, 0.4, 0, null].map(gaugeAllows), [true, false, false, true]);
});
