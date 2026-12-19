// The API runners' providers (Anthropic, OpenAI-compatible, Gemini), called with fetch, no SDK. Each turns the
// conversation and the game's tools into its own request shape, and its answer back into tool calls.
import type { ListedTool } from "../mcpClient.ts";
import type { ContentBlock, ToolResult } from "../protocol.ts";
import { pruneOldScreenshots } from "./prune.ts";
import type { Block, Msg } from "./prune.ts";

const MAX_TOKENS = 4096;
const RETRIES = 3;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export type Call = { id?: string; name: string; args: Record<string, unknown> };
export type Usage = { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens?: number };
export type Reply = { message: Msg | null; calls: Call[]; text: string; stop: string | null; usage: Usage };
export type ToolChoice = "auto" | "none";
export type ProviderCall = {
  model: string;
  system: string;
  tools: ListedTool[];
  messages: Msg[];
  toolChoice: ToolChoice;
  signal: AbortSignal;
  key: string;
};
export type Provider = {
  keyEnv: string;
  start(prompt: string): Msg[];
  prepare(messages: Msg[], keep: number): Msg[];
  call(request: ProviderCall): Promise<Reply>;
  results(calls: Call[], results: ToolResult[]): Msg[];
  addText(messages: Msg[], text: string): Msg[];
};

async function postJson(url: string, headers: Record<string, string>, body: unknown, signal: AbortSignal) {
  for (let attempt = 0; ; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal,
    });
    if (res.ok) return (await res.json()) as unknown;
    const detail = (await res.text()).slice(0, 600);
    if ((res.status === 429 || res.status >= 500) && attempt < RETRIES) {
      const after = Number(res.headers.get("retry-after")) * 1000;
      await sleep(Math.min(after > 0 ? after : 2000 * 2 ** attempt, 60_000));
      continue;
    }
    throw new Error(`HTTP ${res.status}: ${detail}`);
  }
}

const textOf = (result: ToolResult | undefined): string =>
  (result?.content ?? [])
    .filter((c): c is Extract<ContentBlock, { type: "text" }> => c.type === "text")
    .map((c) => c.text)
    .join("\n");
const imagesOf = (result: ToolResult | undefined) =>
  (result?.content ?? []).filter((c): c is Extract<ContentBlock, { type: "image" }> => c.type === "image");
const doneText = (result: ToolResult | undefined): string =>
  textOf(result) || (imagesOf(result).length ? "Done; the screen follows." : "Done.");

/** Adds a user text after the history, joining the last user turn when there is one. */
function appendUserText(messages: Msg[], text: string, key: "content" | "parts", block: (t: string) => Block): Msg[] {
  const last = messages.at(-1);
  const blocks = last?.[key];
  if (last?.role === "user" && Array.isArray(blocks)) {
    return [...messages.slice(0, -1), { ...last, [key]: [...(blocks as unknown[]), block(text)] }];
  }
  return [...messages, { role: "user", [key]: [block(text)] }];
}

const isThinking = (b: Block): boolean => b["type"] === "thinking" || b["type"] === "redacted_thinking";
const textBlock = (t: string): Block => ({ type: "text", text: t });

type AnthropicBlock = { type: string; text?: string; id?: string; name?: string; input?: Record<string, unknown> };
type AnthropicResponse = {
  content?: AnthropicBlock[];
  stop_reason?: string;
  usage?: Record<string, number | undefined>;
};

