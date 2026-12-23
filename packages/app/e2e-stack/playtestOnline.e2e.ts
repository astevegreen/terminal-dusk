// The AI playtest harness's `--game online` world, with no model (#1238): the built app served against the local stack
// as the harness serves it (e2e/playtest/serve.ts), with testers signed in as it signs them in (accounts.ts). Run as
// phase4.e2e.ts says, but it needs no sign-in emails. Without the stack it skips and says why.
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Browser, Page } from "@playwright/test";
import { answerOnce } from "../e2e/answer.ts";
import { removeLeftovers, signInTester } from "../e2e/playtest/accounts.ts";
import type { Tester } from "../e2e/playtest/accounts.ts";
import { testerEnv } from "../e2e/playtest/isolation.ts";
import { spawnGameServer } from "../e2e/playtest/mcpClient.ts";
import { openGame, readTruth } from "../e2e/playtest/page.ts";
import type { Pending } from "../e2e/playtest/page.ts";
import { serveGame } from "../e2e/playtest/serve.ts";
import { gameServerVars } from "../e2e/playtest/session.ts";
import { computeSignals } from "../e2e/playtest/signals.ts";
import type { Action, Truth } from "../e2e/playtest/signals.ts";
import { HOW_TO_START, makeUser, stackKeys, whyUnavailable } from "../src/transport/test/localStack.ts";
import { removeRun, userEmails } from "./runUsers.ts";

const keys = stackKeys();
const unavailable = await whyUnavailable(keys);

let served: Awaited<ReturnType<typeof serveGame>> | undefined;
let dirs: string[] = [];
let testers: Tester[] = [];
let browsers: Browser[] = [];

test.beforeAll(async () => {
  if (keys && unavailable === null) served = await serveGame("online", keys);
});
test.afterAll(async () => {
  await served?.stop();
});
test.beforeEach(() => {
  if (unavailable !== null) console.warn(`the online playtest world: did not run: ${unavailable}. ${HOW_TO_START}`);
  // Skipped without the stack, on purpose, as phase4.e2e.ts is: CI has none, and a stopped stack is no failure.
  test.skip(unavailable !== null, `did not run: ${unavailable}`);
  test.setTimeout(180_000);
});
test.afterEach(async () => {
  for (const browser of browsers) await browser.close();
  for (const tester of testers) await tester.remove();
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true, maxRetries: 2 });
  [browsers, testers, dirs] = [[], [], []];
});

async function newTester(): Promise<{ tester: Tester; dir: string }> {
  const dir = mkdtempSync(join(tmpdir(), "td-playtest-online-"));
  dirs.push(dir);
  const tester = await signInTester(keys!, dir);
  testers.push(tester);
  return { tester, dir };
}

/** A tester's page in the lobby, already signed in, and what went wrong on it. */
async function inLobby(seed: number): Promise<{ page: Page; pending: Pending; tester: Tester }> {
  const { tester } = await newTester();
  const pending: Pending = { dialogs: [], pageErrors: [], blocked: [] };
  const gameUrl = served!.url;
  const { browser, page } = await openGame({ gameUrl, kind: "online", online: tester.online, pending, seed });
  browsers.push(browser);
  expect(await readTruth(page)).toMatchObject({ inGame: false, screen: "home" });
  await page.getByRole("button", { name: "Play online" }).click();
  await expect(page.getByRole("heading", { name: "New game" })).toBeVisible();
  expect(await readTruth(page)).toMatchObject({ inGame: false, screen: "lobby" });
  return { page, pending, tester };
}

const inOnlineGame = async (page: Page): Promise<Truth> => {
  await expect.poll(async () => (await readTruth(page)).inGame, { timeout: 30_000 }).toBe(true);
  return readTruth(page);
};

