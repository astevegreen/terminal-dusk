// `node tools/sprint/queue.mjs <command>`: the sprint's queue rules, asked by the supervisor, the lanes and
// the night shift instead of each applying its own prose copy. Prints one line of JSON:
//   has-work "<session title>" [--started <k>]   {"start": bool, "reason": "…"}; k sessions this run already started
//   next <lane|night> [--fixes-done <k>]   the next job, or null
//   move <n> <state> [--note "…"] [--conflict | --rail | --blocker] [--dry-run]   {"moved": n, "to": state, "ran": [...]}, or {"error", "do"}
//   digest [--dry-run]             {"post", "posted", "reason", "issue", "questions", "fresh"}: the daily Decisions
//                                  digest of design questions (decisions.mjs); posts it when one is due
//   backlog <lane>                 {"ready": n, "target": n, "todo": [backlog IDs with no issue yet]}, for sprint-plan
//   status [--need "…"]... [--write]   {"body": "…", "needsYou": [...], "newNeeds": [...]}; --write puts the body on the sprint log issue
//   env                            {"environment_id": "env_…"}, the computer sessions start on, recorded by
//                                  window start --environment (or a docs/sprint.md **Environment:** line)
//   window [start [hours] [--environment <env_…>] [--dry-run] | ids [--supervisor|--archiver|--wake <id>] | stop | archived]
//                                  {"state", "start", …, "stoppedBy"}; stop records stoppedBy "sprint-stop"
//   wake [--resets-at <epoch s>]   {"wake", "arm", "runOnceAt", "reason"}: where the supervisor's wake goes (wake.mjs)
//   started "<session title>" <trigger id>    records a trigger the supervisor created; sessions [--all] reads them
//   night-shift                    {"active", "building", "reason"}: night-shift tasks still in flight
//   resume - --last-event <ISO>   the end of a run's log on stdin; {"start", "after", "restartAt", "reason"}
//   identity                       {"login", "ok"}: ok unless gh is signed in as the owner (see ownerRefusal)
// The rules are in rules.mjs (and moves.mjs, cue.mjs, usage-limit.mjs); snapshot.mjs loads GitHub's state, all of
// it through the REST API so that cloud sessions can run the queue, and this file runs the planned gh commands. docs/sprint.md is read as origin/main has it; the window is this computer's own
// (local-state.mjs), which /sprint-start sets.
// `--fixture <file.jsonl> --at <ISO time> [--free-mb <n>]` answers from a recorded sprint instead of GitHub.
// `--doc <file>` reads that sprint document instead, and the window from it alone.
// Any failure prints {"error", "do"} and exits 2: the caller stops and reports, and never falls back to prose.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { signedInLogin } from "../github-trust.mjs";
import { bodyArgs, commentArgs, createIssue } from "../github-rest.mjs";
import { cueCommand, nightShiftWork, withLocalWindow } from "./cue.mjs";
import { stateDir } from "./local-state.mjs";
import { DECISIONS, OWNER, backlog, hasWork, next, nextNight } from "./rules.mjs";
import { DECISIONS_BODY, digest } from "./decisions.mjs";
import { loadSnapshot, statusFacts } from "./snapshot.mjs";
import { status } from "./status.mjs";
import { planMove, runMove } from "./moves.mjs";
import { readFixture, snapshotAt } from "./replay.mjs";
import { readSprintDoc } from "./sprint-doc.mjs";
import { resumeAfter } from "./usage-limit.mjs";

const ROOT = path.resolve(import.meta.dirname, "..", "..");
const STOP = "Stop and report this error to the owner; don't fall back to the prose rules.";
const USAGE =
  'usage: queue.mjs has-work "<title>" [--started <k>] | next <lane|night> [--fixes-done <k>] | move <n> <state> [--note "…"] [--conflict | --rail | --blocker] [--dry-run] | digest [--dry-run] | backlog <lane> | status [--need "…"] [--write] | env | window [start [hours] [--environment <env_…>] | ids [--supervisor|--archiver|--wake <trig_…>] | stop | archived] | wake [--resets-at <epoch s>] | started "<title>" <trigger id> | sessions [--all] | night-shift | resume - --last-event <ISO> (the log on stdin) | identity';
