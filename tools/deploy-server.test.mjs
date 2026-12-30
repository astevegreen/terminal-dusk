// deploy-server.mjs deploys the online server by hand. None of these tests reaches a project: git, the bundler and the
// Supabase CLI are fakes that keep the order they were called in.
import { test } from "node:test";
import assert from "node:assert/strict";
import { main, parseArgs } from "./deploy-server.mjs";

const REF = "abcdefghijklmnopqrst";
const PUSH = `db push --remote=${REF} --skip-vault`;
const FUNCTIONS = `functions deploy seek submit --remote=${REF} --use-api`;

/** Runs the tool; `fails` is the CLI command (its start) that fails. */
async function deploy(argv, { unsaved = "", fails = null, bundle = async () => ({ seek: "", submit: "" }) } = {}) {
  const steps = [];
  const out = [];
  const err = [];
  const exit = await main(argv, {
    git: (args) => (args[0] === "status" ? unsaved : "abc1234 A change\n"),
    bundle: () => {
      steps.push("bundle");
      return bundle();
    },
    supabase: (args) => {
      steps.push(args.join(" "));
      return fails !== null && args.join(" ").startsWith(fails) ? 1 : 0;
    },
    out: (line) => out.push(line),
    err: (line) => err.push(line),
  });
  return { exit, steps, out, err };
}

test("without --deploy it only lists the waiting migrations", async () => {
  const { exit, steps, out } = await deploy(["--project", REF]);
  assert.equal(exit, 0);
  assert.deepEqual(steps, ["bundle", `${PUSH} --dry-run`]);
  assert.match(out[0], new RegExp(`^Project: ${REF} `));
  assert.match(out.at(-1), /Nothing was changed/);
});

test("--deploy builds the functions, then sends the migrations, then the functions, and says what is next", async () => {
  const { exit, steps, out } = await deploy(["--project", REF, "--deploy"]);
  assert.equal(exit, 0);
  assert.deepEqual(steps, ["bundle", `${PUSH} --yes`, FUNCTIONS]);
  assert.match(out[0], new RegExp(`^Project: ${REF} `));
  assert.match(out[1], /abc1234/);
  assert.match(out.at(-1), /No match was ended.*end-old-matches\.mjs.*deploy the app/s);
});

test("a checkout with unsaved changes is refused before anything is built or sent", async () => {
  const { exit, steps, err } = await deploy(["--project", REF, "--deploy"], { unsaved: "?? packages/x.sql\n" });
  assert.equal(exit, 1);
  assert.deepEqual(steps, []);
  assert.match(err[0], /not committed.*packages\/x\.sql/s);
});

test("functions that do not build stop the deploy before the database is touched", async () => {
  const seen = [];
  const world = {
    git: () => "",
    bundle: () => Promise.reject(new Error("no build")),
    supabase: (args) => seen.push(args),
    out: () => {},
    err: () => {},
  };
  await assert.rejects(main(["--project", REF, "--deploy"], world), /no build/);
  assert.deepEqual(seen, []);
});

test("failed migrations keep the functions back", async () => {
  const { exit, steps, err } = await deploy(["--project", REF, "--deploy"], { fails: "db push" });
  assert.equal(exit, 1);
  assert.deepEqual(steps, ["bundle", `${PUSH} --yes`]);
  assert.match(err[0], /functions were not deployed/);
});

test("a failed function deploy says the migrations are in", async () => {
  const { exit, err } = await deploy(["--project", REF, "--deploy"], { fails: "functions" });
  assert.equal(exit, 1);
  assert.match(err[0], /migrations are in/);
});

test("an unreadable project is not reported as nothing waiting", async () => {
  const { exit, err } = await deploy(["--project", REF], { fails: "db push" });
  assert.equal(exit, 1);
  assert.match(err[0], /could not be read.*Nothing was changed.*supabase login/);
});

test("the project must be named by its ref, and nothing runs without one", async () => {
  for (const argv of [
    [],
    ["--deploy"],
    ["--project"],
    ["--project", "--deploy"],
    ["--project", "terminal-dusk-test"],
    ["--project", `${REF};x`],
    ["--project", REF, "--project", REF],
    ["--project", REF, "--force"],
  ]) {
    const { exit, steps, err } = await deploy(argv);
    assert.equal(exit, 1, argv.join(" "));
    assert.deepEqual(steps, []);
    assert.match(err[0], /Usage/);
  }
  assert.deepEqual(parseArgs(["--deploy", "--project", REF]), { project: REF, deploy: true });
});
