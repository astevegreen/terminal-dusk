// AI playtest round: testers, each a model and a persona, play the game from its home page through the game server
// (gameServer.ts) and nothing else. How to run one and read it: docs/playtests/README.md.
//
//   pnpm --filter @terminal-dusk/app playtest [--models haiku,sonnet,opus] [--personas newcomer,veteran]
//     [--game free|full|purchase|online] [--online-role host|join|ranked] [--sign-in ready|email] [--ai easy|medium|hard] [--seed N] [--turns 200] [--concurrency 3] [--timeout-min 60]
//     [--img-width 1280] [--runner claude-cli|anthropic-api|openai-api|gemini-api|human] [--keep-screenshots 6]
//     [--probe-model <model>] [--probe-only] [--stall-limit 25] [--repeat 1] [--triage] [--triage-model opus]
//     [--plant <id>] [--compare <earlier round folder>]
//
// The online game goes through the local server stack's lock: `pnpm --filter @terminal-dusk/app playtest:online`.
//
// Output: .prompts/playtest/<stamp>/ at the repo root (gitignored).
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { emailTester, mailForOnline, stackForOnline, removeLeftovers, signInTester } from "./accounts.ts";
import { startRival } from "./rival.ts";
import type { Rival, RivalReport } from "./rival.ts";
import { jobName, parseArgs } from "./args.ts";
import type { Job, Options } from "./args.ts";
import type { StackKeys } from "../../src/transport/test/localStack.ts";
import { withoutCodes } from "./codes.ts";
import { compareRoundDirs } from "./compare.ts";
import { comparePerception } from "./perception.ts";
import { getPlant } from "./plants.ts";
import { systemPrompt } from "./personas.ts";
import { errorText } from "./protocol.ts";
import { roundAgreement, roundArc } from "./roundSignals.ts";
import { apiKeyEnv, playApi } from "./runners/apiRunner.ts";
import { REPO, playClaudeCli, verifyIsolation } from "./runners/claudeCli.ts";
import { playHuman } from "./runners/human.ts";
import type { GameSettings, PlaySessionResult } from "./runners/types.ts";
import { serveGame } from "./serve.ts";
import { log } from "./session.ts";
import { computeSignals } from "./signals.ts";
import type { Action, Signals, Truth } from "./signals.ts";
import { triageRound } from "./triage.ts";

function readJsonl(file: string): Action[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Action);
}

type Play = {
  roundDir: string;
  game: GameSettings;
  job: Job;
  persona: string;
  play: number;
  opts: Options;
  stack: StackKeys | null;
  /** The mail catcher, when testers sign in by email. */
  mailUrl: string | null;
};

async function playModel({ dir, name, game, job, persona, opts }: Play & { dir: string; name: string }) {
  const system = systemPrompt(persona, { email: game.online?.email !== undefined });
  const systemPromptFile = join(dir, "system-prompt.txt");
  writeFileSync(systemPromptFile, system);
  log(`${name}: playing (up to ${opts.turns} turns, ${job.runner})`);
  if (job.runner === "claude-cli") {
    const cli = { turns: opts.turns, timeoutMin: opts.timeoutMin };
    const plugins = opts.disabledPlugins ? { disabledPlugins: opts.disabledPlugins } : {};
    return playClaudeCli({ dir, game, model: job.model, systemPromptFile, opts: { ...cli, ...plugins } });
  }
  const api = { turns: opts.turns, timeoutMin: opts.timeoutMin, keepScreenshots: opts.keepScreenshots };
  return playApi({ runner: job.runner, dir, game, model: job.model, system, opts: api });
}

async function playAs(p: Play & { dir: string; name: string }): Promise<PlaySessionResult> {
  if (p.job.runner !== "human") return playModel(p);
  const { timeoutMin } = p.opts;
  log(`${p.name}: the game is open in a window; play, and close the window to stop (limit ${timeoutMin} min)`);
  return playHuman({ dir: p.dir, game: p.game, opts: { timeoutMin } });
}

type Played = { result: PlaySessionResult; rival?: RivalReport };

const playAlone = async (p: Play, dir: string, name: string): Promise<Played> => ({
  result: await playAs({ ...p, dir, name }),
});

