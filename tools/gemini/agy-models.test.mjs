// Which models a review asks: read from `agy models`, Gemini's fast families only, and agy's Opus for a rail
// (agy.mjs, LIGHT, HEAVY and ORDERS). The rest of agy.mjs is tested in agy.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  HEAVY,
  LIGHT,
  OPUS as OPUS_BASE,
  ORDERS,
  askFirstAvailable,
  lightModels,
  listModels,
  newerFirst,
  opusModel,
  parseModels,
  reviewModels,
  unsorted,
} from "./agy.mjs";

const HELIUM = "gemini-helium-high";
const HYDROGEN = "gemini-4-hydrogen-high";
const FLASH = "gemini-3.8-flash-high";
const OPUS = "claude-opus-5-5-high";
const memory = () => ({ outUntil: () => null, markOut: () => {} });

// What `agy models` printed on 2026-12-22, with 3.8 Flash and Argon, since retired, as it printed them on 2026-11-19.
const AGY_MODELS = [
  "Fetching available models...",
  "gemini-4-neon-high\tGemini 4 Neon (High)",
  "gemini-4-neon-xhigh\tGemini 4 Neon (XHigh)",
  "gemini-4-argon-medium\tGemini 4 Argon (Medium)",
  "gemini-4-argon-high\tGemini 4 Argon (High)",
  "gemini-4-carbon-high\tGemini Carbon (High)",
  "gemini-helium-high\tGemini Helium (High)",
  "gemini-helium-xhigh\tGemini Helium (XHigh)",
  "gemini-helium-low\tGemini Helium (Low)",
  "gemini-4-hydrogen-high\tGemini 4 Hydrogen (High)",
  "gemini-4-hydrogen-xhigh\tGemini 4 Hydrogen (XHigh)",
  "gemini-4-hydrogen-low\tGemini 4 Hydrogen (Low)",
  "gemini-pro-orchestrator-neon\tOrchestrator (Neon)",
  "gemini-pro-orchestrator\tOrchestrator (Carbon)",
  "gemini-3.8-flash-high\tGemini 3.8 Flash (High)",
  "gemini-3.8-flash-medium\tGemini 3.8 Flash (Medium)",
  "claude-opus-5-5-high\tClaude Opus 5.5 (High)",
  "claude-sonnet-5-5-high\tClaude Sonnet 5.5 (High)",
  "gpt-oss-120b-medium\tGPT-OSS 120B (Medium)",
  "",
].join("\n");
const LISTED = parseModels(AGY_MODELS);
const agyLists = (stdout) => (args) => {
  assert.deepEqual(args, ["models"]);
  return { status: 0, stdout, stderr: "" };
};

test("every model a review asks runs at high effort", () => {
  for (const model of lightModels(null)) assert.match(model, /-high$/);
  for (const model of lightModels(LISTED)) assert.match(model, /-high$/);
});

// Owner, 21 Dec 2026: "Helium is the model we want to use for review now, not Hydrogen".
test("of Gemini's models a review asks only the fast ones, Helium first: never Neon, Argon or an orchestrator", () => {
  assert.equal(LISTED.length, 18);
  assert.deepEqual(lightModels(LISTED), [HELIUM, HYDROGEN, FLASH]);
  assert.deepEqual(reviewModels(agyLists(AGY_MODELS)), { models: [HELIUM, HYDROGEN, FLASH], note: "" });
  assert.equal(LIGHT[0], "gemini-helium");
  for (const heavy of ["argon", "carbon", "neon"]) assert.ok(HEAVY.includes(heavy), heavy);
});

test("a retired model drops out by itself, and a new version of a fast family is asked first, with no edit", () => {
  const retired = LISTED.filter((id) => !id.includes("flash"));
  assert.deepEqual(lightModels(retired), [HELIUM, HYDROGEN]);
  const newer = [...LISTED, "gemini-4.5-hydrogen-high", "gemini-10-flash-high", "gemini-5-neon-high"];
  assert.deepEqual(lightModels(newer), [HELIUM, "gemini-4.5-hydrogen-high", HYDROGEN, "gemini-10-flash-high", FLASH]);
});

test("within a family an id with a version is newer than one without, whichever is listed first", () => {
  const versioned = ["gemini-5-helium-high", "gemini-4.5-helium-high"];
  assert.deepEqual(lightModels([HELIUM, ...versioned]), [...versioned, HELIUM]);
  assert.deepEqual(lightModels([...versioned, HELIUM]), [...versioned, HELIUM]);
});

test("agy's orchestrators are not a Gemini family: never asked, and never named as unsorted", () => {
  const orchestrators = ["gemini-pro-orchestrator", "gemini-pro-orchestrator-neon"];
  assert.deepEqual(lightModels(orchestrators), []);
  assert.deepEqual(unsorted(orchestrators), []);
});

