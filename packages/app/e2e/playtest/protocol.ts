// Minimal MCP (Model Context Protocol) server over stdio: newline-delimited JSON-RPC 2.0. Dependency-free on purpose:
// the playtest's game server offers a handful of tools and nothing else, so the whole surface is readable here.

const FALLBACK_PROTOCOL = "2025-06-18";

export type ContentBlock = { type: "text"; text: string } | { type: "image"; data: string; mimeType: string };
export type ToolResult = { content: ContentBlock[]; isError?: boolean };
export type Tool = {
  name: string;
  description: string;
  inputSchema: object;
  run: (args: Record<string, unknown>) => Promise<ToolResult>;
};
export type Server = { name: string; version: string; tools: Tool[] };

type Message = { jsonrpc?: unknown; id?: unknown; method?: unknown; params?: Record<string, unknown> };
export type Response =
  | { jsonrpc: "2.0"; id: unknown; result: unknown }
  | { jsonrpc: "2.0"; id: unknown; error: { code: number; message: string } };

/** Handles one parsed JSON-RPC message: its response, or null for a notification. */
export async function handleMessage(msg: Message | null | undefined, server: Server): Promise<Response | null> {
  const isRequest = msg?.id !== undefined && msg.id !== null;
  const id = msg?.id ?? null;
  const reply = (result: unknown): Response => ({ jsonrpc: "2.0", id, result });
  const fail = (code: number, message: string): Response => ({ jsonrpc: "2.0", id, error: { code, message } });

  if (msg?.jsonrpc !== "2.0" || typeof msg.method !== "string")
    return isRequest ? fail(-32600, "Invalid request") : null;
  if (!isRequest) return null; // notifications (initialized, cancelled) need no answer
  const params = msg.params ?? {};

  switch (msg.method) {
    case "initialize":
      return reply({
        protocolVersion: params["protocolVersion"] ?? FALLBACK_PROTOCOL,
        capabilities: { tools: {} },
        serverInfo: { name: server.name, version: server.version },
      });
    case "ping":
      return reply({});
    case "tools/list":
      return reply({
        tools: server.tools.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })),
      });
    case "tools/call": {
      const tool = server.tools.find((t) => t.name === params["name"]);
      if (!tool) return fail(-32602, `Unknown tool: ${String(params["name"])}`);
      try {
        return reply(await tool.run((params["arguments"] as Record<string, unknown> | undefined) ?? {}));
      } catch (err) {
        // The detail (an address, a selector, a path) is the harness's, never the tester's: it goes to stderr only.
        process.stderr.write(`playtest tool ${String(params["name"])} failed: ${errorText(err)}\n`);
        return reply({ content: [{ type: "text", text: TOOL_FAILED }], isError: true });
      }
    }
    default:
      return fail(-32601, `Method not found: ${msg.method}`);
  }
}

/** What a tester is told when a tool fails: nothing of the harness behind it. */
export const TOOL_FAILED = "That did not work.";

export const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

/** Serves `server` on this process's stdin and stdout until stdin closes. */
export function serveStdio(server: Server, { onClose }: { onClose?: () => void | Promise<void> } = {}): void {
  let buffer = "";
  let chain = Promise.resolve();
  process.stdin.setEncoding("utf8");
  process.stdin.on("data", (chunk: string) => {
    buffer += chunk;
    let nl;
    while ((nl = buffer.indexOf("\n")) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line) continue;
      // Calls run one at a time, in order: a player makes one move after another.
      chain = chain.then(async () => {
        let msg: Message;
        try {
          msg = JSON.parse(line) as Message;
        } catch {
          process.stdout.write(
            JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } }) + "\n",
          );
          return;
        }
        const res = await handleMessage(msg, server);
        if (res) process.stdout.write(JSON.stringify(res) + "\n");
      });
    }
  });
  process.stdin.on("end", () => {
    void chain.then(() => onClose?.());
  });
}
