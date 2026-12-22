import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DEEP_PATHS,
  RESUME_TIMEOUT,
  TIMEOUT,
  askModel,
  buildPrompt,
  diffStats,
  modelName,
  parseReply,
  pickDepth,
} from "./agy.mjs";

// Sample ids, as agy names them. Which models a review asks is tested in agy-models.test.mjs; these stand for any
// model a quota file or an old report may still name.
const FLASH = "gemini-3.8-flash-high";
const ARGON = "gemini-4-argon-high";
const OPUS = "claude-opus-5-5-high";
const SONNET = "claude-sonnet-5-5-high";

// The message agy actually returned when the Argon quota ran out (2026-10-16).
const QUOTA =
  "Individual quota reached. Please upgrade your subscription to increase your limits. Resets in 151h45m8s.";

const reply = (json, status = 0) => ({ status, stdout: JSON.stringify(json), stderr: "" });

test("a model's name is read from its id", () => {
  assert.equal(modelName("gemini-4-hydrogen-high"), "Gemini 4 Hydrogen (high)");
  assert.equal(modelName("gemini-helium-high"), "Gemini Helium (high)", "an id with no version");
  assert.equal(modelName(FLASH), "Gemini 3.8 Flash (high)");
  assert.equal(modelName(ARGON), "Gemini 4 Argon (high)");
  assert.equal(modelName(SONNET), "Claude Sonnet 5.5 (high)");
  assert.equal(modelName("a"), "a");
});

test("specs get a deep review and whole-repo audits a standard one", () => {
  assert.equal(pickDepth({ kind: "spec" }).depth, "deep");
  assert.equal(pickDepth({ kind: "repo" }).depth, "standard");
});

test("a change touching a high-risk path gets a deep review, and the reason names the file", () => {
  const pick = pickDepth({ kind: "change", files: ["README.md", "packages/engine/src/apply.ts"], lines: 4 }, [
    "packages/engine/",
  ]);
  assert.deepEqual(pick, { depth: "deep", why: "it touches packages/engine/src/apply.ts" });
});

test("a small change to a file under each high-risk path the workflow names gets a deep review", () => {
  const named = {
    "packages/engine/": "packages/engine/src/apply.ts",
    "packages/host/": "packages/host/src/MatchHost.ts",
    "packages/server/": "packages/server/src/submit.ts",
    "docs/architecture.md": "docs/architecture.md",
    "tools/gates/": "tools/gates/boundary.mjs",
    "tools/hooks/": "tools/hooks/quick-check.mjs",
  };
  assert.deepEqual([...DEEP_PATHS].sort(), Object.keys(named).sort());
  for (const file of Object.values(named))
    assert.deepEqual(pickDepth({ kind: "change", files: [file], lines: 1 }), {
      depth: "deep",
      why: `it touches ${file}`,
    });
  assert.equal(pickDepth({ kind: "change", files: ["packages/app/src/App.tsx"], lines: 1 }).depth, "standard");
});

test("depth comes from paths alone: a large change off the high-risk paths is a standard review", () => {
  assert.deepEqual(pickDepth({ kind: "change", files: ["docs/a.md"], lines: 5000 }, ["packages/engine/"]), {
    depth: "standard",
    why: "it changes 5000 lines and touches none of the high-risk paths",
  });
});

test("a diff's stats are its files and its added and removed lines, not its headers", () => {
  const diff = [
    "diff --git a/packages/engine/src/a.ts b/packages/engine/src/a.ts",
    "--- a/packages/engine/src/a.ts",
    "+++ b/packages/engine/src/a.ts",
    "@@ -1,2 +1,2 @@",
    "-old",
    "+new",
    " same",
    "diff --git a/docs/new.md b/docs/new.md",
    "new file mode 100644",
    "--- /dev/null",
    "+++ b/docs/new.md",
    "+one",
    "",
  ].join("\n");
  assert.deepEqual(diffStats(diff), { files: ["packages/engine/src/a.ts", "docs/new.md"], lines: 3 });
});

test("every prompt starts by telling the model it can run no command, not even git", () => {
  // agy's settings allow only an exact `git status` (24 Oct 2026); the prompt used to promise four git commands.
  const prompt = buildPrompt("Audit the repo.");
  assert.match(prompt, /^You are running headless/);
  assert.match(prompt, /cannot run any command, not even git/);
  assert.match(prompt, /blocked/);
  assert.match(prompt, /Audit the repo\.$/);
});

test("every prompt gives the model the time limit and a reading budget, so it answers before being cut off", () => {
  // On 2026-10-16 Flash read ~30 files at ~20 seconds each during one PR audit and ran out of time unanswered.
  const prompt = buildPrompt("Audit this pull request.");
  assert.equal(TIMEOUT, "10m");
  assert.match(prompt, /You have 10m in total/);
  assert.match(prompt, /at most 15 other files/);
  assert.match(prompt, /thrown away/);
});

test("when there is material, the prompt says where to read it", () => {
  assert.match(
    buildPrompt("Audit this spec.", "C:/tmp/material.md"),
    /Audit this spec\.\nThe material is in C:\/tmp\/material\.md\. Read all of it/,
  );
});

test("a successful reply gives back the model's answer, trimmed", () => {
  assert.equal(parseReply(reply({ status: "SUCCESS", response: "No findings.\n" })), "No findings.");
});

