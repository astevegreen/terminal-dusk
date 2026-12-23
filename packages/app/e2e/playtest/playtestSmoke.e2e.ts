// The AI playtest harness against the real app, with no model: the built app with the playtest read on
// (builtApp.ts { playtest: true }), opened through the harness's page module and its game server. The harness plays
// at the desktop size only, so the phone project skips it.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Browser } from "@playwright/test";
import { serveBuiltApp } from "../builtApp.ts";
import { testerEnv } from "./isolation.ts";
import { spawnGameServer } from "./mcpClient.ts";
import { openGame, readTruth } from "./page.ts";
import type { Pending } from "./page.ts";
import { gameServerVars } from "./session.ts";

const desktop = (): boolean => test.info().project.name.startsWith("desktop");

let app: Awaited<ReturnType<typeof serveBuiltApp>> | undefined;
test.beforeAll(async () => {
  if (desktop()) app = await serveBuiltApp({ playtest: true });
});
test.afterAll(async () => {
  await app?.stop();
});
test.beforeEach(() => {
  // Skipped on a phone, on purpose: the harness shows testers the 1280x800 desktop screen only (coords.ts VIEWPORT).
  test.skip(!desktop(), "the playtest harness plays at the desktop size only");
});

test("the harness opens the free game and reads its turn and decision, with a plant on the page", async () => {
  test.setTimeout(120_000);
  const pending: Pending = { dialogs: [], pageErrors: [], blocked: [] };
  const { browser, page } = await openGame({ gameUrl: app!.url, pending, seed: 668, tier: "easy", plant: "hide-turn" });
  try {
    expect(await readTruth(page)).toMatchObject({ inGame: false, screen: "home" });
    await expect(page.getByRole("radio", { name: "Easy" })).toBeChecked();
    await page.getByRole("button", { name: "Play the free game: The Thaw (Era 1)" }).click();
    await page.getByRole("button", { name: "Play as LIO" }).click();
    await expect.poll(async () => (await readTruth(page)).decisionId ?? null).not.toBeNull();
    const truth = await readTruth(page);
    expect(truth).toMatchObject({ inGame: true, screen: "game", side: "lio", turn: 1, era: "era-1", status: "active" });
    expect(typeof truth.decisionKind).toBe("string");
    expect(truth.planted).toBeGreaterThan(0);
    await expect(page.locator(".strip-turn")).toBeHidden();
    expect(pending.pageErrors).toEqual([]);
  } finally {
    await browser.close();
  }
});

test("a game that cannot be opened leaves no browser running", async () => {
  let browser: Browser | null | undefined;
  const opening = openGame({
    gameUrl: "http://127.0.0.1:1/",
    pending: { dialogs: [], pageErrors: [], blocked: [] },
    beforeLoad: (context) => {
      browser = context.browser();
      return Promise.resolve();
    },
  });
  await expect(opening).rejects.toThrow();
  expect(browser!.isConnected()).toBe(false);
});

test("the game server shows the tester the home page and logs the truth beside it", async () => {
  test.setTimeout(120_000);
  const outDir = mkdtempSync(join(tmpdir(), "td-playtest-smoke-"));
  const server = spawnGameServer({
    ...testerEnv(),
    ...gameServerVars({ gameUrl: app!.url, outDir, seed: 7, tier: "easy" }),
  });
  try {
    await server.initialize();
    const names = (await server.listTools()).map((t) => t.name);
    expect(names).toEqual(["look", "press", "type_text", "click", "hover", "scroll", "drag", "note", "quit"]);
    const look = await server.callTool("look", { note: "a first look" });
    expect(look.content.map((c) => c.type)).toEqual(["image"]);
    const quit = await server.callTool("quit", { reason: "smoke test" });
    expect(quit.content[0]).toMatchObject({ type: "text" });
    const lines = readFileSync(join(outDir, "actions.jsonl"), "utf8")
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l) as { tool: string; truth?: { screen?: string; inGame?: boolean } });
    expect(lines.map((l) => l.tool)).toEqual(["look", "note", "quit"]);
    expect(lines[0]!.truth).toMatchObject({ screen: "home", inGame: false });
  } finally {
    await server.close();
    rmSync(outDir, { recursive: true, force: true, maxRetries: 2 });
  }
});
