// The CI workflow's shape that merges depend on (owner's policy, 28 Oct 2026): the required "gate" job passes only
// when every other Linux job passed, so e2e, the database and the dependency check gate merges without a ruleset
// change; and a green nightly run closes the failure issue. Read as text: the repo has no YAML parser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { selectStages } from "./gate.mjs";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const read = (file) => readFileSync(path.join(ROOT, ".github", "workflows", file), "utf8");

// Each job's id and its text, from the lines under `jobs:` indented by two spaces.
function jobs(yaml) {
  const out = new Map();
  let current = null;
  for (const line of yaml.slice(yaml.indexOf("\njobs:")).split(/\r?\n/).slice(2)) {
    const m = /^ {2}([\w-]+):\s*$/.exec(line);
    if (m) out.set((current = m[1]), "");
    else if (current) out.set(current, `${out.get(current)}${line}\n`);
  }
  return out;
}

test("the required gate job needs every other job but the Windows one, and fails unless each succeeded", () => {
  const ci = jobs(read("ci.yml"));
  const gate = ci.get("gate");
  assert.ok(gate, "ci.yml has no gate job, which the ruleset requires");
  const needs = /needs: \[([^\]]*)\]/.exec(gate)?.[1].split(",").map((s) => s.trim());
  const others = [...ci.keys()].filter((j) => !["gate", "tools-windows"].includes(j));
  assert.deepEqual(needs?.sort(), others.sort());
  assert.ok(others.includes("e2e") && others.includes("db") && others.includes("deps"), others.join(", "));
  assert.match(gate, /if: \$\{\{ !cancelled\(\) \}\}/, "without it a failed need skips gate, and a skipped check passes");
  assert.match(gate, /select\(\.value\.result != "success"\)/);
  assert.match(gate, /exit 1/);
  // A skipped job passes only when the changes job itself passed and said docs-only, and never the changes job.
  assert.match(
    gate,
    /if \.changes\.result == "success" and \.changes\.outputs\["docs-only"\] == "true" then "true" else "false" end/,
  );
  assert.match(gate, /select\(\(\$docs == "true" and \.key != "changes" and \.value\.result == "skipped"\) \| not\)/);
});

// The only job-level `if:` a heavy job may have: the docs-only skip, which "gate" accepts only on a docs-only change.
const DOCS_SKIP = /^ {4}needs: changes\n {4}if: needs\.changes\.outputs\.docs-only != 'true'\n/m;
const jobIfs = (job) => job.match(/^ {4}if:.*$/gm) ?? [];

test("on a docs-only pull request the heavy jobs skip, and every other change runs them all", () => {
  const ci = jobs(read("ci.yml"));
  for (const id of ["checks", "test-count", "fuzz", "e2e", "db", "deps"]) {
    assert.match(ci.get(id), DOCS_SKIP, `${id} doesn't skip on docs-only`);
    assert.equal(jobIfs(ci.get(id)).length, 1, `${id} has another job-level if:`);
  }
  // tools-windows is a required check of its own: it skips on docs-only (a skipped job passes), but runs when the
  // changes job failed, so a broken changes job can't skip it.
  assert.match(
    ci.get("tools-windows"),
    /^ {4}needs: changes\n {4}if: \$\{\{ !cancelled\(\) && needs\.changes\.outputs\.docs-only != 'true' \}\}\n/m,
  );
  const changes = ci.get("changes");
  assert.equal(jobIfs(changes).length, 0, "the changes job itself is conditional");
  assert.match(changes, /docs-only: \$\{\{ steps\.docs\.outputs\.docs-only \}\}/);
  // A push to main is never docs-only; a pull request asks the script, unless it changes the script or what it reads.
  assert.match(changes, /docs=false\n\s+if \[ "\$GITHUB_EVENT_NAME" = "pull_request" \]; then\n\s+docs=\$\(node tools\/gates\/docs-only\.mjs --base "\$BASE_SHA"\)\n/);
  assert.match(changes, /\n {12}changed=\$\(git diff --no-renames --name-only "\$BASE_SHA" HEAD\)\n/);
  assert.match(changes, /if grep -qx 'tools\/gates\/docs-only\\\.mjs' <<< "\$changed"; then docs=false; fi/);
  assert.match(changes, /echo "docs-only=\$docs" >> "\$GITHUB_OUTPUT"/);
});

