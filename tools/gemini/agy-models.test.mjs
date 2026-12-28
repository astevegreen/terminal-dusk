// Which models a review asks: read from `agy models`, Gemini Helium only, and agy's Opus for a rail
// (agy.mjs, LIGHT, HEAVY and ORDERS). The rest of agy.mjs is tested in agy.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  CLAUDE_EFFORT,
  GEMINI_EFFORT,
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

const HELIUM = "gemini-helium-medium";
const OPUS = "claude-opus-5-5-high";
const memory = () => ({ outUntil: () => null, markOut: () => {} });

// From what `agy models` printed on 2026-12-27, with 3.8 Flash and Argon, since retired, as it printed them on
// 2026-11-19.
const AGY_MODELS = [
  "Fetching available models...",
  "gemini-4-neon-high\tGemini 4 Neon (High)",
  "gemini-4-neon-xhigh\tGemini 4 Neon (XHigh)",
  "gemini-4-neon-medium\tGemini 4 Neon (Medium)",
  "gemini-4-argon-medium\tGemini 4 Argon (Medium)",
  "gemini-4-argon-high\tGemini 4 Argon (High)",
  "gemini-4-carbon-high\tGemini Carbon (High)",
  "gemini-4-carbon-medium\tGemini Carbon (Medium)",
  "gemini-helium-high\tGemini Helium (High)",
  "gemini-helium-xhigh\tGemini Helium (XHigh)",
  "gemini-helium-medium\tGemini Helium (Medium)",
  "gemini-helium-low\tGemini Helium (Low)",
  "gemini-4-hydrogen-high\tGemini 4 Hydrogen (High)",
  "gemini-4-hydrogen-xhigh\tGemini 4 Hydrogen (XHigh)",
  "gemini-4-hydrogen-medium\tGemini 4 Hydrogen (Medium)",
  "gemini-4-hydrogen-low\tGemini 4 Hydrogen (Low)",
  "gemini-pro-orchestrator-neon\tOrchestrator (Neon)",
  "gemini-pro-orchestrator\tOrchestrator (Carbon)",
  "gemini-3.8-flash-high\tGemini 3.8 Flash (High)",
  "gemini-3.8-flash-medium\tGemini 3.8 Flash (Medium)",
  "claude-opus-5-5-high\tClaude Opus 5.5 (High)",
  "claude-opus-5-5-medium\tClaude Opus 5.5 (Medium)",
  "claude-sonnet-5-5-high\tClaude Sonnet 5.5 (High)",
  "gpt-oss-120b-medium\tGPT-OSS 120B (Medium)",
  "",
].join("\n");
const LISTED = parseModels(AGY_MODELS);
const agyLists = (stdout) => (args) => {
  assert.deepEqual(args, ["models"]);
  return { status: 0, stdout, stderr: "" };
};

// Owner, 27 Dec 2026: "only use Helium at medium effort and the Claude models at whatever effort it does currently".
test("Gemini reviews at medium effort and agy's Claude at high, whether or not agy lists its models", () => {
  assert.deepEqual([GEMINI_EFFORT, CLAUDE_EFFORT], ["medium", "high"]);
  for (const listed of [null, LISTED]) {
    assert.deepEqual(lightModels(listed), [HELIUM]);
    assert.equal(opusModel(listed), OPUS);
  }
  // Helium at any other effort is not a stand-in for it.
  assert.deepEqual(lightModels(["gemini-helium-low", "gemini-helium-high", "gemini-helium-xhigh"]), []);
});

test("of Gemini's models a review asks only Helium; the others agy lists are neither asked nor named as new", () => {
  assert.equal(LISTED.length, 23);
  assert.deepEqual(LIGHT, ["gemini-helium"]);
  assert.deepEqual(reviewModels(agyLists(AGY_MODELS)), { models: [HELIUM], note: "" });
  for (const never of ["argon", "carbon", "neon", "hydrogen", "flash"]) {
    assert.ok(HEAVY.includes(never), never);
    assert.ok(
      LISTED.some((id) => id.endsWith(`-${never}-medium`)),
      `the sample lists ${never} at medium`,
    );
  }
});

test("a new version of Helium is asked first, with no edit; a new version of a family never asked stays out", () => {
  const newer = [...LISTED, "gemini-5-helium-medium", "gemini-5-helium-high", "gemini-4.5-hydrogen-medium"];
  assert.deepEqual(lightModels(newer), ["gemini-5-helium-medium", HELIUM]);
  assert.deepEqual(unsorted(newer), []);
});

test("LIGHT's order comes before the version, and a family agy no longer lists drops out by itself", () => {
  const light = ["gemini-helium", "gemini-4-hydrogen", "gemini-6-krypton"];
  const listed = ["gemini-10-hydrogen-medium", ...LISTED];
  assert.deepEqual(lightModels(listed, light), [HELIUM, "gemini-10-hydrogen-medium", "gemini-4-hydrogen-medium"]);
});

