// The other end of protocol.ts: a minimal MCP client over newline-delimited JSON-RPC 2.0, so the API runners drive
// the same game server as `claude -p` does.
import { spawn } from "node:child_process";
import type { Readable, Writable } from "node:stream";
import type { ToolResult } from "./protocol.ts";
import { GAME_SERVER_SCRIPT } from "./session.ts";

const PROTOCOL = "2025-06-18";

export type ListedTool = { name: string; description: string; inputSchema: object };
export type McpClient = {
  initialize(): Promise<unknown>;
  listTools(): Promise<ListedTool[]>;
  callTool(name: string, args?: Record<string, unknown>): Promise<ToolResult>;
  close(): Promise<unknown>;
};

type Waiting = { resolve: (value: unknown) => void; reject: (error: Error) => void };
type Incoming = { id?: number; result?: unknown; error?: { code: number; message: string } };

/** A client over a pair of streams: requests go to `input`, answers come from `output`. `close()` gives `onClose`'s. */
export function createMcpClient({
  input,
  output,
  onClose,
}: {
  input: Writable;
  output: Readable;
  onClose?: () => unknown;
}): McpClient {
  let nextId = 1;
  let buffer = "";
  const waiting = new Map<number, Waiting>();
  output.setEncoding("utf8");
  output.on("data", (chunk: string) => {
    buffer += chunk;
    let nl;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      const msg = parse(line);
      const w = msg?.id === undefined ? undefined : waiting.get(msg.id);
      if (!msg || !w) continue;
      waiting.delete(msg.id!);
      if (msg.error) w.reject(new Error(`MCP error ${msg.error.code}: ${msg.error.message}`));
      else w.resolve(msg.result);
    }
  });
  output.on("end", () => {
    for (const w of waiting.values()) w.reject(new Error("the game server closed"));
    waiting.clear();
  });
  const send = (msg: object): void => {
    input.write(JSON.stringify(msg) + "\n");
  };
  const request = (method: string, params: object): Promise<unknown> =>
    new Promise((resolve, reject) => {
      const id = nextId++;
      waiting.set(id, { resolve, reject });
      send({ jsonrpc: "2.0", id, method, params });
    });

  return {
    async initialize() {
      const result = await request("initialize", {
        protocolVersion: PROTOCOL,
        capabilities: {},
        clientInfo: { name: "playtest-runner", version: "1.0.0" },
      });
      send({ jsonrpc: "2.0", method: "notifications/initialized" });
      return result;
    },
    async listTools() {
      const result = (await request("tools/list", {})) as { tools?: ListedTool[] } | null;
      return result?.tools ?? [];
    },
    callTool: (name, args) => request("tools/call", { name, arguments: args ?? {} }) as Promise<ToolResult>,
    async close() {
      input.end();
      return onClose?.();
    },
  };
}

function parse(line: string): Incoming | null {
  if (!line) return null;
  try {
    return JSON.parse(line) as Incoming;
  } catch {
    return null;
  }
}

/**
 * Starts gameServer.ts with exactly `env` (the caller passes testerEnv() and the server's settings, never a
 * provider's key) and connects to it. close() gives the tail of the server's stderr.
 */
export function spawnGameServer(env: Record<string, string>): McpClient {
  const child = spawn(process.execPath, [GAME_SERVER_SCRIPT], {
    env,
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true,
  });
  let stderr = "";
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (d: string) => (stderr += d));
  const exited = new Promise((resolve) => child.on("close", resolve));
  return createMcpClient({
    input: child.stdin,
    output: child.stdout,
    onClose: async () => {
      const timer = setTimeout(() => child.kill(), 15_000);
      await exited;
      clearTimeout(timer);
      return stderr.slice(-2000);
    },
  });
}