/** Online, every tester plays as someone of their own against a rival of their own, both gone again once they stop. */
async function playOnline(p: Play & { stack: StackKeys; dir: string; name: string }): Promise<Played> {
  const { stack: keys, dir, name, opts } = p;
  const role = opts.onlineRole ?? "host";
  const tester = await (p.mailUrl === null ? signInTester(keys, dir) : emailTester(keys, p.mailUrl));
  let rival: Rival | undefined;
  let report: RivalReport | undefined;
  let result: PlaySessionResult;
  try {
    rival = await startRival({ gameUrl: p.game.gameUrl, keys, tester, role, dir, seed: opts.seed + 1 });
    const online = { ...tester.online, role, ...(rival.code ? { code: rival.code } : {}) };
    const code = rival.code ? `, invite code ${rival.code}` : "";
    log(`${name}: a scripted rival is ready (${role}${code})`);
    if (p.mailUrl !== null) log(`${name}: signs in as ${tester.email}, with the code sent to ${p.mailUrl}`);
    result = await playAs({ ...p, game: { ...p.game, online } });
    if (p.mailUrl !== null) result = withoutCodes(result);
  } finally {
    report = await rival?.stop();
    // A play is worth keeping even if its account stays: the next round removes what is left over.
    await tester.remove().catch((error: unknown) => log(`${name}: its account was not removed: ${String(error)}`));
  }
  return report ? { result, rival: report } : { result };
}

function endedOf(result: PlaySessionResult, actions: Action[]): string {
  if (actions.some((a) => a.tool === "quit" && a.reason !== "window closed")) return "quit";
  if (actions.some((a) => a.tool === "stall-stop")) return "stalled";
  return result.ended;
}

async function playOne(p: Play): Promise<{ summary: Record<string, unknown>; signals: Signals | null }> {
  const { roundDir, job, persona, play, opts } = p;
  const name = jobName(job, persona, play, opts.repeat);
  const dir = join(roundDir, name);
  mkdirSync(dir, { recursive: true });
  const started = Date.now();
  const { result, rival } = p.stack
    ? await playOnline({ ...p, stack: p.stack, dir, name })
    : await playAlone(p, dir, name);

  const actions = readJsonl(join(dir, "actions.jsonl"));
  const quitEntry = actions.find((a) => a.tool === "quit");
  const lastTruth: Truth | null = [...actions].reverse().find((a) => a.truth?.inGame !== undefined)?.truth ?? null;
  const planted = Math.max(0, ...actions.map((a) => a.truth?.planted ?? 0));
  const ended = endedOf(result, actions);
  const signals = computeSignals(actions, { ended });
  const debrief = result.debrief;
  signals.perception = comparePerception(debrief?.["where_i_stopped"], lastTruth);
  writeFileSync(join(dir, "signals.json"), JSON.stringify(signals, null, 2));
  const perception = signals.perception;
  const summary = {
    model: job.model,
    runner: job.runner,
    persona,
    play,
    game: opts.game,
    ai: opts.ai,
    signIn: opts.signIn ?? undefined,
    rival,
    seed: opts.seed,
    plant: opts.plant ? { id: opts.plant, planted } : undefined,
    imgWidth: opts.imgWidth,
    keepScreenshots: job.runner.endsWith("-api") ? opts.keepScreenshots : undefined,
    minutes: Math.round((Date.now() - started) / 6000) / 10,
    ended: signals.arc["ended"],
    quitReason: quitEntry?.reason ?? null,
    isolation: result.isolation,
    turns: result.turns,
    estCostUsd: result.estCostUsd,
    usage: result.usage,
    actions: actions.filter((a) => a.shot).length,
    notes: actions.filter((a) => a.tool === "note").map((a) => ({ step: a.step, text: a.text })),
    lastTruth,
    arc: signals.arc,
    stalls: signals.stalls.length,
    noEffectShare: signals.noEffectShare,
    perception: perception ? `${perception.correct}/${perception.answered}` : null,
    debrief,
    debriefRaw: debrief ? undefined : result.debriefRaw,
    stderr: result.stderr,
  };
  writeFileSync(join(dir, "summary.json"), JSON.stringify(summary, null, 2));
  log(`${name}: done (${String(summary.ended)}, ${summary.actions} actions, ${summary.notes.length} notes)`);
  return { summary, signals };
}

async function pool<T, R>(items: T[], size: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i]!);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, size) }, worker));
  return results;
}

