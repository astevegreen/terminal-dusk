// The game server's tools (gameServer.ts): what the tester can do, as MCP tools. Each input runs through `act`, which
// performs it on the page, logs the state and answers with the screen.
import type { Page } from "@playwright/test";
import { VIEWPORT, scaleClick } from "./coords.ts";
import type { Size } from "./coords.ts";
import { pressPlan } from "./keys.ts";
import { nextFrames } from "./page.ts";
import { EMAIL_TOOL } from "./isolation.ts";
import type { Tool, ToolResult } from "./protocol.ts";

const CHORD_HOLD_MS = 50; // keys held together, so the page reads one chord
const MAX_KEYS = 20;
const MAX_TEXT = 200;
const MAX_SCROLL = 2000;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export type Text = (t: string) => ToolResult;
export type Act = (
  tool: string,
  args: Record<string, unknown>,
  note: unknown,
  doIt?: (p: Page) => Promise<unknown>,
) => Promise<ToolResult>;

const NOTE = {
  type: "string",
  description: "Optional: a sentence or two of thinking aloud to go with this action, instead of a separate note call.",
};
const schema = (properties: Record<string, object>, required: string[]) => ({
  type: "object",
  properties: { ...properties, note: NOTE },
  required,
  additionalProperties: false,
});

async function pressKeys(p: Page, keys: string[]): Promise<void> {
  for (const k of keys) {
    const plan = pressPlan(k);
    if (plan.held) {
      for (const part of plan.held) await p.keyboard.down(part);
      await sleep(CHORD_HOLD_MS);
      for (const part of [...plan.held].reverse()) await p.keyboard.up(part);
    } else {
      await p.keyboard.press(plan.key);
    }
    await nextFrames(p);
  }
}