test("two testers meet by invite code, and the harness reads each one's own side of the game", async () => {
  const host = await inLobby(668);
  const guest = await inLobby(669);
  await host.page.getByRole("button", { name: "I play LIO" }).click();
  await host.page.getByRole("button", { name: "Create game" }).click();
  const code = host.page.locator('section[aria-labelledby="lobby-new"] div > p').first();
  await expect(code).toBeVisible();
  await guest.page.getByLabel("Invite code").fill((await code.textContent())!.trim());
  await guest.page.getByRole("button", { name: "Join", exact: true }).click();
  const guestTruth = await inOnlineGame(guest.page);
  await expect(async () => {
    await host.page.getByRole("button", { name: "Refresh" }).click();
    await host.page.getByRole("button", { name: "Open", exact: true }).click({ timeout: 2_000 });
  }).toPass({ timeout: 30_000 });
  const hostTruth = await inOnlineGame(host.page);
  expect(hostTruth).toMatchObject({ online: true, status: "active", side: "lio" });
  expect(guestTruth).toMatchObject({ online: true, status: "active", side: "sae" });

  // Whoever is asked first answers on the real screen, and the harness sees the game move on.
  const [mover, before] = hostTruth.decisionId ? [host, hostTruth] : [guest, guestTruth];
  expect(before.decisionId).not.toBeNull();
  await answerOnce(mover.page);
  await expect
    .poll(async () => (await readTruth(mover.page)).seq ?? -1, { timeout: 30_000 })
    .toBeGreaterThan(before.seq!);
  const after = await readTruth(mover.page);
  const steps: Action[] = [{ screen: "lobby", inGame: false }, before, after].map((truth, i) => ({
    step: i + 1,
    tool: "click",
    truth,
  }));
  expect(computeSignals(steps).arc).toMatchObject({ lobby: 1, inGame: 2, onlineGame: 2 });

  for (const { pending } of [host, guest]) expect(pending).toMatchObject({ pageErrors: [], blocked: [] });
});

test("signing out lasts through a reload: the harness signs a tester in only once", async () => {
  const { page } = await inLobby(670);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "Play online" }).click();
  await expect(page.getByLabel("Email address")).toBeVisible();
  expect(await readTruth(page)).toMatchObject({ screen: "screen: Play online" });
});

test("an AI tester's own game server is signed in too, and holds no key to the stack", async () => {
  const { tester, dir } = await newTester();
  const vars = gameServerVars({ gameUrl: served!.url, outDir: dir, kind: "online", online: tester.online });
  const env = { ...testerEnv(), ...vars };
  // Compared here, not by a matcher, so a failure never prints the key.
  const holdsKey = Object.values(env).includes(keys!.serviceKey);
  expect(holdsKey).toBe(false);
  const server = spawnGameServer(env);
  try {
    await server.initialize();
    await server.callTool("look", {});
    await server.callTool("press", { keys: ["Tab"] });
    const lines = readFileSync(join(dir, "actions.jsonl"), "utf8").trim().split("\n");
    expect((JSON.parse(lines[0]!) as Action).truth).toMatchObject({ inGame: false, screen: "home" });
    // Nothing the harness logs may hold the sign-in or the service key.
    const { accessToken } = JSON.parse(readFileSync(tester.online.sessionFile!, "utf8")) as { accessToken: string };
    const leaked = [accessToken, keys!.serviceKey].some((secret) => lines.join("\n").includes(secret));
    expect(leaked).toBe(false);
  } finally {
    await server.close();
  }
});

test("a tester is gone once they stop, and a round clears up after one that was cut short", async () => {
  const stopped = (await newTester()).tester;
  const cutShort = (await newTester()).tester;
  await stopped.remove();
  expect(await userEmails(keys!)).not.toContain(stopped.email);
  expect(await userEmails(keys!)).toContain(cutShort.email);
  // Someone else on the stack, as its other tests make, is not a leftover.
  const other = await makeUser(keys!, "host");
  try {
    // Only among this test's own: other playtest tests run beside it, and their testers are still playing.
    await removeLeftovers(keys!, (email) => [cutShort.email, other.email].includes(email));
    const left = await userEmails(keys!);
    expect(left).not.toContain(cutShort.email);
    expect(left).toContain(other.email);
  } finally {
    await removeRun(keys!, [other.email]);
  }
});