// A job's steps, each as its text from its `      - ` line to the next.
const steps = (job) => job.split(/^(?= {6}- )/m).slice(1);
const name = (step) => /name: (.*)/.exec(step)?.[1].trim() ?? step.split("\n")[0].trim();

test("main's CI runs never cancel each other; a pull request's newer push cancels its older run", () => {
  const top = read("ci.yml").replaceAll("\r", "").split("\njobs:")[0];
  // In a group main's pushes share, GitHub also cancels a waiting run: each push needs a group of its own.
  assert.match(top, /\n {2}group: ci-\$\{\{ github\.event_name == 'pull_request' && github\.ref \|\| github\.run_id \}\}\n/);
  assert.match(top, /\n {2}cancel-in-progress: \$\{\{ github\.event_name == 'pull_request' \}\}(\n|$)/);
});

test("a stale preview run can't cancel the newest one's deploy: only a run for main's current commit joins its group", () => {
  const yaml = read("preview.yml").replaceAll("\r", "");
  assert.doesNotMatch(yaml, /^concurrency:/m, "a group on the whole workflow is joined before the check runs");
  const { current, deploy } = Object.fromEntries(jobs(yaml));
  assert.doesNotMatch(current, /concurrency:|secrets\./);
  // Only a green push run on this repository's own main, or a run by hand, gets as far as the deploy. Both jobs say so.
  const trusted =
    "github.event_name == 'workflow_dispatch' || (github.event.workflow_run.conclusion == 'success' && " +
    "github.event.workflow_run.event == 'push' && github.event.workflow_run.head_repository.full_name == github.repository)";
  const condition = (job) => /^ {4}if: >-\n((?: {6}.*\n)+)/m.exec(job)?.[1].trim().replace(/\s+/g, " ");
  assert.equal(condition(current), trusted);
  assert.equal(condition(deploy), `needs.current.outputs.deploy == 'true' && (${trusted})`);
  assert.match(current, /^ {6}deploy: \$\{\{ steps\.current\.outputs\.deploy \}\}\n/m);
  assert.match(deploy, /^ {4}needs: current\n/m);
  assert.match(deploy, /^ {6}group: preview-\$\{\{ needs\.current\.outputs\.deploy == 'true' && 'main' \|\| github\.run_id \}\}\n/m);
  assert.match(deploy, /^ {6}cancel-in-progress: true\n/m);
  // Main can move between the two jobs, so both check the commit they checked out, deploy before its install.
  const check =
    /if \[ -n "\$CI_SHA" \] && \[ "\$\(git rev-parse HEAD\)" != "\$CI_SHA" \]; then\n.*\n +echo "deploy=false" >> "\$GITHUB_OUTPUT"\n +else\n +echo "deploy=true" >> "\$GITHUB_OUTPUT"\n +fi\n/;
  for (const job of [current, deploy]) {
    assert.match(job, check);
    assert.match(job, /^ {10}CI_SHA: \$\{\{ github\.event\.workflow_run\.head_sha \}\}\n/m);
  }
  assert.ok(deploy.search(check) < deploy.indexOf("pnpm install"));
});

test("the gate, the test count and the full fuzz run in parallel, each its own job", () => {
  const ci = jobs(read("ci.yml"));
  const where = (pattern) => [...ci].filter(([, text]) => pattern.test(text)).map(([id]) => id);
  const homes = [/run: pnpm verify\r?\n/, /tools\/gates\/test-count\.mjs --compare/, /node tools\/gates\/suites\.mjs fuzz --games/].map(where);
  for (const home of homes) assert.equal(home.length, 1, `in ${home.length} jobs`);
  assert.equal(new Set(homes.flat()).size, 3, `one job holds two of them: ${homes.flat().join(", ")}`);
});