test("a Gemini family nobody has sorted is named in a note, and is not asked", () => {
  const listed = [
    ...LISTED,
    "gemini-5-xenon-high",
    "gemini-5-xenon-low",
    "gemini-krypton-high",
    "gemini-5-carbon-high",
  ];
  assert.deepEqual(unsorted(listed), ["gemini-5-xenon-high", "gemini-krypton-high"]);
  assert.deepEqual(unsorted(LISTED), []);
  // A family of two words is one family: named while unsorted, asked once it is in LIGHT, and not taken for Flash.
  const lite = [...LISTED, "gemini-5-flash-lite-high"];
  assert.deepEqual(unsorted(lite), ["gemini-5-flash-lite-high"]);
  assert.deepEqual(lightModels(lite), [HELIUM, HYDROGEN, FLASH]);
  const withLite = lightModels(lite, ["gemini-5-flash-lite", ...LIGHT]);
  assert.deepEqual(withLite, ["gemini-5-flash-lite-high", HELIUM, HYDROGEN, FLASH]);
  const { models, note } = reviewModels(agyLists(`${AGY_MODELS}gemini-5-xenon-high\tGemini 5 Xenon (High)\n`));
  assert.deepEqual(models, [HELIUM, HYDROGEN, FLASH]);
  assert.match(
    note,
    /^New Gemini model in agy: gemini-5-xenon-high\. .* add it to LIGHT in tools\/gemini\/agy\.mjs; if not, to HEAVY\.$/,
  );
});

test("when agy cannot list its models, the known fast models are asked as written", () => {
  const missing = () => ({ error: { code: "ENOENT" } });
  const signedOut = () => ({ status: 1, stdout: "", stderr: "sign in first" });
  for (const run of [missing, signedOut, agyLists("Fetching available models...\n")]) {
    assert.equal(listModels(run), null);
    assert.deepEqual(reviewModels(run), { models: [HELIUM, HYDROGEN, FLASH], note: "" });
  }
  // A retired one is then still asked: agy's words for it (2026-11-19) pass the review to the next model.
  const gone = new Error(
    'agy exited 1: error: invalid model selection (--model "gemini-3.8-flash-high" --effort ""): model gemini-3.8-flash-high is not recognized as a known model or custom model in settings',
  );
  const ask = (model) => {
    if (model === FLASH) throw gone;
    return "ok";
  };
  const result = askFirstAvailable([FLASH, HYDROGEN], ask, memory(), () => 0);
  assert.equal(result.model, HYDROGEN);
  assert.deepEqual(result.passed, [{ model: FLASH, why: "is no longer offered by agy" }]);
});

test("when agy lists no fast model this script knows, the report names the list to edit, and Gemini alone cannot review", () => {
  const onlyDeep = "gemini-5-neon-high\tGemini 5 Neon (High)\nclaude-opus-5-5-high\tClaude Opus 5.5 (High)\n";
  const edit = /lists none of the fast Gemini models .* LIGHT in tools\/gemini\/agy\.mjs/;
  for (const order of ["deep", "standard", "gemini"])
    assert.throws(() => reviewModels(agyLists(onlyDeep), order), edit, order);
  const { models, note } = reviewModels(agyLists(onlyDeep), "rail");
  assert.deepEqual(models, [OPUS]);
  assert.match(note, /^No Gemini model reviews: agy lists none of the fast Gemini models .*\.$/);
  assert.match(note, edit);
  assert.throws(() => reviewModels(agyLists("gemini-5-neon-high\tGemini 5 Neon (High)\n"), "rail"), edit);
});

// Owner, 22 Dec 2026: Helium reviews, and agy's Opus stands behind the fast models on a rail only.
test("every order asks the fast models, Helium first; only a rail falls back to agy's Opus, and none to Sonnet", () => {
  assert.deepEqual(Object.keys(ORDERS), ["deep", "standard", "rail", "gemini"]);
  const asks = (order, stdout = AGY_MODELS) => reviewModels(agyLists(stdout), order).models;
  for (const order of ["deep", "standard", "gemini"]) assert.deepEqual(asks(order), [HELIUM, HYDROGEN, FLASH], order);
  assert.deepEqual(asks("rail"), [HELIUM, HYDROGEN, FLASH, OPUS]);
  // With no list, Opus is asked as written; with one, its newest version, and a dropped one is left out.
  const missing = () => ({ error: { code: "ENOENT" } });
  assert.deepEqual(reviewModels(missing, "rail").models, [HELIUM, HYDROGEN, FLASH, OPUS]);
  assert.equal(`${OPUS_BASE}-high`, OPUS);
  const newer = [...LISTED, "claude-opus-6-high", "claude-opus-5-10-high", "claude-opus-6-medium"];
  assert.equal(opusModel(newer), "claude-opus-6-high");
  assert.equal(opusModel(LISTED.filter((id) => !id.includes("opus"))), null);
  assert.deepEqual(asks("rail", AGY_MODELS.replace(/^claude-opus.*\n/gm, "")), [HELIUM, HYDROGEN, FLASH]);
});

test("newerFirst orders versions number by number, newest first, with no locale", () => {
  assert.deepEqual(["3.8", "10", "4", "4.5", "9"].sort(newerFirst), ["10", "9", "4.5", "4", "3.8"]);
  assert.deepEqual(["5-5", "6", "5-10", "5"].sort(newerFirst), ["6", "5-10", "5-5", "5"]);
  assert.equal(newerFirst("4", "4"), 0);
  assert.deepEqual(["", "4", "0"].sort(newerFirst), ["4", "0", ""], "no version is older than any");
  assert.deepEqual([newerFirst(undefined, "4") > 0, newerFirst("4", undefined) < 0], [true, true]);
  assert.equal(newerFirst(undefined, undefined), 0);
  assert.ok(!/\.localeCompare\(/.test(readFileSync(new URL("./agy.mjs", import.meta.url), "utf8")));
});
