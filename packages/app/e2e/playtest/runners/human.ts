// The human runner: the owner plays the same instrumented game in a visible window (run.ts --runner human), as the
// baseline AI testers are set against.
//
// Listeners on the page report each key, click and wheel turn. Inputs that come close together (a quick double
// press, a click and a key) are one action: once the player pauses for QUIET_MS, the batch is logged to actions.jsonl
// with a screenshot and the real game state, in the shape the game server logs for an AI tester, so signals.ts reads
// both alike. There is no debrief; closing the window ends the run.
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import type { BrowserContext, Page } from "@playwright/test";
import { shoot, withoutCodes } from "../codes.ts";
import { openGame, readTruth } from "../page.ts";
import type { Pending } from "../page.ts";
import type { Truth } from "../signals.ts";
import type { GameSettings, PlaySessionResult } from "./types.ts";

export const QUIET_MS = 250;

// Runs in the page before the app's own scripts. Capture phase, so the app stopping an event can't hide it.
const LISTENER = `(() => {
  const send = (ev) => window.__playtestInput?.(ev);
  const MODS = ['Control', 'Shift', 'Alt', 'Meta'];
  addEventListener('keydown', (e) => {
    if (MODS.includes(e.key)) return;
    const mods = (e.ctrlKey ? 'Control+' : '') + (e.altKey ? 'Alt+' : '') + (e.metaKey ? 'Meta+' : '') +
      (e.shiftKey && e.key.length > 1 ? 'Shift+' : '');
    send({ kind: 'key', key: mods + (e.key === ' ' ? 'Space' : e.key) });
  }, true);
  addEventListener('mousedown', (e) => send({ kind: 'click', x: Math.round(e.clientX), y: Math.round(e.clientY), button: ['left', 'middle', 'right'][e.button] ?? 'left' }), true);
  addEventListener('wheel', (e) => send({ kind: 'scroll', deltaY: Math.round(e.deltaY) }), { capture: true, passive: true });
})();`;

export type Input =
  | { kind: "key"; key: string }
  | { kind: "click"; x: number; y: number; button: string }
  | { kind: "scroll"; deltaY: number };

/** Keys in order, a run of the same key written once with its count ("Tab×4"). */
export function collapseKeys(keys: string[]): string[] {
  const out: { key: string; n: number }[] = [];
  for (const k of keys) {
    const last = out.at(-1);
    if (last?.key === k) last.n++;
    else out.push({ key: k, n: 1 });
  }
  return out.map(({ key, n }) => (n > 1 ? `${key}×${n}` : key));
}

/** One logged action for a batch of inputs: a press when it holds keys, else a click, else a scroll. */
export function batchAction(inputs: Input[]): { tool: string; args: Record<string, unknown> } {
  const keys = inputs.flatMap((i) => (i.kind === "key" ? [i.key] : []));
  const clicks = inputs.filter((i): i is Extract<Input, { kind: "click" }> => i.kind === "click");
  const scrolls = inputs.filter((i): i is Extract<Input, { kind: "scroll" }> => i.kind === "scroll");
  const args: Record<string, unknown> = {};
  if (keys.length) args["keys"] = collapseKeys(keys);
  const last = clicks.at(-1);
  if (last) {
    Object.assign(args, { viewportX: last.x, viewportY: last.y, button: last.button });
    if (clicks.length > 1) args["clicks"] = clicks.length;
  }
  if (scrolls.length) args["deltaY"] = scrolls.reduce((sum, s) => sum + (s.deltaY ?? 0), 0);
  let tool = "scroll";
  if (keys.length) tool = "press";
  else if (clicks.length) tool = "click";
  return { tool, args };
}

export type HumanSession = {
  dir: string;
  game: GameSettings;
  opts: { timeoutMin: number; headless?: boolean };
  /** Plays instead of a person (the harness's own smoke check). */
  drive?: (page: Page) => Promise<void>;
};

/** Plays one session by hand. */
export async function playHuman({ dir, game, opts, drive }: HumanSession): Promise<PlaySessionResult> {
  mkdirSync(join(dir, "shots"), { recursive: true });
  const pending: Pending = { dialogs: [], pageErrors: [], blocked: [] };
  const log = (entry: Record<string, unknown>): void => {
    const safe = game.online?.email ? withoutCodes(entry) : entry;
    appendFileSync(join(dir, "actions.jsonl"), JSON.stringify({ t: new Date().toISOString(), ...safe }) + "\n");
  };
  let step = 0;
  let batch: Input[] = [];
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastTruth: Truth | null = null;
  let open = true;
  let chain = Promise.resolve();
  let page: Page | null = null;

  const record = async (inputs: Input[]): Promise<void> => {
    if (!open || !page) return;
    // No settle here: the quiet window already let the batch's effects play.
    try {
      const n = String(++step).padStart(4, "0");
      await shoot(page, join(dir, "shots", `${n}.jpg`));
      lastTruth = await readTruth(page);
      const events = {
        dialogs: pending.dialogs.splice(0),
        pageErrors: pending.pageErrors.splice(0),
        blocked: pending.blocked.splice(0),
      };
      log({ step, ...batchAction(inputs), shot: `shots/${n}.jpg`, truth: lastTruth, ...events });
    } catch {
      // the window closed while this batch was read; its inputs are lost with it
    }
  };
  const flush = (): void => {
    timer = null;
    const inputs = batch;
    batch = [];
    if (!inputs.length || !open) return;
    chain = chain.then(() => record(inputs));
  };
  const onInput = (ev: Input): void => {
    if (!open) return;
    batch.push(ev);
    if (timer) clearTimeout(timer);
    timer = setTimeout(flush, QUIET_MS);
  };

  const opened = await openGame({
    gameUrl: game.gameUrl,
    ...(game.kind ? { kind: game.kind } : {}),
    plant: game.plant ?? null,
    headless: opts.headless ?? false,
    pending,
    ...(game.seed === undefined ? {} : { seed: game.seed }),
    ...(game.tier ? { tier: game.tier } : {}),
    ...(game.online ? { online: game.online } : {}),
    beforeLoad: async (context: BrowserContext) => {
      await context.exposeBinding("__playtestInput", (_source: unknown, ev: Input) => onInput(ev));
      await context.addInitScript(LISTENER);
    },
  });
  const shown: Page = opened.page;
  page = shown;
  lastTruth = await readTruth(shown);
  log({ step, tool: "look", args: {}, shot: null, truth: lastTruth });

  const closed = new Promise<"closed">((resolveClosed) => {
    shown.on("close", () => resolveClosed("closed"));
    opened.browser.on("disconnected", () => resolveClosed("closed"));
  });
  const timeout = new Promise<"timeout">((resolveTimeout) =>
    setTimeout(() => resolveTimeout("timeout"), opts.timeoutMin * 60_000).unref(),
  );
  const driven = drive ? drive(shown).then(() => shown.close()) : null;
  const how = await Promise.race([closed, timeout, ...(driven ? [driven] : [])]);
  const ended = how === "timeout" ? "timeout" : "quit";
  if (timer) {
    clearTimeout(timer);
    flush();
  }
  await chain;
  open = false;
  log({ step, tool: "quit", reason: ended === "timeout" ? "time limit" : "window closed", truth: lastTruth });
  await opened.browser.close().catch(() => {});
  return { ended, turns: step, estCostUsd: 0, isolation: [], debrief: null, debriefRaw: null };
}