/** Triages the round, then sets it beside an earlier one; either failing leaves the round as it is. */
async function afterRound(roundDir: string, opts: Options): Promise<void> {
  if (opts.triage) {
    await triageRound(roundDir, { model: opts.triageModel, timeoutMin: opts.timeoutMin }).catch((err: unknown) => {
      log(`triage failed: ${errorText(err)} (rerun: node e2e/playtest/triage.ts ${roundDir})`);
      process.exitCode = 1;
    });
  }
  if (opts.compare) {
    try {
      compareRoundDirs(roundDir, resolve(opts.compare));
      log(`compared with ${opts.compare}: ${join(roundDir, "compare.md")}`);
    } catch (err) {
      log(`compare failed: ${errorText(err)} (rerun: node e2e/playtest/compare.ts ${roundDir} ${opts.compare})`);
      process.exitCode = 1;
    }
  }
}

type Servers = Pick<Play, "stack" | "mailUrl">;

async function playRound(roundDir: string, game: GameSettings, opts: Options, servers: Servers): Promise<void> {
  const cliJobs = opts.jobs.filter((j) => j.runner === "claude-cli");
  if (cliJobs.length) {
    const { ok, disabledPlugins } = await verifyIsolation(roundDir, game, opts.probeModel ?? cliJobs[0]!.model);
    if (!ok) {
      process.exitCode = 1;
      return;
    }
    opts.disabledPlugins = disabledPlugins;
  } else log("probe: skipped (no claude-cli tester; API testers are isolated by construction, the owner needs none)");
  if (opts.probeOnly) return;

  const plays = Array.from({ length: opts.repeat }, (_, i) => i + 1);
  const work = opts.jobs.flatMap((job) =>
    opts.personas.flatMap((persona) => plays.map((play) => ({ roundDir, game, job, persona, play, opts, ...servers }))),
  );
  const results = await pool(work, opts.concurrency, (w) =>
    playOne(w).catch((err: unknown) => ({
      summary: {
        model: w.job.model,
        runner: w.job.runner,
        persona: w.persona,
        play: w.play,
        ended: `harness error: ${errorText(err)}`,
      },
      signals: null,
    })),
  );
  const summaries = results.map((r) => r.summary);
  const arc = roundArc(results.map((r) => r.signals));
  const played = results.flatMap((r) =>
    r.signals ? [{ ...r.signals, debrief: (r.summary["debrief"] as Record<string, unknown> | null) ?? null }] : [],
  );
  const agreement = roundAgreement(played);
  writeFileSync(join(roundDir, "round.json"), JSON.stringify({ opts, arc, agreement, summaries }, null, 2));
  log(`round done: ${join(roundDir, "round.json")}`);
  await afterRound(roundDir, opts);
}

/** What each game's testers open, for the round's log (serve.ts). */
const SERVED: Readonly<Record<Options["game"], string>> = {
  free: "the built app",
  full: "the dev server's owner page",
  purchase: "the dev server's buyer page",
  online: "the built app, playing on the local server stack",
};

async function main(): Promise<void> {
  const opts = parseArgs(process.argv.slice(2));
  for (const runner of new Set(opts.jobs.map((j) => j.runner))) {
    const key = apiKeyEnv(runner);
    if (key && !process.env[key]) throw new Error(`${runner} needs ${key} in the environment`);
  }
  const stamp = new Date().toISOString().replaceAll(/[:T]/g, "-").slice(0, 19);
  const roundDir = join(REPO, ".prompts", "playtest", stamp);
  mkdirSync(roundDir, { recursive: true });
  log(`round ${roundDir}`);
  log(`game: ${opts.game}, AI ${opts.ai}, seed ${opts.seed}`);
  if (opts.plant) log(`plant: ${opts.plant}: ${getPlant(opts.plant).about}`);
  const stack = opts.game === "online" ? await stackForOnline() : null;
  if (stack) await removeLeftovers(stack);
  const mailUrl = stack && opts.signIn === "email" ? await mailForOnline(stack) : null;
  log(`serving ${SERVED[opts.game]}...`);
  const served = await serveGame(opts.game, stack ?? undefined);
  const game: GameSettings = {
    gameUrl: served.url,
    kind: opts.game,
    imgWidth: opts.imgWidth,
    stallLimit: opts.stallLimit,
    plant: opts.plant,
    seed: opts.seed,
    tier: opts.ai,
  };
  try {
    await playRound(roundDir, game, opts, { stack, mailUrl });
  } finally {
    await served.stop();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  try {
    await main();
  } catch (err) {
    process.stderr.write(`${err instanceof Error ? (err.stack ?? err.message) : String(err)}\n`);
    process.exit(1);
  }
}
