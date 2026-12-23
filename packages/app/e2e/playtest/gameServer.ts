// The playtester's only window on the game: an MCP server (protocol.ts) whose tools are a screen, a keyboard, a mouse
// and a notepad (gameTools.ts). It owns a Chromium page with the app (page.ts) and blocks every request off the app's
// own server and, online, its server stack. Separately, and never shown to the tester, it logs the real game state beside each action
// (`window.__tdPlaytest`, src/vsAi/playtestProbe.ts), so a confused note can be matched to the game.
//
// Env: PLAYTEST_GAME_URL (the page the tester starts on), PLAYTEST_OUT_DIR (where actions.jsonl and shots go),
//      PLAYTEST_GAME (free, full, purchase or online: which stand-ins answer the page),
//      PLAYTEST_CLOSED=1 (debrief: no browser, every tool says the game is closed),
//      PLAYTEST_IMG_WIDTH (width of the image the tester sees; 1280, full size, by default),
//      PLAYTEST_STALL_LIMIT (end the session after this many inputs in a row change nothing; 0 = never),
//      PLAYTEST_PLANT (a planted problem from plants.ts), PLAYTEST_SEED (the page's random numbers),
//      PLAYTEST_AI (the AI's difficulty: easy, medium or hard),
//      PLAYTEST_STACK_URL and PLAYTEST_SESSION_FILE (the online game: the server it plays on, the tester's sign-in),
//      PLAYTEST_EMAIL and PLAYTEST_MAIL_URL (a tester who signs in by email instead: their address, and the mail
//      catcher the read_email tool reads it from; no code is ever logged, see codes.ts).
//
// The game always lays out at 1280x800 and the shots on disk stay full size; the tester may see a scaled copy, and its
// points are scaled back.
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import type { Browser, Page } from "@playwright/test";
import { newestMail } from "../../e2e-stack/mail.ts";
import { shoot, withoutCodes } from "./codes.ts";
import { VIEWPORT, modelViewport } from "./coords.ts";
import { GAMES } from "./games.ts";
import { gameTools } from "./gameTools.ts";
import type { Text } from "./gameTools.ts";
import { EMAIL_TOOL } from "./isolation.ts";
import { openGame, readTruth, settle, watchPlaying } from "./page.ts";
import type { Pending } from "./page.ts";
import { serveStdio } from "./protocol.ts";
import type { ContentBlock, ToolResult } from "./protocol.ts";
import type { AiTier } from "./session.ts";
import { stateKey } from "./signals.ts";

const env = process.env;
const MODEL_VIEWPORT = modelViewport(env["PLAYTEST_IMG_WIDTH"]);
const MODEL_JPEG_QUALITY = 0.72;
const STALL_LIMIT = Math.max(0, Number.parseInt(env["PLAYTEST_STALL_LIMIT"] ?? "0", 10) || 0);
const closedMode = env["PLAYTEST_CLOSED"] === "1";
const plant = env["PLAYTEST_PLANT"] || null;
const gameUrl = env["PLAYTEST_GAME_URL"];
const outDir = env["PLAYTEST_OUT_DIR"];
const kind = GAMES.find((g) => g === env["PLAYTEST_GAME"]);
const seedText = env["PLAYTEST_SEED"];
const seed = seedText ? Number(seedText) : undefined;
const tier = (["easy", "medium", "hard"] as const).find((t) => t === env["PLAYTEST_AI"]) as AiTier | undefined;
const stackUrl = env["PLAYTEST_STACK_URL"];
const sessionFile = env["PLAYTEST_SESSION_FILE"];
const online = stackUrl ? { stackUrl, ...(sessionFile ? { sessionFile } : {}) } : undefined;
const address = env["PLAYTEST_EMAIL"];
const mailUrl = env["PLAYTEST_MAIL_URL"];
const inbox = address && mailUrl ? { address, mailUrl } : undefined;
const MAIL_WAIT_MS = 5_000; // a message still on its way when the tester looks
if (!closedMode && (!gameUrl || !outDir)) {
  process.stderr.write("PLAYTEST_GAME_URL and PLAYTEST_OUT_DIR are required\n");
  process.exit(2);
}

