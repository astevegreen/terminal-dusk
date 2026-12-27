// The longest words of the 27 Dec 2026 playtest's fixes fit their places in every era's lettering, at 844x390, 1280x800
// and 1920x1080 (sizes.ts), and at 1200 wide, the narrowest large screen: the turn box's lines inside the box, the
// region header's longest standing line in one piece, and the warning that Credibility is still owed, whole in the thin
// banner and clear of the answers. On the strip's test page (strip/), whose era and frame the test sets.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { box, expectNoPageScroll, shoot } from "./measure.ts";
import { sizesFor } from "./sizes.ts";
import type { Size } from "./sizes.ts";
import { change, openStripPage } from "./stripPage.ts";

const ERAS = ["era-1", "era-2", "era-3"] as const;
const LONGEST = "LIO holds every battleground, 00 · SAE controls no country, 00 · closed";

const OWED = { open: "Last card:", shut: "no country open", extra: "the extra play are your last" } as const;

const sizes = (page: Page): Size[] => {
  const own = sizesFor(page);
  return own.length > 1 ? [{ width: 1200, height: 800 }, ...own] : own;
};

/** Each size with the page open at it, in each era. */
async function everywhere(page: Page, check: (where: string, size: Size, era: string) => Promise<void>): Promise<void> {
  await openStripPage(page);
  for (const size of sizes(page)) {
    await page.setViewportSize(size);
    for (const era of ERAS) {
      await change(page, { era });
      await page.evaluate(() => document.fonts.ready);
      await check(`${era} at ${size.width}`, size, era);
    }
  }
}

test("the turn box holds its lines, clear of its edges and of the pieces beside it", async ({ page }) => {
  await everywhere(page, async (where) => {
    const status = page.locator(".game-status");
    const button = await box(status.locator(".explain-button"));
    const lines = await status
      .locator(".strip-turn > *, .strip-era > *, .strip-credibility > *")
      .evaluateAll((all) =>
        all.map((el) => el.getBoundingClientRect().toJSON() as DOMRect).filter((r) => r.width > 1 && r.height > 1),
      );
    expect(lines.length, where).toBeGreaterThanOrEqual(3);
    for (const line of lines) {
      expect(line.top, where).toBeGreaterThanOrEqual(button.top + 1);
      expect(line.bottom, where).toBeLessThanOrEqual(button.bottom - 1);
      expect(line.left, where).toBeGreaterThanOrEqual(button.left);
      expect(line.right, where).toBeLessThanOrEqual(button.right);
    }
    // The boxes in the strip stand apart, in their order, inside the screen.
    const pieces = [".game-menu-button", '.side-chip[data-side="lio"]', ".game-status .explain-button"];
    pieces.push(
      ".track-score .explain-button",
      ".track-tech button",
      ".track-escalation",
      '.side-chip[data-side="sae"]',
    );
    let right = 0;
    for (const piece of pieces) {
      const b = await box(page.locator(`.game-top ${piece}`).first());
      expect(b.left, `${where}: ${piece}`).toBeGreaterThanOrEqual(right - 0.5);
      right = b.right;
    }
    expect(right, where).toBeLessThanOrEqual(page.viewportSize()!.width);
  });
});

test("the region header shows its longest standing line in one piece", async ({ page }) => {
  await everywhere(page, async (where) => {
    // The header is laid out, unseen, on the whole map too.
    const seen = await page.locator(".dm-header").evaluate((header, words) => {
      const line = header.querySelector(".dm-head-region > span")!;
      const before = line.textContent;
      line.textContent = words;
      const range = document.createRange();
      range.selectNodeContents(line);
      const text = range.getBoundingClientRect();
      const room = header.querySelector(".dm-head")!.getBoundingClientRect();
      line.textContent = before;
      return { text: text.width, room: room.width };
    }, LONGEST);
    expect(seen.text, where).toBeGreaterThan(0);
    expect(seen.text, where).toBeLessThanOrEqual(seen.room);
  });
});

test("the warning that Credibility is still owed shows whole under the question, clear of the answers", async ({
  page,
}, testInfo) => {
  await everywhere(page, async (where, size, era) => {
    for (const owed of ["open", "shut", "extra"] as const) {
      await change(page, { owed, era: era as (typeof ERAS)[number] });
      const warning = page.getByTestId("credibility-warning");
      await expect(warning).toContainText(OWED[owed]);
      await expect(warning, where).toBeInViewport({ ratio: 1 });
      const banner = await box(page.getByTestId("prompt"));
      const own = await box(warning);
      expect(own.bottom, where).toBeLessThanOrEqual(banner.bottom + 0.5);
      expect(banner.bottom, where).toBeLessThanOrEqual((await box(page.locator(".dm-tools"))).top + 0.5);
      const answer = page.getByTestId("decision").getByRole("button", { name: "Event first" });
      await expect(answer, where).toBeInViewport({ ratio: 1 });
      expect(own.bottom, where).toBeLessThanOrEqual((await box(answer)).top);
      await expectNoPageScroll(page);
      await shoot(page, testInfo, "27dec", `owed-${owed}-${era}-${size.width}`);
    }
  });
});
