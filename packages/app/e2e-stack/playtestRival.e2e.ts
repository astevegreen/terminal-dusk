// The AI playtest harness's scripted rival (#1238, e2e/playtest/rival.ts) against a tester's page driven here, with no
// model: each way the two can meet, then moves from both sides. Run as playtestOnline.e2e.ts says; without the stack it
// skips and says why.
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { signInTester } from "../e2e/playtest/accounts.ts";
import type { Tester } from "../e2e/playtest/accounts.ts";
import type { OnlineRole } from "../e2e/playtest/games.ts";
import { openSearch } from "../e2e/playtest/meeting.ts";
import { openGame, readTruth } from "../e2e/playtest/page.ts";
import { answerIfAsked, startRival } from "../e2e/playtest/rival.ts";
import type { Rival, RivalReport } from "../e2e/playtest/rival.ts";
import { serveGame } from "../e2e/playtest/serve.ts";
import { HOW_TO_START, stackKeys, whyUnavailable } from "../src/transport/test/localStack.ts";
import { userEmails } from "./runUsers.ts";

const keys = stackKeys();
const unavailable = await whyUnavailable(keys);
/** Moves the tester makes before it stops: enough for the rival to have answered in between. */
const TESTER_MOVES = 4;

let served: Awaited<ReturnType<typeof serveGame>> | undefined;
test.beforeAll(async () => {
  if (keys && unavailable === null) served = await serveGame("online", keys);
});
test.afterAll(async () => {
  await served?.stop();
});
test.beforeEach(() => {
  if (unavailable !== null) console.warn(`the online playtest rival: did not run: ${unavailable}. ${HOW_TO_START}`);
  // Skipped without the stack, on purpose, as phase4.e2e.ts is: CI has none, and a stopped stack is no failure.
  test.skip(unavailable !== null, `did not run: ${unavailable}`);
  test.setTimeout(240_000);
});

const press = (page: Page, name: string): Promise<void> => page.getByRole("button", { name, exact: true }).click();

/** Meets the rival as `role` says, through the tester's own screens. */
async function meet(page: Page, role: OnlineRole, code: string | null): Promise<void> {
  if (role === "join") {
    await page.getByLabel("Invite code").fill(code!);
    return press(page, "Join");
  }
  if (role === "ranked") {
    await press(page, "Find a ranked game");
    await press(page, "Slow");
    await press(page, "Search");
    return page.getByRole("button", { name: "Open the game", exact: true }).click({ timeout: 90_000 });
  }
  // The friend picks a side, so the rival has a question of its own to answer on the way in.
  await press(page, "My friend picks");
  await press(page, "Create game");
  await expect(async () => {
    await press(page, "Refresh");
    await page.getByRole("button", { name: "Open", exact: true }).click({ timeout: 2_000 });
  }).toPass({ timeout: 60_000 });
}

async function playAgainstRival(
  role: OnlineRole,
  check: (page: Page, tester: Tester) => Promise<void>,
  onPage?: (rivalPage: Page) => void,
) {
  const dir = mkdtempSync(join(tmpdir(), "td-playtest-rival-"));
  const gameUrl = served!.url;
  const tester = await signInTester(keys!, dir);
  let rival: Rival | undefined;
  let report: RivalReport | undefined;
  try {
    rival = await startRival({ gameUrl, keys: keys!, tester, role, dir, seed: 671, ...(onPage ? { onPage } : {}) });
    const pending = { dialogs: [], pageErrors: [], blocked: [] };
    const { browser, page } = await openGame({ gameUrl, kind: "online", online: tester.online, pending, seed: 670 });
    try {
      await press(page, "Play online");
      await meet(page, role, rival.code);
      await expect.poll(async () => (await readTruth(page)).online, { timeout: 60_000 }).toBe(true);
      await check(page, tester);
      expect(pending).toMatchObject({ pageErrors: [], blocked: [] });
    } finally {
      await browser.close();
    }
  } finally {
    report = await rival?.stop();
    await tester.remove();
    rmSync(dir, { recursive: true, force: true, maxRetries: 2 });
  }
  const left = await userEmails(keys!);
  // Only these two: other playtest tests run beside this one, with testers of their own.
  expect(left).not.toContain(tester.email);
  expect(left).not.toContain(rival.email);
  return report!;
}

async function tradeMoves(page: Page): Promise<void> {
  for (let i = 0; i < TESTER_MOVES; i++) {
    let seq: number | undefined;
    await expect(async () => {
      ({ seq } = await readTruth(page));
      expect(await answerIfAsked(page)).toBe(true);
    }).toPass({ timeout: 60_000 });
    await expect.poll(async () => (await readTruth(page)).seq!, { timeout: 30_000 }).toBeGreaterThan(seq!);
  }
}

test("host: the rival joins the tester's game by its code, picks a side and plays", async () => {
  const report = await playAgainstRival("host", tradeMoves);
  expect(report).toMatchObject({ role: "host", ended: "still playing", problems: [] });
  expect(report.answers).toBeGreaterThan(0);
});

test("join: the tester joins the rival's game with the code they are given, and the rival plays", async () => {
  const report = await playAgainstRival("join", tradeMoves);
  expect(report).toMatchObject({ role: "join", ended: "still playing", problems: [] });
  expect(report.answers).toBeGreaterThan(0);
});

test("ranked: the two are paired at the pace the tester chose, and the rival plays", async () => {
  const report = await playAgainstRival("ranked", async (page, tester) => {
    expect(await openSearch(keys!, tester.id)).toBeNull();
    await tradeMoves(page);
  });
  expect(report).toMatchObject({ role: "ranked", ended: "still playing", problems: [] });
  expect(report.answers).toBeGreaterThan(0);
});

test("ranked: a rival thrown back to the home page finds its search, then its game, again", async () => {
  let rivalPage: Page | undefined;
  const report = await playAgainstRival(
    "ranked",
    async (page) => {
      await rivalPage!.reload();
      await tradeMoves(page);
    },
    (page) => {
      rivalPage = page;
      // The moment its search is open, before the two are paired.
      const cancel = page.getByRole("button", { name: "Cancel search", exact: true });
      void cancel
        .waitFor({ timeout: 120_000 })
        .then(() => page.reload())
        .catch(() => {});
    },
  );
  expect(report).toMatchObject({ role: "ranked", ended: "still playing" });
  expect(report.answers).toBeGreaterThan(0);
});

test("a rival the tester never meets leaves quietly, and says so", async () => {
  const report = await playAgainstNobody();
  expect(report).toMatchObject({ role: "host", ended: "never met", answers: 0, problems: [] });
});

async function playAgainstNobody(): Promise<RivalReport> {
  const dir = mkdtempSync(join(tmpdir(), "td-playtest-rival-"));
  const tester = await signInTester(keys!, dir);
  try {
    const rival = await startRival({ gameUrl: served!.url, keys: keys!, tester, role: "host", dir, seed: 672 });
    return await rival.stop();
  } finally {
    await tester.remove();
    rmSync(dir, { recursive: true, force: true, maxRetries: 2 });
  }
}