let browser: Browser | null = null;
let page: Page | null = null;
let resizerPage: Page | null = null; // a blank page of its own, never the game's
let step = 0;
let quit: string | null = null;
let stalled = false; // the stall stop ended the session
let lastKey: string | null = null;
let unchanged = 0; // inputs in a row that changed nothing
const pending: Pending = { dialogs: [], pageErrors: [], blocked: [] };

function log(entry: Record<string, unknown>): void {
  if (!outDir) return;
  const safe = inbox ? withoutCodes(entry) : entry;
  appendFileSync(join(outDir, "actions.jsonl"), JSON.stringify({ t: new Date().toISOString(), ...safe }) + "\n");
}

async function ensurePage(): Promise<Page> {
  if (page) return page;
  mkdirSync(join(outDir!, "shots"), { recursive: true });
  const opened = await openGame({
    gameUrl: gameUrl!,
    plant,
    pending,
    ...(kind ? { kind } : {}),
    ...(seed === undefined ? {} : { seed }),
    ...(tier ? { tier } : {}),
    ...(online ? { online } : {}),
  });
  browser = opened.browser;
  page = opened.page;
  if (MODEL_VIEWPORT.width < VIEWPORT.width) resizerPage = await browser.newPage();
  return page;
}

/** The full-size shot, scaled to what the tester sees, as base64 JPEG. */
async function forModel(buf: Buffer): Promise<string> {
  const b64 = buf.toString("base64");
  if (!resizerPage) return b64;
  const dataUrl = await resizerPage.evaluate(
    async ({ b64, width, height, quality }) => {
      const res = await fetch(`data:image/jpeg;base64,${b64}`);
      const bmp = await createImageBitmap(await res.blob());
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(bmp, 0, 0, width, height);
      bmp.close();
      return canvas.toDataURL("image/jpeg", quality);
    },
    { b64, ...MODEL_VIEWPORT, quality: MODEL_JPEG_QUALITY },
  );
  return dataUrl.slice(dataUrl.indexOf(",") + 1);
}

async function screen(p: Page): Promise<{ image: ContentBlock; shot: string }> {
  const n = String(++step).padStart(4, "0");
  const buf = await shoot(p, join(outDir!, "shots", `${n}.jpg`));
  return { image: { type: "image", data: await forModel(buf), mimeType: "image/jpeg" }, shot: `shots/${n}.jpg` };
}

type Moment = { image: ContentBlock; shot: string };
type Watched = { moments: Moment[]; lines: string[] };

/** Waits out a move that plays, as a player watches it: its lines, and a picture of each beat held long enough to read. */
async function watch(p: Page): Promise<Watched> {
  const seen: Moment[] = [];
  const picture = async () => {
    seen.push(await screen(p));
  };
  const lines = await watchPlaying(p, picture, online !== undefined);
  return { moments: seen, lines };
}

function drain(): Pending {
  const out = { dialogs: pending.dialogs, pageErrors: pending.pageErrors, blocked: pending.blocked };
  pending.dialogs = [];
  pending.pageErrors = [];
  pending.blocked = [];
  return out;
}

const text: Text = (t) => ({ content: [{ type: "text", text: t }] });
const closed = (): ToolResult => text("The game is closed; the session is over.");

async function closeBrowser(): Promise<void> {
  await browser?.close().catch(() => {});
  browser = null;
  page = null;
  resizerPage = null;
}

/** The tester's last inputs changed nothing for a while: the session ends, as a friend would take the laptop back. */
async function stallStop(): Promise<ToolResult> {
  stalled = true;
  log({ step, tool: "stall-stop", inputs: unchanged });
  await closeBrowser();
  return text("Your friend needs the computer back, so the session ends here. The game is closed; you can stop now.");
}

