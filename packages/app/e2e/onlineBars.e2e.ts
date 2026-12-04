// The Online and Watch screens' strip and menu (L10, #490; #770), measured without the online stack on a test page
// (bars/) that draws the real OnlineGameView and WatchView from a real six-region frame. Their page lines (Back, the
// turn and deadline lines, "Watching" and who it waits for) wait in the status strip's menu. At 844x390, 1280x800 and
// 1920x1080 the strip stays slim with nothing pushed off it; in the menu Back and Details are whole tap targets and
// every line shows in full; and the thin banner holds the question on your turn, else the newest log line.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { questionOf } from "./answer.ts";
import { box, expectNoPageScroll, expectTapTargets } from "./measure.ts";
import { detailsItem, menuBody, openDetails, openMenu } from "./menu.ts";
import { isLarge, sizesFor, uiScale } from "./sizes.ts";

/** Whether an element's text shows in full: not cut short itself, nor by the menu it sits in, and wholly on screen. */
const whole = (line: Locator): Promise<boolean> =>
  line.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const clip = el.closest(".game-menu-body")!.getBoundingClientRect();
    return (
      el.scrollWidth <= el.clientWidth + 0.5 &&
      r.left >= clip.left - 0.5 &&
      r.right <= clip.right + 0.5 &&
      r.top >= clip.top - 0.5 &&
      r.bottom <= clip.bottom + 0.5 &&
      r.right <= window.innerWidth + 0.5 &&
      r.bottom <= window.innerHeight + 0.5
    );
  });

/** The strip's parts that stick out of it, by their text. */
const outsideTheBar = (page: Page): Promise<string[]> =>
  page.locator(".game-top").evaluate((bar) => {
    const b = bar.getBoundingClientRect();
    return [...bar.children]
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.left < b.left - 0.5 || r.right > b.right + 0.5 || r.right > window.innerWidth + 0.5;
      })
      .map((el) => el.textContent ?? "");
  });

const STATE = { "online-mine": "Your decision", "online-rival": "Waiting for the other side", watch: "Game active" };

for (const [view, state] of Object.entries(STATE)) {
  test(`${view}: the page's lines wait in the strip's menu, and nothing is pushed off the strip`, async ({ page }) => {
    // A stopped clock keeps the banner's newest line, which otherwise goes after 4 seconds.
    await page.clock.install({ time: new Date("2030-01-01T00:00:00Z") });
    await page.clock.pauseAt(new Date("2030-01-01T00:01:00Z"));
    for (const size of sizesFor(page)) {
      await page.setViewportSize(size);
      await page.goto(`/e2e/bars/index.html?view=${view}`);
      const top = page.locator(".game-top");
      await expect(top).toBeVisible();
      await expectNoPageScroll(page);

      const bar = await box(top);
      expect(bar.height, `${size.width}`).toBeLessThanOrEqual(isLarge(size) ? 52 * uiScale(size) + 0.5 : 44);
      expect(await outsideTheBar(page), `${size.width}`).toEqual([]);
      await expect(page.getByTestId("status-bar").getByRole("status")).toHaveText(state);
      // The page's Back (leave the game) is in the menu, not the strip. A watched game's step control, also named
      // Back (#780), is in the strip's Replay controls and is the only Back there.
      const strip = page.getByRole("button", { name: "Back", exact: true });
      await expect(strip).toHaveCount(view === "watch" ? 1 : 0);
      if (view === "watch")
        await expect(
          page.getByRole("navigation", { name: "Replay controls" }).getByRole("button", { name: "Back", exact: true }),
        ).toHaveCount(1);
      if (view === "online-mine") await expect(questionOf(page)).toBeInViewport({ ratio: 1 });
      else {
        const line = page.getByTestId("prompt").getByTestId("ticker");
        await expect(line).toBeInViewport({ ratio: 1 });
        expect((await box(line)).height).toBeGreaterThanOrEqual(44);
        expect((await box(line)).width).toBeGreaterThanOrEqual(160);
      }

      await openMenu(page);
      await expect(detailsItem(page)).toBeInViewport({ ratio: 1 });
      await expect(menuBody(page).getByRole("button", { name: "Back", exact: true })).toBeInViewport({ ratio: 1 });
      await expectTapTargets(page);

      // The page's own lines show in full: the turn or watching lines, and the deadline.
      const lines = menuBody(page).locator("p");
      await expect(lines).toHaveCount(2);
      for (const line of await lines.all()) expect(await whole(line), `${size.width}`).toBe(true);
      if (view === "watch") await expect(lines.first()).toHaveText("Watching");
      else await expect(lines.last()).toHaveText(/left, then one extra deadline$/);
      await expectNoPageScroll(page);
    }
  });
}

// The deadline's own line in the menu does not say whose it is, so the Details panel shows it in full: whose it is,
// the time left and the extra deadline still to come or used (#504). On the rival's turn it is the rival's.
const detailLines = {
  "online-mine": "Your deadline: 3 days 23 hours left, then one extra deadline",
  "online-rival": "SAE's deadline: 3 days 23 hours left, then one extra deadline",
  "online-used": "Your deadline: 3 days 23 hours left, and the extra deadline is used",
};
for (const [view, text] of Object.entries(detailLines)) {
  test(`${view}: Details shows the whole deadline, readable at every size`, async ({ page }) => {
    for (const size of sizesFor(page)) {
      await page.setViewportSize(size);
      await page.goto(`/e2e/bars/index.html?view=${view}`);
      await openDetails(page);
      const line = page.getByRole("dialog", { name: "Game details" }).getByTestId("deadline-detail");
      await expect(line).toHaveText(text);
      await expect(line, `${size.width}`).toBeInViewport({ ratio: 1 });
      const cut = await line.evaluate((el) => el.scrollWidth > el.clientWidth + 0.5);
      expect(cut, `${size.width} cut short`).toBe(false);
      await expectNoPageScroll(page);
    }
  });
}
