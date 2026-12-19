// The runners' pure parts: screenshot pruning for API testers, the provider schemas, and the MCP client against the
// game server's protocol (runners/, mcpClient.ts).
import { PassThrough } from "node:stream";
import { describe, expect, it } from "vitest";
import { createMcpClient } from "./mcpClient.ts";
import { handleMessage } from "./protocol.ts";
import type { Server } from "./protocol.ts";
import { OMITTED_SCREENSHOT, pruneOldScreenshots } from "./runners/prune.ts";
import type { Msg } from "./runners/prune.ts";
import { geminiSchema } from "./runners/providers.ts";

describe("pruneOldScreenshots", () => {
  const anthropicImage = (n: number) => ({
    type: "image",
    source: { type: "base64", media_type: "image/jpeg", data: `a${n}` },
  });
  const anthropicTurn = (n: number): Msg[] => [
    {
      role: "assistant",
      content: [{ type: "tool_use", id: `t${n}`, name: "click", input: { x: 1, y: 2, note: `n${n}` } }],
    },
    {
      role: "user",
      content: [
        {
          type: "tool_result",
          tool_use_id: `t${n}`,
          content: [{ type: "text", text: `popup ${n}` }, anthropicImage(n)],
        },
      ],
    },
  ];
  const images = (messages: unknown[]): string[] =>
    JSON.stringify(messages)
      .match(/"[aog]\d+"/g)
      ?.map((s) => s.replaceAll('"', "")) ?? [];
  const blocks = (m: Msg | undefined): Record<string, unknown>[] => m?.content as Record<string, unknown>[];

  it("keeps the newest screenshots in Anthropic tool results, and every other block", () => {
    const messages: Msg[] = [
      { role: "user", content: [{ type: "text", text: "play" }] },
      ...[1, 2, 3, 4].flatMap(anthropicTurn),
    ];
    const before = JSON.stringify(messages);
    const pruned = pruneOldScreenshots(messages, 2);
    expect(images(pruned)).toEqual(["a3", "a4"]);
    expect(JSON.stringify(messages)).toBe(before);
    expect(blocks(pruned[2])[0]!["content"]).toEqual([
      { type: "text", text: "popup 1" },
      { type: "text", text: OMITTED_SCREENSHOT },
    ]);
    expect(pruned[1]).toBe(messages[1]); // untouched messages are the same objects
    expect(pruned.slice(5)).toEqual(messages.slice(5));
  });

  it("handles OpenAI image_url parts and Gemini inlineData parts", () => {
    const openai: Msg[] = [1, 2, 3].map((n) => ({
      role: "user",
      content: [
        { type: "text", text: "The screen now:" },
        { type: "image_url", image_url: { url: `data:image/jpeg;base64,o${n}` } },
      ],
    }));
    const prunedOpenai = pruneOldScreenshots(openai, 1);
    expect(blocks(prunedOpenai[0])[1]).toEqual({ type: "text", text: OMITTED_SCREENSHOT });
    expect(prunedOpenai[2]).toBe(openai[2]);

    const gemini: Msg[] = [1, 2, 3].map((n) => ({
      role: "user",
      parts: [
        { functionResponse: { name: "look", response: { result: "ok" } } },
        { inlineData: { mimeType: "image/jpeg", data: `g${n}` } },
      ],
    }));
    const prunedGemini = pruneOldScreenshots(gemini, 2);
    expect(images(prunedGemini)).toEqual(["g2", "g3"]);
    expect(prunedGemini[0]!.parts).toEqual([(gemini[0]!.parts as unknown[])[0], { text: OMITTED_SCREENSHOT }]);
  });

  it("changes nothing when keeping all, or when there are no more images than kept", () => {
    const messages = [1, 2].flatMap(anthropicTurn);
    expect(pruneOldScreenshots(messages, 0)).toBe(messages);
    expect(pruneOldScreenshots(messages, 2)).toBe(messages);
    expect(pruneOldScreenshots(messages, 5)).toBe(messages);
  });

  it("gives Gemini the tool schemas without additionalProperties", () => {
    const schema = { type: "object", properties: { x: { type: "number" } }, additionalProperties: false };
    expect(geminiSchema(schema)).toEqual({ type: "object", properties: { x: { type: "number" } } });
  });
});

describe("createMcpClient", () => {
  it("initializes, lists and calls tools against the playtest server protocol", async () => {
    const toServer = new PassThrough();
    const fromServer = new PassThrough();
    const seen: { method?: string }[] = [];
    const server: Server = {
      name: "game",
      version: "1",
      tools: [
        {
          name: "look",
          description: "Look.",
          inputSchema: { type: "object" },
          run: async (args) => ({ content: [{ type: "text", text: `saw ${String(args["note"] ?? "nothing")}` }] }),
        },
      ],
    };
    let buf = "";
    toServer.setEncoding("utf8");
    toServer.on("data", (chunk: string) => {
      buf += chunk;
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const msg = JSON.parse(buf.slice(0, nl)) as { method?: string };
        buf = buf.slice(nl + 1);
        seen.push(msg);
        void handleMessage(msg, server).then((res) => {
          if (res) fromServer.write(JSON.stringify(res) + "\n");
        });
      }
    });
    const client = createMcpClient({ input: toServer, output: fromServer, onClose: () => "closed" });

    expect(await client.initialize()).toMatchObject({ serverInfo: { name: "game" } });
    expect((await client.listTools()).map((t) => t.name)).toEqual(["look"]);
    expect(await client.callTool("look", { note: "the map" })).toEqual({
      content: [{ type: "text", text: "saw the map" }],
    });
    await expect(client.callTool("nope")).rejects.toThrow(/Unknown tool/);
    expect(seen.map((m) => m.method)).toEqual([
      "initialize",
      "notifications/initialized",
      "tools/list",
      "tools/call",
      "tools/call",
    ]);
    expect(await client.close()).toBe("closed");
  });
});