test("the fuzz plays 10,000 games on main and sizes a pull request's run by what it changed", () => {
  const [id, job] = [...jobs(read("ci.yml"))].find(([, text]) => /suites\.mjs fuzz --games/.test(text));
  assert.equal(jobIfs(job).length, 1, `${id} has a job-level if: besides the docs-only skip`);
  assert.match(job, DOCS_SKIP);
  assert.match(steps(job)[0], /fetch-depth: 0/, `${id}: the base commit is not checked out`);
  const run = steps(job).find((s) => /suites\.mjs fuzz --games/.test(s));
  assert.match(
    run,
    /if \[ "\$GITHUB_EVENT_NAME" = "pull_request" \]; then\n\s+games=\$\(node tools\/gates\/fuzz-games\.mjs --base "\$BASE_SHA"\)\n(?:\s+(?:[#i]|changed=).*\n)*\s+else\n\s+games=\$\(node tools\/gates\/fuzz-games\.mjs --all\)/,
  );
  assert.match(run, /BASE_SHA: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/);
  // A change to the sizing script plays the full run whatever the changed script says.
  // The diff is its own command (a failed one stops the step), keeps renames apart, and feeds grep by here-string, not a pipe.
  assert.match(run, /changed=\$\(git diff --no-renames --name-only "\$BASE_SHA" HEAD\)/);
  assert.match(run, /grep -qx 'tools\/gates\/fuzz-games\\\.mjs' <<< "\$changed"; then games=10000; fi/);
  assert.match(run, /--games "\$games"/);
  assert.match(read("nightly.yml"), /run: pnpm fuzz\r?\n/, "nightly plays the full 10,000");
});

test("the test count fails closed: its job runs on every event, and the compare runs on every pull request", () => {
  const ci = jobs(read("ci.yml"));
  const [id, job] = [...ci].find(([, text]) => /test-count\.mjs --compare/.test(text));
  // A job skipped by a job-level `if:` counts as passing, so its only one is the docs-only skip that "gate" checks.
  assert.equal(jobIfs(job).length, 1, `${id} has a job-level if: besides the docs-only skip`);
  assert.match(job, DOCS_SKIP);
  const count = steps(job).find((s) => /test-count\.mjs --compare/.test(s));
  assert.match(count, /if: github\.event_name == 'pull_request'\n/, "the compare is skipped on no pull request");
  // The compare's last lines run whether or not the base counts came from main's run.
  assert.match(count, /\n {10}fi\n {10}unchanged\n {10}node tools\/gates\/test-count\.mjs --compare "\$counts"/);
});

test("base counts come from main's own push run, never a cache a pull request could write, and else from the base", () => {
  const [id, job] = [...jobs(read("ci.yml"))].find(([, text]) => /test-count\.mjs --compare/.test(text));
  const all = steps(job);
  // A pull request's run reads its own cache scope first, so one commit could save the counts a later one reads.
  assert.doesNotMatch(job, /actions\/cache/, `${id} reads counts from the Actions cache`);
  // Read from a run a push to main made, for the base commit itself.
  const held = all.find((s) => name(s) === "Who labelled held");
  assert.match(held, /gh run list --repo "\$GITHUB_REPOSITORY" --workflow ci\.yml --branch main --event push --commit "\$BASE_SHA"/);
  assert.match(held, /select\(\.headSha == \\"\$BASE_SHA\\" and \.event == \\"push\\"\)/);
  assert.match(held, /gh run download "\$run" --repo "\$GITHUB_REPOSITORY" --name test-counts --dir "\$RUNNER_TEMP\/main-counts"/);
  assert.match(job, /\n {6}actions: read\n/);
  // Written only by a push: its count may fail without failing main, and the upload only follows a good count.
  const mainCount = all.find((s) => /id: main-counts/.test(s));
  assert.match(mainCount, /if: github\.event_name == 'push'\n/);
  assert.match(mainCount, /continue-on-error: true\n/);
  assert.match(mainCount, /run: node tools\/gates\/test-count\.mjs --save "\$RUNNER_TEMP\/test-counts\.json"/);
  const upload = all.filter((s) => /uses: actions\/upload-artifact@/.test(s));
  assert.equal(upload.length, 1);
  assert.match(upload[0], /if: github\.event_name == 'push' && steps\.main-counts\.outcome == 'success'\n/);
  assert.match(upload[0], /continue-on-error: true\n/);
  assert.match(upload[0], /name: test-counts\n/);
  assert.match(upload[0], /path: \$\{\{ runner\.temp \}\}\/test-counts\.json\n/);
  // Without main's counts, or when the pull request changes the counting code, it counts the base as before.
  const count = all.find((s) => /test-count\.mjs --compare/.test(s));
  assert.match(count, /main="\$RUNNER_TEMP\/main-counts\/test-counts\.json"/);
  // The diff is its own command, so a failed diff stops the step instead of reading as "unchanged".
  assert.match(count, /\n {10}changed=\$\(git diff --name-only "\$BASE_SHA" HEAD\)\n/);
  assert.match(
    count,
    /if \[ -s "\$main" \] && ! grep -qE '\^tools\/gates\/\(test-count\|count-reporter\)\\.mjs\$' <<< "\$changed"; then\n/,
  );
  assert.match(
    count,
    /else\n\s+git worktree add --detach "\$RUNNER_TEMP\/base" "\$BASE_SHA"\n\s+pnpm --dir "\$RUNNER_TEMP\/base" install --frozen-lockfile\n\s+unchanged\n\s+node tools\/gates\/test-count\.mjs --root "\$RUNNER_TEMP\/base" --save "\$counts"\n\s+fi/,
  );
});

test("the GitHub token is in one step, Who labelled held, before anything in its job installs packages", () => {
  const ci = jobs(read("ci.yml"));
  const holders = [...ci].flatMap(([id, job]) => steps(job).map((s) => [id, s])).filter(([, s]) => /GH_TOKEN/.test(s));
  assert.deepEqual(
    holders.map(([, s]) => name(s)),
    ["Who labelled held"],
  );
  const [id] = holders[0];
  const order = steps(ci.get(id));
  const held = order.findIndex((s) => /GH_TOKEN/.test(s));
  const firstInstall = order.findIndex((s) => /pnpm (--dir \S+ )?install/.test(s));
  assert.ok(firstInstall > held, `${id}: step ${firstInstall} installs before the token step ${held}`);
  assert.match(order[0], /persist-credentials: false/, `${id} leaves the token in .git/config`);
});

test("the test count has what it reads: the base commit in its checkout, and the label history in its own job", () => {
  const [id, job] = [...jobs(read("ci.yml"))].find(([, text]) => /test-count\.mjs --compare/.test(text));
  // `git worktree add "$BASE_SHA"` needs the whole history, not the one-commit default.
  assert.match(steps(job)[0], /fetch-depth: 0/, `${id}: the base commit is not checked out`);
  // Jobs don't share $RUNNER_TEMP, so the events file is written in the job that reads it.
  const events = /--held-events "(\$RUNNER_TEMP\/[^"]+)"/.exec(job)?.[1];
  assert.ok(events, `${id}: the compare step reads no label history`);
  assert.ok(job.includes(`> "${events}"`), `${id}: nothing in the job writes ${events}`);
});

test("the held-label history and the counting code are fingerprinted before the install and checked before each count", () => {
  const [, job] = [...jobs(read("ci.yml"))].find(([, text]) => /test-count\.mjs --compare/.test(text));
  const all = steps(job);
  const fetched = all.findIndex((s) => /pr-events\.ndjson"\n/.test(s) && /sha256sum/.test(s));
  const install = all.findIndex((s) => name(s) === "Install");
  const compare = all.findIndex((s) => /test-count\.mjs --compare/.test(s));
  assert.ok(fetched >= 0 && fetched < install && install < compare, "fetch, then install, then compare");
  // Both fingerprints are outputs of the token step, which no later step can change.
  const held = all[fetched];
  assert.match(held, /\n {8}id: held\n/);
  assert.match(held, /echo "events-sha256=\$\(sha256sum "\$RUNNER_TEMP\/pr-events\.ndjson" \| cut -d' ' -f1\)" >> "\$GITHUB_OUTPUT"/);
  assert.match(
    held,
    /echo "code-sha256=\$\(\/usr\/bin\/sha256sum tools\/gates\/test-count\.mjs tools\/gates\/count-reporter\.mjs \| \/usr\/bin\/sha256sum \| cut -c1-64\)" >> "\$GITHUB_OUTPUT"/,
  );
  const check = all[compare];
  assert.match(check, /\n {10}EVENTS_SHA256: \$\{\{ steps\.held\.outputs\.events-sha256 \}\}\n/);
  assert.match(check, /\n {10}CODE_SHA256: \$\{\{ steps\.held\.outputs\.code-sha256 \}\}\n/);
  // By full path: a folder an install script put on the PATH can't supply a fake sha256sum.
  assert.ok(check.includes('| /usr/bin/sha256sum -c - ||'), "the events are not checked with /usr/bin/sha256sum -c");
  assert.doesNotMatch(check, /(?<!\/usr\/bin\/)sha256sum/, "a sha256sum found on the PATH");
  assert.match(
    check,
    /code=\$\(\/usr\/bin\/sha256sum tools\/gates\/test-count\.mjs tools\/gates\/count-reporter\.mjs \| \/usr\/bin\/sha256sum\)\n\s+if \[ "\$\{code%% \*\}" != "\$CODE_SHA256" \]; then .*exit 1; fi\n/,
  );
  // Checked again right before every count: the base's own install runs inside this step.
  const lines = check.split("\n").map((l) => l.trim());
  const counts = lines.flatMap((l, i) => (l.startsWith("node tools/gates/test-count.mjs") ? [i] : []));
  assert.equal(counts.length, 2);
  for (const i of counts) assert.equal(lines[i - 1], "unchanged", `no check before: ${lines[i]}`);
});

test("the Actions cache holds only the Playwright browser, never anything a check reads to pass or fail", () => {
  const files = readdirSync(path.join(ROOT, ".github", "workflows")).filter((f) => /\.ya?ml$/.test(f));
  assert.ok(files.includes("ci.yml"));
  for (const file of files) {
    for (const [id, job] of jobs(read(file))) {
      // setup-node's own `cache:` input writes the Actions cache too.
      assert.doesNotMatch(job, /^ *cache:/m, `${file} ${id} caches through setup-node`);
      for (const step of steps(job).filter((s) => /uses: actions\/cache(\/\w+)?@/.test(s))) {
        assert.equal(`${file} ${id} ${/path: (.*)/.exec(step)?.[1]}`, "ci.yml e2e ~/.cache/ms-playwright");
      }
    }
  }
  assert.match(jobs(read("ci.yml")).get("e2e"), /# .*never cache anything a check reads/i);
});

test("the e2e job caches the Playwright browser by version, and installs apt's libraries apart, tried twice", () => {
  const e2e = jobs(read("ci.yml")).get("e2e");
  assert.match(e2e, /uses: actions\/cache@[0-9a-f]{40} /);
  assert.match(e2e, /path: ~\/\.cache\/ms-playwright/);
  assert.match(e2e, /key: playwright-\$\{\{ runner\.os \}\}-\$\{\{ steps\.playwright\.outputs\.version \}\}/);
  const all = steps(e2e);
  const libs = all.find((s) => name(s) === "Install Chromium's system libraries");
  assert.ok(libs, "no step of its own for the system libraries");
  assert.match(libs, /\n {8}timeout-minutes: \d+\n/);
  // Each try is cut off on its own, so a hung apt leaves time for the second.
  assert.match(
    libs,
    /for attempt in 1 2; do\n\s+if timeout \d+ pnpm --filter @terminal-dusk\/app exec playwright install-deps chromium; then exit 0; fi\n.*\n\s+done\n\s+exit 1\n/,
  );
  const browser = all.find((s) => name(s) === "Install Chromium");
  assert.match(browser, /\n {8}timeout-minutes: \d+\n/);
  assert.match(browser, /run: pnpm --filter @terminal-dusk\/app exec playwright install chromium\n/);
  const tests = all.findIndex((s) => /test:e2e/.test(s));
  assert.ok(all.indexOf(libs) < all.indexOf(browser) && all.indexOf(browser) < tests, "libraries, browser, tests");
});

test("the database job applies every migration and fails when the stack gave no keys", () => {
  const db = jobs(read("ci.yml")).get("db");
  // The stack's 443xx ports are reserved as the job's first step, before the checkout or the install opens a
  // connection that could take one as its temporary port, and nowhere else.
  assert.match(steps(db)[0], /\n {8}run: sudo sysctl -w net\.ipv4\.ip_local_reserved_ports=44320-44329\n/);
  assert.equal(db.match(/ip_local_reserved_ports/g).length, 1);
  // A port held from before the job can still collide, so a failed start stops what it began and tries once more.
  const retry = /\n( +)if ! pnpm exec supabase start; then\n([^]*?)\n\1fi\n/.exec(db);
  assert.ok(retry, "no second try of supabase start");
  const again = retry[2].split("\n").map((l) => l.trim()).filter((l) => !/^(#|echo |sudo ss |sleep )/.test(l));
  assert.deepEqual(again, ["pnpm exec supabase stop --no-backup || true", "pnpm exec supabase start"]);
  assert.match(db, /pnpm test:migrations/);
  assert.match(db, /pnpm test:stack/);
  assert.match(db, /stack tests would not run"\n\s+exit 1/);
});

test("the dependency job runs the report against the base", () => {
  assert.match(jobs(read("ci.yml")).get("deps"), /node tools\/gates\/deps-report\.mjs --base "\$RUNNER_TEMP\/base"/);
});

test("a green nightly run closes the open failure issue", () => {
  const nightly = read("nightly.yml");
  assert.match(nightly, /- name: Close the failure issue after a green run\n\s+if: success\(\)/);
  assert.match(nightly, /gh issue close "\$number"/);
});

test("the nightly run comments on and closes only the failure issue it opened: anyone can open one of that title", () => {
  const lists = read("nightly.yml").match(/gh issue list.*(?:\\\r?\n.*)*/g) ?? [];
  assert.equal(lists.length, 2, "one list to comment on the issue, one to close it");
  for (const list of lists) assert.match(list, /--author app\/github-actions\b/);
});

test("an e2e failure in CI is retried once with a trace, still fails when only the retry passed, and uploads the report", () => {
  const config = readFileSync(path.join(ROOT, "packages", "app", "playwright.config.ts"), "utf8");
  assert.match(config, /\n {2}retries: process\.env\.CI \? 1 : 0,\n/);
  // Without it a test that fails then passes is "flaky" and the run passes: the retry would hide the failure.
  assert.match(config, /\n {2}failOnFlakyTests: !!process\.env\.CI,\n/);
  assert.match(config, /trace: "on-first-retry"/);
  assert.match(config, /\["html", \{ open: "never" \}\]/);
  const all = steps(jobs(read("ci.yml")).get("e2e"));
  const run = all.findIndex((s) => /test:e2e/.test(s));
  const upload = all.findIndex((s) => /uses: actions\/upload-artifact@/.test(s));
  assert.ok(run >= 0 && upload > run, "the report upload comes after the tests");
  assert.match(all[upload], /if: failure\(\)\n/);
  assert.match(all[upload], /path: packages\/app\/playwright-report\/\n/);
  assert.doesNotMatch(all[run], /continue-on-error/);
});

test("the e2e suite runs as shards that together cover every test file, each reporting its own failures", () => {
  const job = jobs(read("ci.yml")).get("e2e");
  const shards = /\n {8}shard: \[([\d, ]+)\]\n/.exec(job);
  assert.ok(shards, "a shard matrix on the e2e job");
  const list = shards[1].split(",").map((n) => Number(n.trim()));
  // A shard missing from the list would silently skip its part of the test files.
  assert.deepEqual(list, Array.from({ length: list.length }, (_, i) => i + 1));
  assert.match(job, /\n {6}fail-fast: false\n/);
  const run = steps(job).find((s) => /test:e2e/.test(s));
  // Each shard's files come from the time-balanced split (e2e-shards.mjs), for as many shards as the matrix lists.
  assert.match(run, new RegExp(String.raw`files=\$\(node tools/gates/e2e-shards\.mjs --shard "\$SHARD/${list.length}"\)\n`));
  assert.match(run, /pnpm --filter @terminal-dusk\/app test:e2e \$files\n/);
  assert.match(run, /SHARD: \$\{\{ matrix\.shard \}\}/);
  const upload = steps(job).find((s) => /uses: actions\/upload-artifact@/.test(s));
  // Shards uploading under one name would collide and lose a report.
  assert.match(upload, /name: playwright-report-shard-\$\{\{ matrix\.shard \}\}\n/);
});

test("CI's checks job runs pnpm verify, which is the gate over every package with every stage", () => {
  const { scripts } = JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8"));
  assert.equal(scripts.verify, "node tools/gates/gate.mjs --all");
  // gate stays the fast set: only what changed (the night lanes' Stop hook and people by hand call it).
  assert.equal(scripts.gate, "node tools/gates/gate.mjs");
  assert.match(jobs(read("ci.yml")).get("checks"), /run: pnpm verify\r?\n/);
  const stages = selectStages(ROOT, null);
  assert.deepEqual(
    stages.map(([stage]) => stage),
    ["type check", "tests type check", "lint", "tools lint", "boundary check", "skipped tests", "unit and card tests", "tool tests", "content check", "quick fuzz", "golden replays"],
  );
  // Every stage runs, "tools lint" over all of tools/.
  assert.deepEqual(stages.filter(([, command]) => !command).map(([stage]) => stage), [], "verify skips a stage");
});