test("agy's own error, such as running out of quota, is passed on word for word", () => {
  assert.throws(() => parseReply(reply({ status: "ERROR", error: QUOTA })), { message: QUOTA });
});

test("an empty answer after a blocked command says so plainly", () => {
  // What agy returned when Flash tried a shell command during the weekly audit (2026-10-16).
  const r = reply({
    status: "SUCCESS",
    response: "",
    denied_actions: [{ action: "command", display_name: "RunCommand" }],
  });
  assert.throws(() => parseReply(r), {
    message: "the model gave no answer after trying something it is not allowed to do (RunCommand)",
  });
});

// The reply agy gave on 2026-10-28 when a model ran a command: success, no answer, the refusal named.
const REFUSED = {
  conversation_id: "c-1",
  status: "SUCCESS",
  response: "",
  denied_actions: [{ action: "command", display_name: "RunCommand" }],
};
const runs = (...replies) => {
  const asked = [];
  const run = (args) => {
    asked.push(args);
    return reply(replies[asked.length - 1]);
  };
  return { run, asked };
};

test("a run cut off for a refused command is resumed once, in the same conversation, for its answer", () => {
  // On 2026-10-28 Opus ended a rail audit on `echo blocked`, after reading all of the material.
  const { run, asked } = runs(REFUSED, { status: "SUCCESS", response: "LOOSENS: no\n" });
  assert.equal(askModel(run, "Audit this.", OPUS, ["--add-dir", "C:/tmp"]), "LOOSENS: no");
  assert.deepEqual(asked[0], [
    "-p",
    "Audit this.",
    "--output-format",
    "json",
    "--model",
    OPUS,
    "--print-timeout",
    "10m",
    "--add-dir",
    "C:/tmp",
  ]);
  assert.deepEqual(asked[1].slice(-4), ["--add-dir", "C:/tmp", "--conversation", "c-1"]);
  assert.match(asked[1][1], /^Your command was refused/);
});

test("a resumed run that tries a command again is passed on, and no other failure is resumed", () => {
  const twice = runs(REFUSED, REFUSED, REFUSED);
  assert.throws(() => askModel(twice.run, "Audit this.", OPUS), /not allowed to do \(RunCommand\)/);
  assert.equal(twice.asked.length, 2);
  const quota = runs({ status: "ERROR", error: QUOTA });
  assert.throws(() => askModel(quota.run, "Audit this.", OPUS), { message: QUOTA });
  assert.equal(quota.asked.length, 1);
});

// The reply agy 1.5.1 gave on 2026-11-05 when --print-timeout cut a turn off (it also exits 3).
const LATE = {
  conversation_id: "c-2",
  status: "ERROR",
  response: "",
  error: "print timeout after 10m0s with the turn still in progress; the response is partial",
  finished_reason: "print_timeout",
};

test("a run that ran out of time is resumed once, told to answer from what it read, on the shorter limit", () => {
  const { run, asked } = runs(LATE, { status: "SUCCESS", response: "No findings.\n" });
  assert.equal(askModel(run, "Review this.", FLASH, ["--add-dir", "C:/tmp"]), "No findings.");
  assert.match(asked[1][1], /^Your time is up: read nothing more/);
  assert.deepEqual(asked[1].slice(-6), [
    "--print-timeout",
    RESUME_TIMEOUT,
    "--add-dir",
    "C:/tmp",
    "--conversation",
    "c-2",
  ]);
});

test("a resumed run that runs out of time too is passed on, so the next model is asked", () => {
  const twice = runs(LATE, { ...LATE, error: "print timeout after 6m0s with the turn still in progress" });
  assert.throws(() => askModel(twice.run, "Review this.", FLASH), {
    message: "the model ran out of time (6m0s) before finishing its answer",
  });
  assert.equal(twice.asked.length, 2);
});

test("a run cut off by the time limit is reported as unfinished, even if it printed part of an answer", () => {
  // agy's note when the weekly audit on Flash ran past --print-timeout (2026-10-16).
  const stderr = "[agy] print timeout after 10m0s with turn in progress; returning partial output\n";
  for (const response of ["", "Partial notes so far"]) {
    const r = { status: 0, stdout: JSON.stringify({ status: "SUCCESS", response }), stderr };
    assert.throws(() => parseReply(r), { message: "the model ran out of time (10m0s) before finishing its answer" });
  }
});

test("an empty answer with no reason is still reported", () => {
  assert.throws(() => parseReply(reply({ status: "SUCCESS", response: "" })), {
    message: "the model gave no answer (agy status SUCCESS)",
  });
});

test("when agy is missing or prints something that is not JSON, the reason is reported", () => {
  assert.throws(() => parseReply({ error: { code: "ENOENT" } }), {
    message: "agy is not installed, and GEMINI_API_KEY is not set for the Gemini API",
  });
  assert.throws(() => parseReply({ status: 1, stdout: "", stderr: "sign in first\nmore detail" }), {
    message: "agy exited 1: sign in first",
  });
});

test("a renamed file's stats name both paths, so a move out of a high-risk path still counts", () => {
  const diff = "diff --git a/packages/engine/src/a.ts b/docs/a.ts\nrename from x\n";
  assert.deepEqual(diffStats(diff).files, ["packages/engine/src/a.ts", "docs/a.ts"]);
  assert.equal(pickDepth({ kind: "change", ...diffStats(diff) }).depth, "deep");
});
