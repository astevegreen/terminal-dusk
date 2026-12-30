#!/usr/bin/env node
// Deploys the online server to one hosted Supabase project, by hand (docs/workflow.md, "Releasing a rules change"):
// the database migrations, then the server functions. Without --deploy it changes nothing and lists what is waiting.
//
//   node tools/deploy-server.mjs --project <project ref>
//   node tools/deploy-server.mjs --project <project ref> --deploy
//
// Sign in first with `pnpm exec supabase login` (from packages/server). The project is always named here, so whatever
// project the Supabase CLI was last linked to plays no part. It refuses a checkout with unsaved changes, and always
// builds the functions afresh, since a checkout does not refresh their built files. It never ends a match, never sends
// the settings in config.toml (they are the local stack's), and does not deploy the app.
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundleFunctions } from "../packages/server/scripts/bundle-functions.mjs";
import { pnpmCommand, run } from "./lib/run.mjs";
import { stopEnv } from "./stack-stop.mjs";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const USAGE = "Usage: node tools/deploy-server.mjs --project <project ref> [--deploy]";
const PROJECT_REF = /^[a-z]{20}$/;

/** The project and whether to deploy, from the command line. Throws with the usage line when they are not right. */
export function parseArgs(argv) {
  let project;
  let deploy = false;
  for (let at = 0; at < argv.length; at++) {
    if (argv[at] === "--deploy") deploy = true;
    else if (argv[at] === "--project" && project === undefined) project = argv[++at];
    else throw new Error(`Unknown option ${argv[at]}. ${USAGE}`);
  }
  if (!PROJECT_REF.test(project ?? "")) {
    throw new Error(`Name the project by its ref, the 20 small letters in its dashboard address. ${USAGE}`);
  }
  return { project, deploy };
}

/**
 * Runs the deploy and returns the exit code. Everything outside the process is passed in: `git(args)` returns the
 * command's output, `bundle()` builds the functions and `supabase(args)` runs the Supabase CLI and returns its exit code.
 */
export async function main(argv, { git, bundle, supabase, out, err }) {
  let options;
  try {
    options = parseArgs(argv);
  } catch (error) {
    err(error.message);
    return 1;
  }
  const { project, deploy } = options;
  const remote = `--remote=${project}`;
  out(`Project: ${project} (https://${project}.supabase.co)`);

  const unsaved = git(["status", "--porcelain"]).trimEnd();
  if (unsaved !== "") {
    err(`This checkout has changes that are not committed, so nothing was deployed:\n${unsaved}`);
    return 1;
  }
  out(`Commit: ${git(["log", "-1", "--format=%h %s"]).trim()}`);

  // Built before anything is sent, so a function that does not build stops the deploy with the server untouched.
  const names = Object.keys(await bundle()).sort();
  out(`Functions: ${names.length} built (${names.join(", ")}).`);

  // --skip-vault: the project's own secrets are set by hand, never from this checkout.
  const migrations = ["db", "push", remote, "--skip-vault"];
  if (!deploy) {
    out("Migrations waiting:");
    if (supabase([...migrations, "--dry-run"]) !== 0) {
      err(
        "The project's migrations could not be read. Nothing was changed. Without a sign-in the CLI may blame the " +
          "network (IPv6) instead: run `pnpm exec supabase login` from packages/server, then try again.",
      );
      return 1;
    }
    out("Nothing was changed. To deploy, run the same command with --deploy at its end.");
    return 0;
  }

  out("Deploying the migrations.");
  // --yes: --deploy, beside the project's ref, is already the yes the CLI would ask for.
  if (supabase([...migrations, "--yes"]) !== 0) {
    err("The migrations did not all go through, so the functions were not deployed. Fix that, then run this again.");
    return 1;
  }
  out("Deploying the functions.");
  // --use-api: the project builds the upload itself, so Docker need not run on this computer.
  if (supabase(["functions", "deploy", ...names, remote, "--use-api"]) !== 0) {
    err(
      "The migrations are in, but not every function was deployed: some may still be the old ones. Run this again now; " +
        "the migrations already in are skipped.",
    );
    return 1;
  }
  out(
    "Migrations and functions are deployed. No match was ended and the app was not deployed.\n" +
      "Next, now: count the matches on older rules with `node packages/server/scripts/end-old-matches.mjs`, then deploy " +
      'the app (docs/workflow.md, "Releasing a rules change", steps 6 and 7).',
  );
  return 0;
}

function gitOutput(args) {
  // git from PATH, as the gates run it: the owner starts this by hand in their own terminal.
  // eslint-disable-next-line sonarjs/no-os-command-from-path
  const r = spawnSync("git", args, { cwd: ROOT, encoding: "utf8", windowsHide: true }); // NOSONAR (javascript:S4036)
  if (r.error || r.status !== 0) throw new Error(`git ${args[0]} failed, so nothing was deployed.`);
  return r.stdout;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const cwd = path.join(ROOT, "packages", "server");
  process.exitCode = await main(process.argv.slice(2), {
    git: gitOutput,
    bundle: bundleFunctions,
    // The CLI will not read config.toml without the local email hook's secret; stopEnv gives it a made-up one.
    supabase: (args) => run(pnpmCommand(["exec", "supabase", ...args]), { cwd, env: stopEnv(process.env) }),
    out: (line) => console.log(line),
    err: (line) => console.error(line),
  });
}
