// The built app under its own security headers (securityHeaders.ts, served by `vite preview` as Cloudflare serves
// `_headers`): the home page and the pay page each arrive with their content security policy, and a game against
// the AI, its worker included, starts and plays with nothing the policy refuses. At phone and desktop sizes.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { appPolicy, payPolicy } from "../securityHeaders.ts";
import { answerOnce, decisionOrGameOver, questionOf } from "./answer.ts";
import { serveBuiltApp } from "./builtApp.ts";
import { fixRandom, instantMoves } from "./start.ts";

let app: Awaited<ReturnType<typeof serveBuiltApp>>;
test.beforeAll(async () => {
  app = await serveBuiltApp();
});
test.afterAll(async () => {
  await app.stop();
});
test.beforeEach(({ page }) => instantMoves(page));

/** Every content security policy refusal on the page, as the browser reports it. */
async function refusals(page: Page): Promise<string[]> {
  const seen: string[] = [];
  page.on("console", (message) => {
    if (/Content Security Policy/i.test(message.text())) seen.push(message.text());
  });
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (event) => {
      console.error(
        `Content Security Policy refused ${event.violatedDirective} ${event.blockedURI} at ${event.sourceFile}:${event.lineNumber}:${event.columnNumber} ${event.sample}`,
      );
    });
  });
  return seen;
}

test("the app arrives with its policy, and a game against the AI plays with nothing refused", async ({ page }) => {
  test.setTimeout(120_000);
  const refused = await refusals(page);
  await fixRandom(page, 1);
  const response = await page.goto(app.url);
  const headers = response?.headers() ?? {};
  // The e2e build has no Supabase project, so the app talks only to itself.
  expect(headers["content-security-policy"]).toBe(appPolicy(null));
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["x-content-type-options"]).toBe("nosniff");

  await page.getByRole("radio", { name: "Easy" }).check();
  await page.getByRole("button", { name: "Play the free game: The Thaw (Era 1)" }).click();
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toBeVisible();
  // A few answers, so the AI's worker answers too.
  for (let step = 0; step < 6; step++) {
    await decisionOrGameOver(page);
    await answerOnce(page);
  }
  await decisionOrGameOver(page);
  expect(refused).toEqual([]);
});

test("the pay page arrives with its own policy, which lets Paddle in", async ({ page }) => {
  const refused = await refusals(page);
  const response = await page.goto(`${app.url}pay/`);
  expect(response?.headers()["content-security-policy"]).toBe(payPolicy());
  await expect(page.getByText("There is nothing to pay for here.")).toBeVisible();
  expect(refused).toEqual([]);
});
