// Older screenshots are replaced with a line of text before each API request (--keep-screenshots), so a long session
// doesn't resend every image.

export const OMITTED_SCREENSHOT = "[Earlier screenshot omitted to save context]";

/** A block of a message, in any provider's shape. */
export type Block = Record<string, unknown>;
/** A message of a conversation, in any provider's shape: Anthropic and OpenAI `content`, Gemini `parts`. */
export type Msg = { role: string; content?: unknown; parts?: unknown; [key: string]: unknown };

const isImage = (b: unknown): boolean => {
  if (!b || typeof b !== "object") return false;
  const block = b as Block;
  return block["type"] === "image" || block["type"] === "image_url" || "inlineData" in block;
};
function blockKey(m: Msg | null | undefined): "content" | "parts" | null {
  if (Array.isArray(m?.content)) return "content";
  if (Array.isArray(m?.parts)) return "parts";
  return null;
}
const nested = (b: unknown): b is Block & { content: unknown[] } =>
  !!b && typeof b === "object" && (b as Block)["type"] === "tool_result" && Array.isArray((b as Block)["content"]);

function countImages(blocks: unknown[]): number {
  let n = 0;
  for (const b of blocks) {
    if (isImage(b)) n++;
    else if (nested(b)) n += countImages(b.content);
  }
  return n;
}

/**
 * Keeps the newest `keepLast` screenshots and replaces each older one with a line of text. Images are counted in
 * Anthropic (`{type:'image'}`, also inside a tool_result), OpenAI (`{type:'image_url'}`) and Gemini (`{inlineData}`)
 * shapes; text, tool calls and their arguments are kept. The input is never changed: changed messages are copies, the
 * rest are the same objects. `keepLast` 0 keeps everything.
 */
export function pruneOldScreenshots<M extends Msg>(messages: M[], keepLast: number): M[] {
  if (!Number.isFinite(keepLast) || keepLast <= 0) return messages;
  let total = 0;
  for (const m of messages) {
    const k = blockKey(m);
    if (k) total += countImages(m[k] as unknown[]);
  }
  let drop = total - keepLast;
  if (drop <= 0) return messages;

  const replace = (blocks: unknown[], gemini: boolean): unknown[] => {
    let changed = false;
    const out = blocks.map((b) => {
      if (drop <= 0) return b;
      if (isImage(b)) {
        drop--;
        changed = true;
        return gemini ? { text: OMITTED_SCREENSHOT } : { type: "text", text: OMITTED_SCREENSHOT };
      }
      if (nested(b)) {
        const inner = replace(b.content, false);
        if (inner !== b.content) {
          changed = true;
          return { ...b, content: inner };
        }
      }
      return b;
    });
    return changed ? out : blocks;
  };

  return messages.map((m) => {
    if (drop <= 0) return m;
    const k = blockKey(m);
    if (!k) return m;
    const blocks = replace(m[k] as unknown[], k === "parts");
    return blocks === m[k] ? m : { ...m, [k]: blocks };
  });
}
