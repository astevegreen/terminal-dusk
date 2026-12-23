// One sandboxed `claude -p` call: its arguments and its run, with the stream-json events folded into a record.
//
// Isolation, checked on every run rather than assumed:
//  - built-in tools off (--tools ""), skills and commands off, permission prompts denied;
//  - only the game server (--strict-mcp-config); user settings, hooks and plugins off; auto memory off; an
//    allowlisted environment (no API key, so the subscription login is used);
//  - the run's system/init event must list exactly the game tools (checkInit).
import { spawn } from "node:child_process";
import { appendFileSync } from "node:fs";
import { lineWithoutCodes } from "../codes.ts";
import { ALLOWED_TOOLS, checkInit, testerEnv } from "../isolation.ts";
import type { InitEvent } from "../isolation.ts";
import { findOnPath } from "../session.ts";

let claudeBin: string | null = null;
const claudePath = (): string => (claudeBin ??= findOnPath("claude"));

// Claude Code's own built-in plugins load even with user settings skipped, and the set changes between versions: the
// probe adds any it meets here.
export const DEFAULT_DISABLED_PLUGINS = ["agents-md", "telemetry", "privacy", "plugin-authoring", "verbs", "easel"].map(
  (p) => `cc-plugin-${p}@builtin`,
);

const testerSettings = (disabledPlugins: string[]) => ({
  enabledPlugins: Object.fromEntries(disabledPlugins.map((p) => [p, false])),
  autoMemoryEnabled: false,
});

export type ClaudeArgsOptions = {
  model: string;
  systemPromptFile: string;
  mcpConfigFile: string;
  maxTurns: number;
  resume?: string | null;
  control?: boolean;
  disabledPlugins?: string[];
};

/** The `claude` arguments for one sandboxed call. The prompt goes on stdin. */
export function claudeArgs({
  model,
  systemPromptFile,
  mcpConfigFile,
  maxTurns,
  resume,
  control = false,
  disabledPlugins = DEFAULT_DISABLED_PLUGINS,
}: ClaudeArgsOptions): string[] {
  const args = ["-p"];
  if (resume) args.push("--resume", resume);
  args.push(
    "--model",
    model,
    "--system-prompt-file",
    systemPromptFile,
    "--tools",
    "",
    "--mcp-config",
    mcpConfigFile,
    "--strict-mcp-config",
    "--allowedTools",
    ALLOWED_TOOLS.join(","),
    "--permission-mode",
    "dontAsk",
    "--disable-slash-commands",
    "--max-turns",
    String(maxTurns),
    "--output-format",
    "stream-json",
    "--verbose",
  );
  // The control run keeps user settings, so the probe must find a leak there.
  if (!control)
    args.push("--setting-sources", "project,local", "--settings", JSON.stringify(testerSettings(disabledPlugins)));
  return args;
}

/** The final `result` event of a run. */
export type ResultEvent = {
  type: "result";
  subtype?: string;
  num_turns?: number;
  total_cost_usd?: number;
  result?: unknown;
  structured_output?: unknown;
};

export type ClaudeRun = {
  sessionId: string | null;
  isolation: string[] | null;
  apiKeySource: unknown;
  plugins: string[];
  result: ResultEvent | null;
  lastText: string;
  stderr: string;
  killed: string | null;
  code?: number | null;
};

type StreamEvent = InitEvent & {
  session_id?: string;
  apiKeySource?: unknown;
  message?: { content?: { type?: string; text?: string }[] };
};

/** Folds one stream-json event into the run's record. Returns true when isolation failed. */
function recordEvent(ev: StreamEvent, out: ClaudeRun, email: boolean): boolean {
  if (ev.session_id) out.sessionId = ev.session_id;
  if (ev.type === "result") out.result = ev as unknown as ResultEvent;
  if (ev.type === "assistant") {
    const t = (ev.message?.content ?? [])
      .filter((c) => c.type === "text")
      .map((c) => c.text ?? "")
      .join("\n");
    if (t) out.lastText = t;
  }
  if (ev.type === "system" && ev.subtype === "init" && out.isolation === null) {
    out.isolation = checkInit(ev, { email });
    out.apiKeySource = ev.apiKeySource;
    const plugins = Array.isArray(ev.plugins) ? (ev.plugins as { source?: string; name?: string }[]) : [];
    out.plugins = plugins.map((p) => p?.source ?? p?.name ?? "").filter(Boolean);
    return out.isolation.length > 0;
  }
  return false;
}

function parseLine(line: string): StreamEvent | null {
  try {
    return JSON.parse(line) as StreamEvent;
  } catch {
    return null;
  }
}

export type RunClaudeOptions = {
  args: string[];
  prompt: string;
  cwd: string;
  transcript: string;
  timeoutMs: number;
  checkIsolation?: boolean;
  /** The tester signs in by email: they need an inbox, and no code may reach the transcript. */
  email?: boolean;
};

/** Runs one `claude -p` call; streams its events to `transcript`, checks isolation, kills it on a breach or time-out. */
export function runClaude({
  args,
  prompt,
  cwd,
  transcript,
  timeoutMs,
  checkIsolation = true,
  email = false,
}: RunClaudeOptions): Promise<ClaudeRun> {
  return new Promise((resolveRun) => {
    const child = spawn(claudePath(), args, {
      cwd,
      env: testerEnv(),
      stdio: ["pipe", "pipe", "pipe"],
      windowsHide: true,
    });
    const out: ClaudeRun = {
      sessionId: null,
      isolation: null,
      apiKeySource: null,
      plugins: [],
      result: null,
      lastText: "",
      stderr: "",
      killed: null,
    };
    let buf = "";
    const kill = (why: string): void => {
      out.killed ??= why;
      child.kill();
    };
    const take = (line: string): void => {
      appendFileSync(transcript, (email ? lineWithoutCodes(line) : line) + "\n");
      const ev = parseLine(line);
      if (ev && recordEvent(ev, out, email) && checkIsolation) kill("isolation");
    };
    const timer = setTimeout(() => kill("timeout"), timeoutMs);
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk: string) => {
      buf += chunk;
      const lines = buf.split("\n");
      buf = lines.pop() ?? "";
      for (const line of lines.map((l) => l.trim()).filter(Boolean)) take(line);
    });
    child.stderr.on("data", (d: Buffer) => (out.stderr += d.toString()));
    child.on("close", (code) => {
      clearTimeout(timer);
      // The last event (the result) may arrive without a closing newline.
      if (buf.trim()) take(buf.trim());
      buf = "";
      out.code = code;
      resolveRun(out);
    });
    child.stdin.end(prompt);
  });
}
