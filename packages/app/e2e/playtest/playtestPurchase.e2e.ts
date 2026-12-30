// The AI playtest harness's `--game purchase` world, with no model (#1238): the buyer's page served as the harness
// serves it (serve.ts) and opened through its page module, with a stand-in for Paddle's checkout (paddleStandIn.ts).
// Desktop only, as the harness plays (coords.ts VIEWPORT).
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { ARRIVAL } from "../../src/purchases/purchaseText.ts";
import { GIFT_CODE, TEST_CARD } from "../buyer/shop.ts";
import { testerEnv } from "./isolation.ts";
import { spawnGameServer } from "./mcpClient.ts";
import { openGame, readTruth } from "./page.ts";
import type { Pending } from "./page.ts";
import { serveGame } from "./serve.ts";
import { gameServerVars } from "./session.ts";
import type { Action } from "./signals.ts";

const desktop = (): boolean => test.info().project.name.startsWith("desktop");

let served: Awaited<ReturnType<typeof serveGame>> | undefined;
test.beforeAll(async () => {
  if (desktop()) served = await serveGame("purchase");
});
test.afterAll(async () => {
  await served?.stop();
});
test.beforeEach(() => {
  // Skipped on a phone, on purpose: the harness shows testers the 1280x800 desktop screen only (coords.ts VIEWPORT).
  test.skip(!desktop(), "the playtest harness plays at the desktop size only");
  test.setTimeout(120_000);
});

/** Opens the harness's page, runs `play`, and checks that nothing broke and nothing tried to leave the app's server. */
async function asBuyer(play: (page: Page) => Promise<void>): Promise<void> {
  const pending: Pending = { dialogs: [], pageErrors: [], blocked: [] };
  const { browser, page } = await openGame({
    gameUrl: served!.url,
    kind: "purchase",
    pending,
    seed: 668,
    tier: "easy",
  });
  try {
    expect(await readTruth(page)).toMatchObject({ inGame: false, screen: "home" });
    expect((await readTruth(page)).bought).toBeUndefined();
    await play(page);
    expect(pending.pageErrors).toEqual([]);
    expect(pending.blocked).toEqual([]);
  } finally {
    await browser.close();
  }
}

async function openAccount(page: Page) {
  await page.getByRole("button", { name: "Play online" }).click();
  return page.getByRole("region", { name: "The Full Game" });
}

async function openCheckout(page: Page) {
  const account = await openAccount(page);
  await account.getByRole("button", { name: "Get the Full Game" }).click();
  const checkout = page.getByRole("dialog", { name: "Checkout" });
  await expect(checkout).toBeVisible();
  return checkout;
}

test("a tester pays with the test card, comes back and owns the full games", async () => {
  await asBuyer(async (page) => {
    const checkout = await openCheckout(page);
    expect(await readTruth(page)).toMatchObject({ screen: "dialog: Checkout" });
    await checkout.getByLabel("Email").fill("tester@example.com");
    await checkout.getByLabel("Card number").fill("4111 1111 1111 1111");
    await checkout.getByLabel("Expiry").fill("12/40");
    await checkout.getByLabel("Security code").fill("123");
    await checkout.getByRole("button", { name: "Pay" }).click();
    await expect(checkout.getByRole("alert")).toContainText("declined");
    expect((await readTruth(page)).bought).toBeUndefined();

    await checkout.getByLabel("Card number").fill(TEST_CARD);
    await checkout.getByRole("button", { name: "Pay" }).click();
    await expect(page.getByText(ARRIVAL.waiting)).toBeVisible();
    expect(await readTruth(page)).toMatchObject({ screen: "home", bought: "paid" });
    await expect(page.getByText(ARRIVAL.waiting)).toBeHidden({ timeout: 30_000 });

    await page.getByRole("button", { name: "Play 1991 to 2027", exact: true }).click();
    await expect(page.getByText(/^The 1991 to 2027 game: 11 turns/)).toBeVisible();
  });
});

test("an AI tester's own game server shows the stand-in checkout too", async () => {
  const outDir = mkdtempSync(join(tmpdir(), "td-playtest-purchase-"));
  // It starts on the pay page, where the app's checkout address leads.
  const gameUrl = new URL("/pay/?_ptxn=txn_test1", served!.url).href;
  const server = spawnGameServer({ ...testerEnv(), ...gameServerVars({ gameUrl, outDir, kind: "purchase" }) });
  try {
    await server.initialize();
    await server.callTool("look", {});
    const [look] = readFileSync(join(outDir, "actions.jsonl"), "utf8").trim().split("\n");
    expect((JSON.parse(look!) as Action).truth).toMatchObject({ screen: "dialog: Checkout" });
  } finally {
    await server.close();
    rmSync(outDir, { recursive: true, force: true, maxRetries: 2 });
  }
});

test("closing the checkout returns to a home that still sells the game, and Restore finds nothing", async () => {
  await asBuyer(async (page) => {
    const checkout = await openCheckout(page);
    await checkout.getByRole("button", { name: "Close checkout" }).click();
    const account = await openAccount(page);
    await expect(account.getByRole("button", { name: "Get the Full Game" })).toBeEnabled();
    await account.getByRole("button", { name: "Restore purchase" }).click();
    await expect(account.getByText("No purchase found on this account.")).toBeVisible();
    expect((await readTruth(page)).bought).toBeUndefined();
  });
});

test("a tester redeems the gift code, and Restore then finds the game", async () => {
  await asBuyer(async (page) => {
    const account = await openAccount(page);
    await account.getByRole("textbox", { name: "Redeem a gift code" }).fill(GIFT_CODE);
    await account.getByRole("button", { name: "Redeem", exact: true }).click();
    await expect(account.getByText("You own the Full Game.")).toBeVisible();
    expect(await readTruth(page)).toMatchObject({ bought: "gift" });
    await account.getByRole("button", { name: "Restore purchase" }).click();
    await expect(account.getByText("Your Full Game is restored.")).toBeVisible();
  });
});