const SESSION_MB = 1536; // what one new session is counted as using before it shows in free memory

export function runGh(args) {
  const r = spawnSync("gh", args, { cwd: ROOT, encoding: "utf8", windowsHide: true, maxBuffer: 64 * 1024 * 1024 }); // NOSONAR (javascript:S4036)
  if (r.error) throw new Error(`could not start gh: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`gh ${args.slice(0, 3).join(" ")}: ${(r.stderr || r.stdout).trim()}`);
  return r.stdout;
}

// docs/sprint.md as main has it (origin/main, as of the last fetch), so a checkout left on another branch still
// reads the sprint's lanes and backlog. The working tree's copy only when there is no origin/main.
function mainDoc() {
  const ref = "origin/main:docs/sprint.md";
  const r = spawnSync("git", ["show", ref], { cwd: ROOT, encoding: "utf8", windowsHide: true }); // NOSONAR (javascript:S4036)
  if (r.status === 0) return r.stdout;
  if (/does not exist in|exists on disk, but not in/.test(r.stderr ?? "")) return ""; // between sprints
  const file = path.join(ROOT, "docs", "sprint.md");
  return existsSync(file) ? readFileSync(file, "utf8") : "";
}

// The queue tells the agents' comments from the owner's answers by who wrote them (comments.mjs, isSprint), so it
// works only while gh is signed in as another account. Signed in as the owner, every "Held:" or "Blocked:" comment
// an agent posts would read as the owner's reply and release the work it held.
export function identity(gh) {
  const login = signedInLogin(gh);
  return { login, ok: login !== "" && login !== OWNER };
}
const READS_COMMENTS = new Set(["has-work", "night-shift", "next", "backlog", "status", "digest", "move"]);
const ownerRefusal = (login) =>
  (login
    ? `gh is signed in as ${login}, the owner, so the queue would read the agents' own comments as the owner's answers. `
    : "gh is signed in as nobody, so the queue can't tell the agents' comments from the owner's answers. ") +
  "Sprints and the night shift wait until gh is signed in as another account; never run `gh auth switch` yourself";

function option(args, name) {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args[i + 1];
}
const options = (args, name) => args.flatMap((a, i) => (a === name ? [args[i + 1]] : []));

// Runs one command; returns { code, out } with `out` a single line of JSON.
// `dir` is the local state folder; tests pass their own, and --doc or --fixture use none. `stdin` reads `resume -`.
export function main(
  argv,
  { gh = runGh, docText, now, freeMb, localMinutes, dir, stdin = () => readFileSync(0, "utf8") } = {},
) {
  const line = (value, code = 0) => ({ code, out: JSON.stringify(value) });
  try {
    // Between sprints docs/sprint.md may be gone: then there is no window and no lane, and the night shift runs.
    const docFile = option(argv, "--doc");
    const fixture = option(argv, "--fixture");
    const alone = docText !== undefined || docFile || fixture;
    let text = docText;
    if (text === undefined && docFile) text = existsSync(docFile) ? readFileSync(docFile, "utf8") : "";
    text ??= mainDoc();
    let local = dir;
    if (local === undefined) local = alone ? null : stateDir(ROOT);
    const doc = withLocalWindow(readSprintDoc(text), local);
    const clock = now ?? new Date();
    if (argv[0] === "env") {
      if (!doc.environment)
        throw new Error(
          "no environment is on record: /sprint-start records it with `window start --environment <env_…>`, so a new session has nowhere to run",
        );
      return line({ environment_id: doc.environment });
    }
    const cue = cueCommand(argv, { doc, dir: local, now: clock, option });
    if (cue) return line(cue.value, cue.code);
    if (argv[0] === "resume") {
      if (argv[1] !== "-") throw new Error(USAGE);
      return line(resumeAfter(stdin(), { lastEventAt: option(argv, "--last-event"), now: clock }));
    }
    if (argv[0] === "identity") return line(identity(gh));
    // These commands read the issues' comments; a recorded sprint (--fixture) asks GitHub nothing, and a bad command
    // line gets the usage text below, not a refusal.
    if (!fixture && READS_COMMENTS.has(argv[0])) {
      const who = identity(gh);
      if (!who.ok) throw new Error(ownerRefusal(who.login));
    }
    const freeOpt = option(argv, "--free-mb");
    const S = fixture
      ? snapshotAt(readFixture(readFileSync(fixture, "utf8")), option(argv, "--at") ?? now ?? new Date(), {
          freeMb: Number(freeOpt ?? freeMb ?? 16000),
        })
      : loadSnapshot({
          gh,
          ...(now && { now }),
          ...(freeMb !== undefined && { freeMb }),
          ...(localMinutes !== undefined && { localMinutes }),
        });
    const [cmd, a1, a2] = argv;
    if (cmd === "has-work" && a1) {
      const started = Number(option(argv, "--started") ?? 0);
      const r = hasWork({ ...S, freeMb: S.freeMb - SESSION_MB * started }, doc, a1);
      return line(
        started && /MB free/.test(r.reason)
          ? {
              ...r,
              reason: `${r.reason}, counting ${SESSION_MB} MB for each of the ${started} sessions started this run`,
            }
          : r,
      );
    }
    if (cmd === "night-shift") return line(nightShiftWork(S));
    if (cmd === "next" && a1) {
      const fixesDone = Number(option(argv, "--fixes-done") ?? 0);
      if (a1 === "night") return line(nextNight(S, doc, { fixesDone }));
      if (!doc.lanes.includes(a1))
        throw new Error(`unknown lane "${a1}"; docs/sprint.md has ${doc.lanes.join(", ") || "no lanes"}`);
      return line(next(S, doc, a1, { fixesDone }));
    }
    if (cmd === "backlog" && a1) {
      if (!doc.lanes.includes(a1))
        throw new Error(`unknown lane "${a1}"; docs/sprint.md has ${doc.lanes.join(", ") || "no lanes"}`);
      return line(backlog(S, doc, a1));
    }
    if (cmd === "status") {
      const facts = fixture ? {} : statusFacts(doc, gh);
      const block = status(S, doc, { ...facts, need: options(argv, "--need") });
      if (argv.includes("--write")) {
        if (!doc.logIssue)
          throw new Error("docs/sprint.md names no sprint log issue (Machinery), so there is no status block to write");
        if (!fixture) gh(bodyArgs(doc.logIssue, block.body));
      }
      return line(block);
    }
    if (cmd === "digest") {
      const d = digest(S);
      if (!d.post || fixture || argv.includes("--dry-run")) return line({ ...d, posted: false });
      const n = d.issue ?? createIssue(gh, DECISIONS, DECISIONS_BODY);
      gh(commentArgs(n, d.body));
      return line({ ...d, issue: n, posted: true });
    }
    if (cmd === "move" && a1 && a2) {
      const opts = {
        note: option(argv, "--note"),
        conflict: argv.includes("--conflict"),
        rail: argv.includes("--rail"),
        blocker: argv.includes("--blocker"),
      };
      const plan = planMove(S, a1, a2, opts);
      if (plan.error) return line(plan, 1);
      if (fixture || argv.includes("--dry-run"))
        return line({ moved: Number(a1), to: a2, ran: plan.steps.map((s) => ["gh", ...s]), dryRun: true });
      const done = runMove(a1, a2, plan.steps, gh);
      if (done.error) return line(done, 1);
      return line({ moved: Number(a1), to: a2, ...done });
    }
    throw new Error(USAGE);
  } catch (err) {
    return line({ error: err.message, do: STOP }, 2);
  }
}

if (import.meta.main) {
  const r = main(process.argv.slice(2));
  process.stdout.write(`${r.out}\n`);
  process.exit(r.code);
}
