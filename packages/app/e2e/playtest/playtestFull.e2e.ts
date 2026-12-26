// The AI playtest harness's `--game full` world, with no model (#1238): the owner's page served as the harness serves
// it (serve.ts), opened through its page module, so a tester can reach both full games from the home page as a
// player does, and the harness reads where each one stands. Desktop only, as the harness plays (coords.ts VIEWPORT).
import { expect, test } from "@playwright/test";
import { openGame, readTruth } from "./page.ts";
import type { Pending } from "./page.ts";
import { serveGame } from "./serve.ts";

const desktop = (): boolean => test.info().project.name.startsWith("desktop");

let served: Awaited<ReturnType<typeof serveGame>> | undefined;
test.beforeAll(async () => {
  if (desktop()) served = await serveGame("full");
});
test.afterAll(async () => {
  await served?.stop();
});
test.beforeEach(() => {
  // Skipped on a phone, on purpose: the harness shows testers the 1280x800 desktop screen only (coords.ts VIEWPORT).
  test.skip(!desktop(), "the playtest harness plays at the desktop size only");
});

// Both start in 1991, Era 1; the 2025-2027 game reaches its future cards on turns 10 and 11 (content/scenarios/2025-2027.json).
const GAMES = [
  { button: "Play against the AI", note: /^First deck, the base game: 10 turns/ },
  { button: "Play 1991 to 2027", note: /^The 1991 to 2027 game: 11 turns/ },
] as const;

for (const { button, note } of GAMES) {
  test(`a tester on the owner's home reaches "${button}" and the harness reads its era and decision`, async () => {
    test.setTimeout(120_000);
    const pending: Pending = { dialogs: [], pageErrors: [], blocked: [] };
    const { browser, page } = await openGame({ gameUrl: served!.url, pending, seed: 668, tier: "easy" });
    try {
      expect(await readTruth(page)).toMatchObject({ inGame: false, screen: "home" });
      await page.getByRole("button", { name: button, exact: true }).click();
      // Until the app has read what the owner owns, the button leads to the free game (start.ts openOwnerGame).
      await expect(page.getByText(note)).toBeVisible();
      await page.getByRole("button", { name: "Play as LIO" }).click();
      await expect.poll(async () => (await readTruth(page)).decisionId ?? null).not.toBeNull();
      expect(await readTruth(page)).toMatchObject({
        inGame: true,
        screen: "game",
        side: "lio",
        era: "era-1",
        status: "active",
      });
      expect(pending.pageErrors).toEqual([]);
    } finally {
      await browser.close();
    }
  });
}
