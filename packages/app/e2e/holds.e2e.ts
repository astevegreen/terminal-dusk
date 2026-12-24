// The lead cards panel's helper (holds.ts `closeOpeningPanel`), against a page of its own. The panel also clears itself
// at the next decision, which can fall between the helper's check and its click.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { closeOpeningPanel } from "./holds.ts";

const panelWith = (button: string): string => `<dialog open data-testid="opening-panel">${button}</dialog>`;

test("a lead cards panel that clears itself between the check and the click passes", async ({ page }) => {
  await page.setContent(panelWith("<button>Continue</button>"));
  const panel = page.getByTestId("opening-panel");
  const isVisible = panel.isVisible.bind(panel);
  // The next decision arrives just after the helper has seen the panel.
  panel.isVisible = async () => {
    const seen = await isVisible();
    await page.evaluate(() => document.querySelector("dialog")?.remove());
    return seen;
  };
  await closeOpeningPanel({ getByTestId: () => panel } as unknown as Page);
  await expect(page.getByTestId("opening-panel")).toHaveCount(0);
});

test("a lead cards panel whose Continue does nothing fails", async ({ page }) => {
  await page.setContent(panelWith("<button>Continue</button>"));
  await expect(closeOpeningPanel(page)).rejects.toThrow("toBeHidden");
});

test("a lead cards panel whose Continue cannot be clicked fails", async ({ page }) => {
  await page.setContent(panelWith("<button disabled>Continue</button>"));
  await expect(closeOpeningPanel(page)).rejects.toThrow("locator.click");
});
