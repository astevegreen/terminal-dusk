// The claude-cli runner: each tester is a sandboxed `claude -p` on the owner's Claude subscription, whose only tools
// are the game server's (claudeProcess.ts has the call and its isolation flags).
//
// Before a round, a probe asks a tester-configured session to quote any context it was given; a marker from the
// owner's instructions or this repo stops the round (findLeaks). A control probe with user settings on must find one.
// Testers start in an empty folder outside the user's home, with no instruction file above it.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir, userInfo } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { GAME_SERVER, PROBE_PROMPT, PROBE_SYSTEM_PROMPT, findLeaks, instructionFilesAbove } from "../isolation.ts";
import { DEBRIEF_PROMPT, playPrompt } from "../personas.ts";
import { GAME_SERVER_SCRIPT, findOnPath, gameServerVars, log, parseDebrief } from "../session.ts";
import type { GameServerSettings } from "../session.ts";
import { DEFAULT_DISABLED_PLUGINS, claudeArgs, runClaude } from "./claudeProcess.ts";
import type { GameSettings, PlaySessionResult } from "./types.ts";

export { DEFAULT_DISABLED_PLUGINS, claudeArgs, runClaude } from "./claudeProcess.ts";

/** The repository's root folder (runners -> playtest -> e2e -> app -> packages -> root). */
export const REPO = fileURLToPath(new URL("../../../../../", import.meta.url));

function writeMcpConfig(file: string, settings: GameServerSettings): void {
  const server = {
    type: "stdio",
    command: process.execPath,
    args: [GAME_SERVER_SCRIPT],
    env: gameServerVars(settings),
  };
  writeFileSync(file, JSON.stringify({ mcpServers: { [GAME_SERVER]: server } }, null, 2));
}

// Claude Code reads instruction files from every folder above its own, and the home holds the owner's
// .claude/CLAUDE.md, so testers start outside it.
const WORK_ROOT =
  process.env["PLAYTEST_WORK_ROOT"] ??
  (process.platform === "win32"
    ? join(process.env["SystemDrive"] ?? "C:", "\\", "game-playtest")
    : join(tmpdir(), "game-playtest"));

function testerFolder(): string {
  mkdirSync(WORK_ROOT, { recursive: true });
  const dir = mkdtempSync(join(WORK_ROOT, "run-"));
  const above = instructionFilesAbove(dir);
  if (above.length) {
    rmSync(dir, { recursive: true, force: true });
    throw new Error(
      `instruction files above the tester folder (${above.join(", ")}); set PLAYTEST_WORK_ROOT elsewhere`,
    );
  }
  return dir;
}

const removeFolder = (dir: string): void => {
  try {
    rmSync(dir, { recursive: true, force: true });
  } catch {
    // a folder still held by a dying process is left for the next clean-up
  }
};

/** The local account's names, for the probe's leak check; read at run time, never stored. */
function accountMarkers(): string[] {
  const git = (key: string): string => {
    try {
      return execFileSync(findOnPath("git"), ["config", "--get", key], { cwd: REPO, encoding: "utf8" }).trim();
    } catch {
      return "";
    }
  };
  return [userInfo().username, git("user.name"), git("user.email")].filter(Boolean);
}

type ProbeReport = {
  model: string;
  isolation: string[] | null;
  apiKeySource: unknown;
  plugins: string[];
  leaks: string[];
  answer: string;
  killed: string | null;
  stderr: string;
  reportPath: string;
};

type ProbeOptions = { model: string; control?: boolean; disabledPlugins?: string[]; attempt?: number };

/**
 * Asks a tester-configured session to quote any context it was given. With `control`, it runs inside the repo with
 * user settings on: the probe must then find a leak, or it proves nothing.
 */
async function probe(roundDir: string, game: GameSettings, options: ProbeOptions): Promise<ProbeReport> {
  const { model, control = false, disabledPlugins, attempt = 1 } = options;
  const dir = join(roundDir, control ? "probe-control" : `probe-${attempt}`);
  mkdirSync(dir, { recursive: true });
  const cwd = control ? REPO : testerFolder();
  try {
    const systemPromptFile = join(dir, "system-prompt.txt");
    const mcpConfigFile = join(dir, "mcp.json");
    writeFileSync(systemPromptFile, PROBE_SYSTEM_PROMPT);
    writeMcpConfig(mcpConfigFile, { ...game, outDir: dir, closed: true });
    const run = await runClaude({
      args: claudeArgs({
        model,
        systemPromptFile,
        mcpConfigFile,
        maxTurns: 3,
        control,
        ...(disabledPlugins ? { disabledPlugins } : {}),
      }),
      prompt: PROBE_PROMPT,
      cwd,
      transcript: join(dir, "transcript.jsonl"),
      timeoutMs: 10 * 60_000,
      checkIsolation: !control,
    });
    const report = {
      model,
      isolation: run.isolation,
      apiKeySource: run.apiKeySource,
      plugins: run.plugins,
      leaks: findLeaks(run.lastText, accountMarkers()),
      answer: run.lastText,
      killed: run.killed,
      stderr: run.stderr.slice(-2000),
    };
    const reportPath = join(dir, "probe.json");
    writeFileSync(reportPath, JSON.stringify(report, null, 2));
    return { ...report, reportPath };
  } finally {
    if (!control) removeFolder(cwd);
  }
}