export function gameTools({
  modelViewport,
  act,
  note,
  quit,
  readEmail,
}: {
  modelViewport: Size;
  act: Act;
  note: (t: string) => Promise<ToolResult>;
  quit: (reason: string) => Promise<ToolResult>;
  /** Given only to a tester who signs in by email. */
  readEmail?: (() => Promise<ToolResult>) | undefined;
}): Tool[] {
  const X = { type: "number", minimum: 0, maximum: modelViewport.width };
  const Y = { type: "number", minimum: 0, maximum: modelViewport.height };
  const SCREEN = `in screenshot pixels (the screen is ${modelViewport.width}x${modelViewport.height})`;
  const at = (x: unknown, y: unknown) => scaleClick(x, y, modelViewport, VIEWPORT);
  const str = (v: unknown): string => (typeof v === "string" ? v : "");
  return [
    {
      name: "look",
      description: "Look at the screen.",
      inputSchema: schema({}, []),
      run: (a) => act("look", {}, a["note"]),
    },
    {
      name: "press",
      description:
        'Press one or more keys in order, then see the screen. Key names: letters and digits ("a", "5"), "Enter", ' +
        '"Escape", "Space", "Tab", "Backspace", "ArrowUp"/"ArrowDown"/"ArrowLeft"/"ArrowRight", "F1"-"F12". ' +
        'Modifier combinations such as "Shift+Tab" or "Control+s"; two keys held at once, such as "ArrowUp+ArrowRight".',
      inputSchema: schema({ keys: { type: "array", items: { type: "string" }, minItems: 1, maxItems: MAX_KEYS } }, [
        "keys",
      ]),
      run: (a) => {
        const raw = a["keys"];
        const keys = Array.isArray(raw) ? raw.slice(0, MAX_KEYS).map(String) : [String(raw)];
        return act("press", { keys }, a["note"], (p) => pressKeys(p, keys));
      },
    },
    {
      name: "type_text",
      description: "Type some text (for example a name), then see the screen.",
      inputSchema: schema({ text: { type: "string", maxLength: MAX_TEXT } }, ["text"]),
      run: (a) => {
        const s = str(a["text"]).slice(0, MAX_TEXT);
        return act("type_text", { text: s }, a["note"], (p) => p.keyboard.type(s, { delay: 30 }));
      },
    },
    {
      name: "click",
      description: `Click a point on the screen, ${SCREEN}, then see the screen.`,
      inputSchema: schema({ x: X, y: Y, button: { type: "string", enum: ["left", "right"] } }, ["x", "y"]),
      run: (a) => {
        const v = at(a["x"], a["y"]);
        const button = a["button"] === "right" ? "right" : "left";
        const args = { x: a["x"], y: a["y"], viewportX: v.x, viewportY: v.y, button };
        return act("click", args, a["note"], (p) => p.mouse.click(v.x, v.y, { button }));
      },
    },
    {
      name: "hover",
      description: `Move the mouse to a point on the screen without clicking, ${SCREEN}, then see the screen.`,
      inputSchema: schema({ x: X, y: Y }, ["x", "y"]),
      run: (a) => {
        const v = at(a["x"], a["y"]);
        const args = { x: a["x"], y: a["y"], viewportX: v.x, viewportY: v.y };
        return act("hover", args, a["note"], (p) => p.mouse.move(v.x, v.y));
      },
    },
    {
      name: "scroll",
      description:
        `Turn the mouse wheel over a point on the screen, ${SCREEN}, then see the screen. ` +
        `deltaY is in pixels: positive scrolls down, negative up (at most ${MAX_SCROLL} either way).`,
      inputSchema: schema({ x: X, y: Y, deltaY: { type: "number", minimum: -MAX_SCROLL, maximum: MAX_SCROLL } }, [
        "x",
        "y",
        "deltaY",
      ]),
      run: (a) => {
        const v = at(a["x"], a["y"]);
        const d = Math.max(-MAX_SCROLL, Math.min(MAX_SCROLL, Math.round(Number(a["deltaY"]) || 0)));
        const args = { x: a["x"], y: a["y"], deltaY: d, viewportX: v.x, viewportY: v.y };
        return act("scroll", args, a["note"], async (p) => {
          await p.mouse.move(v.x, v.y);
          await p.mouse.wheel(0, d);
        });
      },
    },
    {
      name: "drag",
      description: `Press the left mouse button at one point, move to another and let go, ${SCREEN}, then see the screen.`,
      inputSchema: schema({ fromX: X, fromY: Y, toX: X, toY: Y }, ["fromX", "fromY", "toX", "toY"]),
      run: (a) => {
        const from = at(a["fromX"], a["fromY"]);
        const to = at(a["toX"], a["toY"]);
        const args = { fromX: a["fromX"], fromY: a["fromY"], toX: a["toX"], toY: a["toY"], from, to };
        return act("drag", args, a["note"], async (p) => {
          await p.mouse.move(from.x, from.y);
          await p.mouse.down();
          await p.mouse.move(to.x, to.y, { steps: 8 });
          await p.mouse.up();
        });
      },
    },
    {
      name: "note",
      description:
        "Think aloud without acting: a sentence or two about what you expect, notice, enjoy or find confusing.",
      inputSchema: {
        type: "object",
        properties: { text: { type: "string" } },
        required: ["text"],
        additionalProperties: false,
      },
      run: (a) => note(str(a["text"])),
    },
    {
      name: "quit",
      description: "Stop playing, and say honestly why.",
      inputSchema: {
        type: "object",
        properties: { reason: { type: "string" } },
        required: ["reason"],
        additionalProperties: false,
      },
      run: (a) => quit(str(a["reason"])),
    },
    ...(readEmail
      ? [
          {
            name: EMAIL_TOOL,
            description: "Check your email inbox on your phone, and read the newest message.",
            inputSchema: { type: "object", properties: {}, required: [], additionalProperties: false },
            run: () => readEmail(),
          },
        ]
      : []),
  ];
}
