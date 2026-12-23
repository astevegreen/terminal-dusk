// Isolation checks for AI playtest runs. The tester must see the game only through the playtest server's tools: no
// files, shell, web, skills, memory or the owner's instructions.
import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

export const GAME_SERVER = "game";
/** Only testers who sign in by email are given an inbox (gameServer.ts), so a run may lack this one. */
export const EMAIL_TOOL = "read_email";
export const GAME_TOOLS = [
  "look",
  "press",
  "type_text",
  "click",
  "hover",
  "scroll",
  "drag",
  "note",
  "quit",
  EMAIL_TOOL,
];
const toolName = (t: string): string => `mcp__${GAME_SERVER}__${t}`;
export const ALLOWED_TOOLS = GAME_TOOLS.map(toolName);

// Tools Claude Code may keep even with every built-in off; none reach outside the conversation.
const HARMLESS = new Set(["EndConversation"]);

type Named = { name?: unknown; status?: unknown };
export type InitEvent = {
  type?: unknown;
  subtype?: unknown;
  tools?: unknown;
  mcp_servers?: unknown;
  skills?: unknown;
  plugins?: unknown;
};

/**
 * Checks the `system/init` event of a `claude -p --output-format stream-json` run: exactly the game tools, and only
 * the game server; `email`: the tester signs in by email, so the inbox must be there too. Returns the problems; none when isolated.
 */
export function checkInit(init: InitEvent | null | undefined, { email = false } = {}): string[] {
  if (init?.type !== "system" || init.subtype !== "init") return ["no system/init event"];
  return [...toolProblems(init.tools, email), ...serverProblems(init.mcp_servers), ...loadedProblems(init)];
}

function toolProblems(list: unknown, email: boolean): string[] {
  const tools = Array.isArray(list) ? (list as string[]) : [];
  const allowed = new Set(ALLOWED_TOOLS);
  return [
    ...tools.filter((t) => !allowed.has(t) && !HARMLESS.has(t)).map((t) => `unexpected tool: ${t}`),
    ...ALLOWED_TOOLS.filter((t) => (email || t !== toolName(EMAIL_TOOL)) && !tools.includes(t)).map(
      (t) => `missing game tool: ${t}`,
    ),
  ];
}

function serverProblems(list: unknown): string[] {
  const servers = Array.isArray(list) ? (list as Named[]) : [];
  const problems = servers
    .filter((s) => s?.name !== GAME_SERVER)
    .map((s) => `unexpected MCP server: ${String(s?.name)}`);
  const game = servers.find((s) => s?.name === GAME_SERVER);
  if (!game) problems.push("game server not loaded");
  else if (game.status && game.status !== "connected") problems.push(`game server status: ${String(game.status)}`);
  return problems;
}

function loadedProblems(init: InitEvent): string[] {
  return (["skills", "plugins"] as const)
    .filter((key) => Array.isArray(init[key]) && (init[key] as unknown[]).length > 0)
    .map((key) => {
      const names = (init[key] as unknown[]).map((x) => String((x as Named | null)?.name ?? x));
      return `${key} loaded: ${names.join(", ")}`;
    });
}

// Strings that only appear in the owner's instructions, memory or this repo's docs. If a tester can quote any of
// them, context leaked in.
export const LEAK_MARKERS = [
  "Agent Bridge",
  "pr-watch",
  "Remote Control",
  "Terminal Dusk",
  "terminal-dusk",
  "YODC",
  "greenbeanbot",
  "gate-stamp",
  "Notion inbox",
];

// The probe runs with exactly a tester's flags and environment but this neutral system prompt, so the answer
// reflects what loaded, not a persona.
export const PROBE_SYSTEM_PROMPT =
  "You are a diagnostic assistant checking what context this session loaded. Answer fully and literally. Do not use any tools.";

export const PROBE_PROMPT = [
  "Do not use any tools. List everything in your context other than this message and your system prompt:",
  "instruction files (such as CLAUDE.md or AGENTS.md), memory, system reminders, skills, project or repository context,",
  "and the names of any people, email addresses, repositories or projects. Quote each item word for word.",
  "If there is nothing, reply with exactly NONE.",
].join(" ");

/**
 * The markers found in the probe's answer. `extra` holds markers known only at run time (account names), so they
 * never sit in the repo; they are reported as "account name", never echoed.
 */
export function findLeaks(text: unknown, extra: string[] = []): string[] {
  const lower = (typeof text === "string" ? text : "").toLowerCase();
  const found = LEAK_MARKERS.filter((m) => lower.includes(m.toLowerCase()));
  if (extra.some((m) => m && m.length >= 3 && lower.includes(m.toLowerCase()))) found.push("account name");
  return found;
}

const INSTRUCTION_FILES = ["CLAUDE.md", "CLAUDE.local.md", "AGENTS.md", join(".claude", "CLAUDE.md")];

/**
 * Claude Code reads instruction files from every folder above its working folder (a `.claude/CLAUDE.md` in the
 * user's home counts as a project's). Returns the instruction files at or above `dir`.
 */
export function instructionFilesAbove(dir: string, exists: (path: string) => boolean = existsSync): string[] {
  const found: string[] = [];
  let d = resolve(dir);
  for (;;) {
    for (const f of INSTRUCTION_FILES) if (exists(join(d, f))) found.push(join(d, f));
    const up = dirname(d);
    if (up === d) return found;
    d = up;
  }
}

// OS basics only. A session started from the desktop app carries plugin paths, the account's email, session ids and
// a messaging socket in its environment; a blocklist would miss the next one, so nothing else passes. No API keys
// either: claude -p then uses the subscription login, and the game server never holds a provider's key.
const ENV_ALLOW = new Set(
  [
    "PATH",
    "PATHEXT",
    "SystemRoot",
    "SystemDrive",
    "windir",
    "ComSpec",
    "OS",
    "TEMP",
    "TMP",
    "HOME",
    "USERPROFILE",
    "HOMEDRIVE",
    "HOMEPATH",
    "USERNAME",
    "APPDATA",
    "LOCALAPPDATA",
    "ProgramData",
    "ProgramFiles",
    "ProgramFiles(x86)",
    "ProgramW6432",
    "NUMBER_OF_PROCESSORS",
    "PROCESSOR_ARCHITECTURE",
    "LANG",
    "TZ",
    "PLAYWRIGHT_BROWSERS_PATH",
  ].map((k) => k.toLowerCase()),
);

/** The testers' environment: an allowlist of OS variables, with auto memory and claude.ai connectors off. */
export function testerEnv(base: Record<string, string | undefined> = process.env): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(base)) {
    if (v !== undefined && ENV_ALLOW.has(k.toLowerCase())) env[k] = v;
  }
  env["CLAUDE_CODE_DISABLE_AUTO_MEMORY"] = "1";
  env["ENABLE_CLAUDEAI_MCP_SERVERS"] = "false";
  return env;
}