const anthropic: Provider = {
  keyEnv: "ANTHROPIC_API_KEY",
  start: (prompt) => [{ role: "user", content: [textBlock(prompt)] }],
  /**
   * Pruning rewrites earlier messages, and on models with preserved thinking a thinking block is only valid while
   * everything before it is unchanged, so thinking is dropped from the turns after the first rewritten message.
   */
  prepare(messages, keep) {
    const pruned = pruneOldScreenshots(messages, keep);
    if (pruned === messages) return messages;
    const first = pruned.findIndex((m, i) => m !== messages[i]);
    return pruned.map((m, i) => {
      const content = Array.isArray(m.content) ? (m.content as Block[]) : [];
      if (i <= first || m.role !== "assistant" || !content.some(isThinking)) return m;
      return { ...m, content: content.filter((b) => !isThinking(b)) };
    });
  },
  async call({ model, system, tools, messages, toolChoice, signal, key }) {
    const res = (await postJson(
      "https://api.anthropic.com/v1/messages",
      { "x-api-key": key, "anthropic-version": "2023-06-01" },
      {
        model,
        max_tokens: MAX_TOKENS,
        system,
        tools: tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema })),
        tool_choice: { type: toolChoice },
        messages,
      },
      signal,
    )) as AnthropicResponse;
    const content = res.content ?? [];
    const u = res.usage ?? {};
    return {
      message: content.length ? { role: "assistant", content } : null,
      calls: content
        .filter((b) => b.type === "tool_use")
        .map((b) => ({ id: b.id ?? "", name: b.name ?? "", args: b.input ?? {} })),
      text: content
        .filter((b) => b.type === "text")
        .map((b) => b.text ?? "")
        .join("\n"),
      stop: res.stop_reason ?? null,
      usage: {
        inputTokens: u["input_tokens"] ?? 0,
        outputTokens: u["output_tokens"] ?? 0,
        cacheReadTokens: u["cache_read_input_tokens"] ?? 0,
        cacheWriteTokens: u["cache_creation_input_tokens"] ?? 0,
      },
    };
  },
  results: (calls, results) => [
    {
      role: "user",
      content: calls.map((c, i) => ({
        type: "tool_result",
        tool_use_id: c.id,
        content: (results[i]?.content ?? []).map((b) =>
          b.type === "image"
            ? { type: "image", source: { type: "base64", media_type: b.mimeType, data: b.data } }
            : textBlock(b.text),
        ),
        ...(results[i]?.isError ? { is_error: true } : {}),
      })),
    },
  ],
  addText: (messages, text) => appendUserText(messages, text, "content", textBlock),
};

const parseArgsJson = (s: string | undefined): Record<string, unknown> => {
  try {
    const v: unknown = JSON.parse(s || "{}");
    return v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

type OpenAiToolCall = { id: string; function?: { name?: string; arguments?: string } };
type OpenAiResponse = {
  choices?: { message?: { content?: string | null; tool_calls?: OpenAiToolCall[] }; finish_reason?: string }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } };
};

const openai: Provider = {
  keyEnv: "OPENAI_API_KEY",
  start: (prompt) => [{ role: "user", content: [textBlock(prompt)] }],
  prepare: pruneOldScreenshots,
  async call({ model, system, tools, messages, toolChoice, signal, key }) {
    let base = process.env["OPENAI_BASE_URL"] ?? "https://api.openai.com/v1";
    while (base.endsWith("/")) base = base.slice(0, -1);
    const res = (await postJson(
      `${base}/chat/completions`,
      { authorization: `Bearer ${key}` },
      {
        model,
        messages: [{ role: "system", content: system }, ...messages],
        tools: tools.map((t) => ({
          type: "function",
          function: { name: t.name, description: t.description, parameters: t.inputSchema },
        })),
        tool_choice: toolChoice,
      },
      signal,
    )) as OpenAiResponse;
    const choice = res.choices?.[0];
    const msg = choice?.message ?? {};
    const toolCalls = Array.isArray(msg.tool_calls) ? msg.tool_calls : [];
    const u = res.usage ?? {};
    const hasReply = !!msg.content || toolCalls.length > 0;
    return {
      message: hasReply
        ? { role: "assistant", content: msg.content ?? null, ...(toolCalls.length ? { tool_calls: toolCalls } : {}) }
        : null,
      calls: toolCalls.map((c) => ({
        id: c.id,
        name: c.function?.name ?? "",
        args: parseArgsJson(c.function?.arguments),
      })),
      text: typeof msg.content === "string" ? msg.content : "",
      stop: choice?.finish_reason ?? null,
      usage: {
        inputTokens: u.prompt_tokens ?? 0,
        outputTokens: u.completion_tokens ?? 0,
        cacheReadTokens: u.prompt_tokens_details?.cached_tokens ?? 0,
      },
    };
  },
  // A tool message carries text only, so the screens follow in one user message.
  results(calls, results) {
    const out: Msg[] = calls.map((c, i) => ({
      role: "tool",
      tool_call_id: c.id,
      content: (results[i]?.isError ? "Error. " : "") + doneText(results[i]),
    }));
    const images = results.flatMap(imagesOf);
    if (images.length) {
      out.push({
        role: "user",
        content: [
          textBlock(images.length > 1 ? "The screens after your actions, in order:" : "The screen now:"),
          ...images.map((b) => ({ type: "image_url", image_url: { url: `data:${b.mimeType};base64,${b.data}` } })),
        ],
      });
    }
    return out;
  },
  addText: (messages, text) => appendUserText(messages, text, "content", textBlock),
};