test("within a family an id with a version is newer than one without, whichever is listed first", () => {
  const versioned = ["gemini-5-helium-medium", "gemini-4.5-helium-medium"];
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
    "gemini-5-xenon-medium",
    "gemini-5-xenon-low",
    "gemini-krypton-medium",
    "gemini-5-carbon-medium",
  ];
  assert.deepEqual(unsorted(listed), ["gemini-5-xenon-medium", "gemini-krypton-medium"]);
  assert.deepEqual(unsorted(LISTED), []);
  // A family of two words is one family: named while unsorted, asked once it is in LIGHT, and not taken for Flash.
  const lite = [...LISTED, "gemini-5-flash-lite-medium"];
  assert.deepEqual(unsorted(lite), ["gemini-5-flash-lite-medium"]);
  assert.deepEqual(lightModels(lite), [HELIUM]);
  const withLite = lightModels(lite, ["gemini-5-flash-lite", ...LIGHT]);
  assert.deepEqual(withLite, ["gemini-5-flash-lite-medium", HELIUM]);
  const { models, note } = reviewModels(agyLists(`${AGY_MODELS}gemini-5-xenon-medium\tGemini 5 Xenon (Medium)\n`));
  assert.deepEqual(models, [HELIUM]);
  assert.match(
    note,
    /^New Gemini model in agy: gemini-5-xenon-medium\. .* add it to LIGHT in tools\/gemini\/agy\.mjs; if not, to HEAVY\.$/,
  );
});

test("when agy cannot list its models, Helium is asked as written, at medium effort", () => {
  const missing = () => ({ error: { code: "ENOENT" } });
  const signedOut = () => ({ status: 1, stdout: "", stderr: "sign in first" });
  for (const run of [missing, signedOut, agyLists("Fetching available models...\n")]) {
    assert.equal(listModels(run), null);
    assert.deepEqual(reviewModels(run), { models: [HELIUM], note: "" });
  }
  // If it has been retired it is then still asked: agy's words for that (2026-11-19) pass the review to the next model.
  const gone = new Error(
    'agy exited 1: error: invalid model selection (--model "gemini-helium-medium" --effort ""): model gemini-helium-medium is not recognized as a known model or custom model in settings',
  );
  const ask = (model) => {
    if (model === HELIUM) throw gone;
    return "ok";
  };
  const result = askFirstAvailable([HELIUM, OPUS], ask, memory(), () => 0);
  assert.equal(result.model, OPUS);
  assert.deepEqual(result.passed, [{ model: HELIUM, why: "is no longer offered by agy" }]);
});

test("when agy lists no Helium at medium effort, the report names what to edit, and Gemini alone cannot review", () => {
  const others =
    "gemini-helium-high\tGemini Helium (High)\ngemini-5-neon-medium\tGemini 5 Neon (Medium)\nclaude-opus-5-5-high\tClaude Opus 5.5 (High)\n";
  const edit =
    /lists none of the Gemini models reviews ask \(gemini-helium\) at medium effort: check LIGHT and GEMINI_EFFORT in tools\/gemini\/agy\.mjs/;
  for (const order of ["deep", "standard", "gemini"])
    assert.throws(() => reviewModels(agyLists(others), order), edit, order);
  const { models, note } = reviewModels(agyLists(others), "rail");
  assert.deepEqual(models, [OPUS]);
  assert.match(note, /^No Gemini model reviews: agy lists none of the Gemini models reviews ask .*\.$/);
  assert.match(note, edit);
  assert.throws(() => reviewModels(agyLists("gemini-5-neon-medium\tGemini 5 Neon (Medium)\n"), "rail"), edit);
});

// Owner, 22 and 27 Dec 2026: Helium reviews, and agy's Opus stands behind it on a rail only.
test("every order asks Helium; only a rail falls back to agy's Opus, and none to Sonnet", () => {
  assert.deepEqual(Object.keys(ORDERS), ["deep", "standard", "rail", "gemini"]);
  const asks = (order, stdout = AGY_MODELS) => reviewModels(agyLists(stdout), order).models;
  for (const order of ["deep", "standard", "gemini"]) assert.deepEqual(asks(order), [HELIUM], order);
  assert.deepEqual(asks("rail"), [HELIUM, OPUS]);
  // With no list, Opus is asked as written; with one, its newest version, and a dropped one is left out.
  const missing = () => ({ error: { code: "ENOENT" } });
  assert.deepEqual(reviewModels(missing, "rail").models, [HELIUM, OPUS]);
  assert.equal(`${OPUS_BASE}-high`, OPUS);
  const newer = [...LISTED, "claude-opus-6-high", "claude-opus-5-10-high", "claude-opus-6-medium"];
  assert.equal(opusModel(newer), "claude-opus-6-high");
  assert.equal(opusModel(LISTED.filter((id) => !id.includes("opus"))), null);
  assert.deepEqual(asks("rail", AGY_MODELS.replace(/^claude-opus.*\n/gm, "")), [HELIUM]);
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
