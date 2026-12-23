// API runners: a tester played straight through a provider's HTTP API (providers.ts). The game is the same
// gameServer.ts, reached through mcpClient.ts, so screenshots, truth logging, network blocking and click scaling match
// the claude-cli runner.
//
// Isolated by construction: the only context is the persona's system prompt, the play prompt and the game tools;
// nothing from the owner's machine is loaded. The provider's key stays in this process, never the game server's.
import { appendFileSync } from "node:fs";
import { join } from "node:path";
import { GAME_TOOLS, testerEnv } from "../isolation.ts";
import { spawnGameServer } from "../mcpClient.ts";
import type { ListedTool, McpClient } from "../mcpClient.ts";
import { DEBRIEF_PROMPT, playPrompt } from "../personas.ts";
import { errorText, TOOL_FAILED } from "../protocol.ts";
import type { ToolResult } from "../protocol.ts";
import { gameServerVars, parseDebrief } from "../session.ts";
import { API_PROVIDERS } from "./providers.ts";
import type { Call, Provider, Reply, ToolChoice } from "./providers.ts";
import type { Msg } from "./prune.ts";
import type { GameSettings, PlaySessionResult } from "./types.ts";

export { OMITTED_SCREENSHOT, pruneOldScreenshots } from "./prune.ts";
export { API_PROVIDERS, apiKeyEnv } from "./providers.ts";

const DEBRIEF_TIMEOUT_MS = 10 * 60_000;

/** For transcript.jsonl: base64 screenshots become their size (the full shots are in shots/). */
const transcriptReplacer = (k: string, v: unknown): unknown => {
  if (typeof v !== "string") return v;
  if (k === "data" && v.length > 1000) return `[base64 image, ${v.length} chars]`;
  if (k === "url" && v.startsWith("data:") && v.length > 1000) return `[data URL image, ${v.length} chars]`;
  return v;
};

type Session = {
  api: Provider;
  opts: ApiOptions;
  server: McpClient;
  deadline: number;
  messages: Msg[];
  tools: ListedTool[];
  turns: number;
  record: (ev: Record<string, unknown>) => void;
  ask: (toolChoice: ToolChoice, signal: AbortSignal) => Promise<Reply>;
};

async function callTools(server: McpClient, calls: Call[]): Promise<ToolResult[]> {
  const results: ToolResult[] = [];
  for (const c of calls) {
    results.push(
      await server.callTool(c.name, c.args).catch((err: unknown): ToolResult => {
        process.stderr.write(`playtest tool ${c.name} failed: ${errorText(err)}\n`);
        return { content: [{ type: "text", text: TOOL_FAILED }], isError: true };
      }),
    );
  }
  return results;
}

/** The play loop over session `s`; returns why it ended. */
async function playLoop(s: Session): Promise<string> {
  await s.server.initialize();
  // The game server offers only game tools; keep to the known list all the same.
  s.tools = (await s.server.listTools()).filter((t) => GAME_TOOLS.includes(t.name));
  for (;;) {
    if (s.turns >= s.opts.turns) return "max_turns";
    const left = s.deadline - Date.now();
    if (left <= 0) return "timeout";
    const reply = await s.ask("auto", AbortSignal.timeout(left));
    s.turns++;
    s.record({ role: "assistant", turn: s.turns, stop: reply.stop, usage: reply.usage, message: reply.message });
    if (reply.message) s.messages.push(reply.message);
    if (!reply.calls.length) return `stopped: ${reply.stop ?? "no tool call"}`;
    const replies = s.api.results(reply.calls, await callTools(s.server, reply.calls));
    s.record({ role: "tools", turn: s.turns, messages: replies });
    s.messages.push(...replies);
    if (reply.calls.some((c) => c.name === "quit")) return "quit";
  }
}

/** One last turn in the same conversation, tool calls off. */
async function debriefTurn(
  s: Session,
): Promise<{ debrief: Record<string, unknown> | null; debriefRaw: string | null }> {
  try {
    s.messages = s.api.addText(s.messages, DEBRIEF_PROMPT);
    s.record({ role: "user", content: DEBRIEF_PROMPT });
    const reply = await s.ask("none", AbortSignal.timeout(DEBRIEF_TIMEOUT_MS));
    s.record({ role: "assistant", debrief: true, usage: reply.usage, message: reply.message });
    const debrief = parseDebrief(reply.text);
    return { debrief, debriefRaw: debrief ? null : reply.text };
  } catch (err) {
    return { debrief: null, debriefRaw: `debrief failed: ${errorText(err)}` };
  }
}

export type ApiOptions = { turns: number; timeoutMin: number; keepScreenshots?: number };
export type ApiSession = {
  runner: string;
  dir: string;
  game: GameSettings;
  model: string;
  system: string;
  opts: ApiOptions;
};

function endedBy(err: unknown): string {
  const name = err instanceof Error ? err.name : "";
  return name === "TimeoutError" || name === "AbortError" ? "timeout" : `api error: ${errorText(err)}`;
}

/** Plays one session through a provider's API, then debriefs in the same conversation with tool calls turned off. */
export async function playApi({ runner, dir, game, model, system, opts }: ApiSession): Promise<PlaySessionResult> {
  const api = API_PROVIDERS[runner];
  if (!api) throw new Error(`Unknown API runner: ${runner}`);
  const key = process.env[api.keyEnv];
  if (!key) throw new Error(`${api.keyEnv} is not set`);
  const transcript = join(dir, "transcript.jsonl");
  const usage: Record<string, number> = { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0 };
  const keep = opts.keepScreenshots ?? 0;
  const prompt = playPrompt(game.kind, game.online);
  const s: Session = {
    api,
    opts,
    server: spawnGameServer({ ...testerEnv(), ...gameServerVars({ ...game, outDir: dir }) }),
    deadline: Date.now() + opts.timeoutMin * 60_000,
    messages: api.start(prompt),
    tools: [],
    turns: 0,
    record: (ev) =>
      appendFileSync(transcript, JSON.stringify({ t: new Date().toISOString(), ...ev }, transcriptReplacer) + "\n"),
    async ask(toolChoice, signal) {
      const messages = api.prepare(s.messages, keep);
      const reply = await api.call({ model, system, tools: s.tools, messages, toolChoice, signal, key });
      for (const [k, v] of Object.entries(reply.usage)) usage[k] = (usage[k] ?? 0) + (v ?? 0);
      return reply;
    },
  };
  s.record({ role: "user", content: prompt });

  let ended: string;
  let stderr: unknown;
  try {
    ended = await playLoop(s);
  } catch (err) {
    ended = endedBy(err);
  } finally {
    stderr = await s.server.close();
  }
  const { debrief, debriefRaw } = s.turns > 0 ? await debriefTurn(s) : { debrief: null, debriefRaw: null };
  return {
    ended,
    turns: s.turns,
    estCostUsd: null, // prices differ by provider and change; usage is recorded instead
    usage,
    isolation: [],
    debrief,
    debriefRaw,
    ...(typeof stderr === "string" && stderr ? { stderr } : {}),
  };
}