/** Gemini's function parameters take an OpenAPI subset without additionalProperties. */
export function geminiSchema(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(geminiSchema);
  if (!schema || typeof schema !== "object") return schema;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(schema)) if (k !== "additionalProperties") out[k] = geminiSchema(v);
  return out;
}

type GeminiPart = {
  text?: string;
  thought?: boolean;
  functionCall?: { id?: string; name: string; args?: Record<string, unknown> };
};
type GeminiResponse = {
  candidates?: { content?: { parts?: GeminiPart[] }; finishReason?: string }[];
  promptFeedback?: { blockReason?: string };
  usageMetadata?: Record<string, number | undefined>;
};

const gemini: Provider = {
  keyEnv: "GEMINI_API_KEY",
  start: (prompt) => [{ role: "user", parts: [{ text: prompt }] }],
  prepare: pruneOldScreenshots,
  async call({ model, system, tools, messages, toolChoice, signal, key }) {
    const declarations = tools.map((t) => ({
      name: t.name,
      description: t.description,
      parameters: geminiSchema(t.inputSchema),
    }));
    const res = (await postJson(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      { "x-goog-api-key": key },
      {
        systemInstruction: { parts: [{ text: system }] },
        contents: messages,
        tools: [{ functionDeclarations: declarations }],
        toolConfig: { functionCallingConfig: { mode: toolChoice === "none" ? "NONE" : "AUTO" } },
        generationConfig: { maxOutputTokens: MAX_TOKENS },
      },
      signal,
    )) as GeminiResponse;
    const cand = res.candidates?.[0];
    // Sent back exactly as received: function calls carry thought signatures.
    const parts = cand?.content?.parts ?? [];
    const u = res.usageMetadata ?? {};
    return {
      message: parts.length ? { role: "model", parts } : null,
      calls: parts
        .filter((p) => p.functionCall)
        .map((p) => ({
          ...(p.functionCall!.id ? { id: p.functionCall!.id } : {}),
          name: p.functionCall!.name,
          args: p.functionCall!.args ?? {},
        })),
      text: parts
        .filter((p) => typeof p.text === "string" && !p.thought)
        .map((p) => p.text)
        .join("\n"),
      stop: cand?.finishReason ?? res.promptFeedback?.blockReason ?? null,
      usage: {
        inputTokens: u["promptTokenCount"] ?? 0,
        outputTokens: (u["candidatesTokenCount"] ?? 0) + (u["thoughtsTokenCount"] ?? 0),
        cacheReadTokens: u["cachedContentTokenCount"] ?? 0,
      },
    };
  },
  results: (calls, results) => [
    {
      role: "user",
      parts: [
        ...calls.map((c, i) => ({
          functionResponse: {
            name: c.name,
            ...(c.id ? { id: c.id } : {}),
            response: results[i]?.isError
              ? { error: textOf(results[i]) || "failed" }
              : { result: doneText(results[i]) },
          },
        })),
        ...results.flatMap(imagesOf).map((b) => ({ inlineData: { mimeType: b.mimeType, data: b.data } })),
      ],
    },
  ],
  addText: (messages, text) => appendUserText(messages, text, "parts", (t) => ({ text: t })),
};

export const API_PROVIDERS: Record<string, Provider> = {
  "anthropic-api": anthropic,
  "openai-api": openai,
  "gemini-api": gemini,
};

/** The environment variable holding a runner's key, for the up-front check. */
export const apiKeyEnv = (runner: string): string | undefined => API_PROVIDERS[runner]?.keyEnv;