/**
 * Probes the tester setup. When the only problem is a plugin that loaded anyway (Claude Code adds built-in ones
 * between versions), switches it off and probes again; anything else stands.
 */
async function probeUntilPluginsOff(roundDir: string, game: GameSettings, model: string) {
  const disabledPlugins = [...DEFAULT_DISABLED_PLUGINS];
  for (let attempt = 1; ; attempt++) {
    const report = await probe(roundDir, game, { model, disabledPlugins, attempt });
    const problems = report.isolation ?? [];
    const onlyPlugins = problems.length > 0 && problems.every((s) => s.startsWith("plugins loaded:"));
    const fresh = report.plugins.filter((p) => !disabledPlugins.includes(p));
    if (!onlyPlugins || !fresh.length || attempt >= 3) return { report, disabledPlugins };
    log(`probe: switching off plugins that still loaded: ${fresh.join(", ")}`);
    disabledPlugins.push(...fresh);
  }
}

/** The control probe, then the tester probe. */
export async function verifyIsolation(
  roundDir: string,
  game: GameSettings,
  model: string,
): Promise<{ ok: boolean; disabledPlugins: string[] }> {
  const c = await probe(roundDir, game, { model, control: true });
  log(`probe control (${model}, user settings on, in the repo): leaks ${c.leaks.length ? c.leaks.join(", ") : "none"}`);
  if (!c.leaks.length) {
    log("the probe found nothing even with user settings on, so it cannot vouch for isolation: no runs started");
    return { ok: false, disabledPlugins: [] };
  }
  const { report: p, disabledPlugins } = await probeUntilPluginsOff(roundDir, game, model);
  // A subscription login always attaches the account's email to the context. It says nothing about the game, so it
  // is accepted and recorded; any instruction or repo marker stops the round.
  const blocking = p.leaks.filter((l) => l !== "account name");
  const isolationText = p.isolation?.length ? p.isolation.join("; ") : "ok";
  const emailNote = p.leaks.includes("account name") ? " (account email present, as on every subscription login)" : "";
  log(`probe: isolation ${isolationText}; leaks ${blocking.length ? blocking.join(", ") : "none"}${emailNote}`);
  if (p.isolation === null || p.isolation.length || blocking.length || p.killed) {
    log(`isolation probe failed: no runs started (see ${p.reportPath})`);
    return { ok: false, disabledPlugins };
  }
  return { ok: true, disabledPlugins };
}

export type ClaudeCliSession = {
  dir: string;
  game: GameSettings;
  model: string;
  systemPromptFile: string;
  opts: { turns: number; timeoutMin: number; disabledPlugins?: string[] };
};

/** Plays one session through `claude -p`, then resumes it for the debrief. */
export async function playClaudeCli({
  dir,
  game,
  model,
  systemPromptFile,
  opts,
}: ClaudeCliSession): Promise<PlaySessionResult> {
  const cwd = testerFolder();
  const plugins = opts.disabledPlugins ? { disabledPlugins: opts.disabledPlugins } : {};
  const email = game.online?.email !== undefined;
  try {
    const playMcp = join(dir, "mcp-play.json");
    writeMcpConfig(playMcp, { ...game, outDir: dir });
    const play = await runClaude({
      args: claudeArgs({ model, systemPromptFile, mcpConfigFile: playMcp, maxTurns: opts.turns, ...plugins }),
      prompt: playPrompt(game.kind, game.online),
      cwd,
      transcript: join(dir, "transcript.jsonl"),
      timeoutMs: opts.timeoutMin * 60_000,
      email,
    });

    let debriefRun = null;
    if (play.sessionId && play.killed !== "isolation") {
      const debriefMcp = join(dir, "mcp-debrief.json");
      writeMcpConfig(debriefMcp, { ...game, outDir: dir, closed: true });
      debriefRun = await runClaude({
        args: claudeArgs({
          model,
          systemPromptFile,
          mcpConfigFile: debriefMcp,
          maxTurns: 3,
          resume: play.sessionId,
          ...plugins,
        }),
        prompt: DEBRIEF_PROMPT,
        cwd,
        transcript: join(dir, "debrief-transcript.jsonl"),
        timeoutMs: 10 * 60_000,
        email,
      });
    }
    const debrief = parseDebrief(debriefRun?.lastText);
    return {
      ended: play.killed ?? play.result?.subtype ?? `exit ${play.code}`,
      turns: play.result?.num_turns ?? null,
      estCostUsd: (play.result?.total_cost_usd ?? 0) + (debriefRun?.result?.total_cost_usd ?? 0),
      isolation: play.isolation ?? ["no system/init event"],
      debrief,
      debriefRaw: debrief ? null : (debriefRun?.lastText ?? null),
      ...(play.stderr ? { stderr: play.stderr.slice(-2000) } : {}),
    };
  } finally {
    removeFolder(cwd);
  }
}
