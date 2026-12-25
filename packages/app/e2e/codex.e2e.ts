// The Codex (#1106), at 844x390 and 1280x800, from the home menu: every card of every era opens with nothing cut off
// sideways, closed, with History open and with Full rules open; its controls are at least 44 px; the page itself never
// scrolls; and the keyboard goes from the eras to the list to the card's History and Full rules. Era 2 also lists the
// event that opens it, September 11, whose face shows its words and history at once. The home panel's player is free,
// so the later eras carry the "Full Game" note. Each tab lists exactly the cards and era events the content folders
// hold for it.
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { shoot } from "./cardsPage.ts";
import { expectNoPageScroll } from "./measure.ts";

const ERAS = ["The Thaw (Era 1)", "The Shock (Era 2)", "The Fracture (Era 3)", "Future cards"];

/** The tab that lists each era a content file can name. */
const TABS: Record<string, string> = {
  "era-1": ERAS[0]!,
  "era-2": ERAS[1]!,
  "era-3": ERAS[2]!,
  future: ERAS[3]!,
  "future-early": ERAS[3]!,
};

/**
 * The names each tab must list, read from the card and era event files themselves and not from the lists the game
 * builds its deck from, so a file left out of those lists is still missed here.
 */
function namesByTab(): Map<string, string[]> {
  const byTab = new Map<string, string[]>(ERAS.map((era) => [era, []]));
  for (const folder of ["cards", "eraEvents"]) {
    const root = fileURLToPath(new URL(`../../content/${folder}`, import.meta.url));
    for (const file of readdirSync(root, { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".json"))) {
      const { era, text } = JSON.parse(readFileSync(path.join(root, file), "utf8")) as {
        era?: string;
        text?: { name?: string };
      };
      const names = byTab.get(TABS[era ?? ""] ?? "");
      if (names === undefined || !text?.name)
        throw new Error(`${folder}/${file}: no name, or no Codex tab for its era`);
      names.push(text.name);
    }
  }
  return byTab;
}

async function openCodex(page: Page): Promise<void> {
  await page.goto("/");
  await page.getByRole("button", { name: "Codex", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Codex" })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

/** Opens every listed card in turn, with each disclosure, and says what is cut off or too small to tap. */
function measureEra(): { names: string[]; found: string[] } {
  const found: string[] = [];
  const cards = [...document.querySelectorAll<HTMLButtonElement>(".codex-card")];
  const cut = (where: string): void => {
    for (const el of document.querySelectorAll<HTMLElement>(
      ".codex-detail, .codex-face, .codex-face p, .codex-face summary, .codex-face :is(.hand-card-name, h2, h3)",
    ))
      if (el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) found.push(`${where}: ${el.className} is cut off`);
  };
  for (const card of cards) {
    // React draws a click at once, before the next line runs.
    card.click();
    const name = card.getAttribute("aria-label")!;
    const face = document.querySelector(".codex-face")!;
    const b = card.getBoundingClientRect();
    if (b.height < 44 || card.scrollWidth > card.clientWidth + 1) found.push(`${name}: its list row does not fit`);
    // An era's event has nothing to open: its words and history show at once.
    if (face.querySelector(".era-event-face") !== null) {
      cut(name);
      continue;
    }
    const history = face.querySelector<HTMLDetailsElement>(".card-history")!;
    const rules = face.querySelector<HTMLDetailsElement>(".card-rules-full")!;
    for (const [how, open] of [
      ["closed", null],
      ["History", history],
      ["Full rules", rules],
    ] as const) {
      history.open = open === history;
      rules.open = open === rules;
      cut(`${name} (${how})`);
      for (const summary of face.querySelectorAll("summary")) {
        const b = summary.getBoundingClientRect();
        if (b.width < 44 || b.height < 44) found.push(`${name} (${how}): a summary is ${b.width}x${b.height}`);
      }
    }
  }
  return { names: cards.map((card) => card.querySelector(".strip-chip-name")!.textContent), found };
}

test("every card can be read, with nothing cut off, and the screen itself never scrolls", async ({
  page,
}, testInfo) => {
  await openCodex(page);
  const expected = namesByTab();
  for (const era of ERAS) {
    await page.getByRole("radio", { name: era, exact: true }).check();
    const measured = await page.evaluate(measureEra);
    expect(measured.found, era).toEqual([]);
    expect(expected.get(era), era).not.toEqual([]);
    expect(measured.names.toSorted(), era).toEqual(expected.get(era)!.toSorted());
    await expectNoPageScroll(page);
  }
  for (const control of await page.locator(".codex-top button, .codex-eras label").all()) {
    const b = (await control.boundingBox())!;
    expect(b.height).toBeGreaterThanOrEqual(44);
    expect(b.width).toBeGreaterThanOrEqual(44);
  }
  await page.getByRole("radio", { name: ERAS[0]!, exact: true }).check();
  await shoot(page, testInfo, 1106, "codex-era1");
  await page.getByRole("radio", { name: ERAS[2]!, exact: true }).check();
  await expect(page.locator(".codex-note")).toContainText("Full Game");
  await page.locator(".card-history > summary").click();
  await shoot(page, testInfo, 1106, "codex-era3");
});

test("September 11 2001 is listed under Era 2, with its words and history whole", async ({ page }, testInfo) => {
  await openCodex(page);
  await page.getByRole("radio", { name: ERAS[1]!, exact: true }).check();
  await page.getByRole("button", { name: "September 11 2001, happens when Era 2 starts" }).click();
  const face = page.locator(".codex-face");
  await expect(face).toContainText("Happens when Era 2 starts");
  await expect(face.locator(".era-event-name")).toHaveText("September 11 2001");
  await expect(face.locator(".era-event-text")).toContainText("Era 2 starts. Escalation drops by 1");
  await expect(face.locator(".era-event-text")).toContainText("Iraq and Saudi Arabia only.");
  await expect(face.locator(".era-event-history")).toContainText("2,977 people were killed.");
  expect(await face.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(true);
  // What does not fit at once is reached by scrolling the panel, never lost below the screen.
  await face.locator(".era-event-history").scrollIntoViewIfNeeded();
  await expect(face.locator(".era-event-history")).toBeInViewport({ ratio: 1 });
  await expectNoPageScroll(page);
  await shoot(page, testInfo, 1106, "codex-september-11");
});

test("the keyboard goes from the eras to the list, along it, and on to History and Full rules", async ({ page }) => {
  await openCodex(page);
  await page.getByRole("radio", { name: ERAS[0]!, exact: true }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("radio", { name: ERAS[1]!, exact: true })).toBeChecked();
  const cards = page.getByRole("toolbar", { name: "Cards" }).getByRole("button");
  await page.keyboard.press("Tab");
  await expect(cards.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(cards.nth(1)).toBeFocused();
  await expect(cards.nth(1)).toHaveAttribute("aria-current", "true");
  // The side's stripe is on the row, thicker than a button's edge.
  const stripe = await cards.nth(1).evaluate((el) => parseFloat(getComputedStyle(el).borderLeftWidth));
  expect(stripe).toBeGreaterThanOrEqual(4);
  await page.keyboard.press("Tab");
  await expect(page.locator(".card-history > summary")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.locator(".card-rules-full > summary")).toBeFocused();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(page.getByRole("button", { name: "Codex", exact: true })).toBeVisible();
});