/** What the tester saw go by between their input and the screen now; nothing when no move played. */
function playedOut(moments: readonly Moment[], lines: readonly string[]): ContentBlock[] {
  if (moments.length === 0 && lines.length === 0) return [];
  const said = lines.length > 0 ? `these lines went by at the top of the screen: ${lines.join(" / ")}` : "you saw:";
  return [
    { type: "text", text: `While that played out, ${said}` },
    ...moments.map((m) => m.image),
    { type: "text", text: "The screen now:" },
  ];
}

/** Runs an input action, then shows the screen, as a player would see it. */
async function act(
  tool: string,
  args: Record<string, unknown>,
  note: unknown,
  doIt?: (p: Page) => Promise<unknown>,
): Promise<ToolResult> {
  if (closedMode || stalled) return closed();
  if (quit) return text("You have already stopped playing.");
  const p = await ensurePage();
  let { moments, lines }: Watched = { moments: [], lines: [] };
  if (doIt) {
    await doIt(p);
    await settle(p);
    ({ moments, lines } = await watch(p));
  }
  const { image, shot } = await screen(p);
  const events = drain();
  const truth = await readTruth(p);
  const played = {
    ...(moments.length > 0 ? { played: moments.map((m) => m.shot) } : {}),
    ...(lines.length > 0 ? { lines } : {}),
  };
  log({ step, tool, args, shot, ...played, truth, ...events });
  if (typeof note === "string" && note.trim()) log({ step, tool: "note", text: note.trim() });
  const key = stateKey(truth);
  if (doIt) unchanged = key !== null && key === lastKey ? unchanged + 1 : 0;
  lastKey = key;
  if (STALL_LIMIT && unchanged >= STALL_LIMIT) return stallStop();
  // A browser dialog is something a player would see, so say what it said.
  const content: ContentBlock[] = events.dialogs.map((d) => ({
    type: "text",
    text: `A browser pop-up said: "${d}". You pressed OK.`,
  }));
  content.push(...playedOut(moments, lines));
  content.push(image);
  return { content };
}

/** What the tester's inbox shows. Only that they looked, and whether there was anything, is logged. */
async function readInbox({ address: to, mailUrl: from }: { address: string; mailUrl: string }): Promise<ToolResult> {
  if (closedMode || stalled) return closed();
  if (quit) return text("You have already stopped playing.");
  let found = await newestMail(from, to);
  for (const end = Date.now() + MAIL_WAIT_MS; !found && Date.now() < end; found = await newestMail(from, to))
    await new Promise((r) => setTimeout(r, 250));
  log({ step, tool: EMAIL_TOOL, messages: found?.count ?? 0 });
  if (!found) return text("Your inbox is empty.");
  const { count, newest } = found;
  const heading = count === 1 ? "1 message in your inbox:" : `${count} messages in your inbox. The newest:`;
  return text([heading, "", `Subject: ${newest.subject}`, "", newest.text].join("\n"));
}

const tools = gameTools({
  readEmail: inbox && (() => readInbox(inbox)),
  modelViewport: MODEL_VIEWPORT,
  act,
  async note(t) {
    if (closedMode) return closed();
    log({ step, tool: "note", text: t });
    return text("Noted.");
  },
  async quit(reason) {
    if (closedMode || stalled) return closed();
    if (quit) return text("You have already stopped playing.");
    quit = reason;
    log({ step, tool: "quit", reason, truth: page ? await readTruth(page) : null });
    // Free Chromium before the debrief; the game is over for this tester.
    await closeBrowser();
    return text("You stopped playing. You can stop now.");
  },
});

serveStdio(
  { name: "game", version: "1.0.0", tools },
  {
    onClose: async () => {
      await browser?.close().catch(() => {});
      process.exit(0);
    },
  },
);
