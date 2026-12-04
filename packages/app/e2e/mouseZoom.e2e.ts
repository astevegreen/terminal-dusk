// A mouse never zooms the map by clicking, and the map is drawn sharp once a zoom settles (#877). The owner, 3 Dec
// 2026: "on the desktop version players can zoom in and out with the mouse wheel, so we should eliminate the click to
// zoom functionality because it is clunky" and "zooming in causes the country chits to become unreadable and fuzzy".
// Run at 844x390 and 1280x800 with a screen of device scale 3. Here the browser's mouse clicks; a finger's tap is
// mapTaps.ts's fingerTap, which still zooms. With ZOOM_SHOTS set to a folder it saves screenshots of the zoomed plaques.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { fingerTap, mapForm, nextFrames } from "./mapTaps.ts";
import { startSixRegionGame } from "./start.ts";

test.use({ deviceScaleFactor: 3 });

const SHOTS = process.env["ZOOM_SHOTS"];

/** The map's own words for its view, as the wrapper holds them. */
const viewOf = (area: Locator): Promise<string> =>
  area.locator(".dm-world").evaluate((el) => (el as HTMLElement).style.transform);

const centre = async (locator: Locator): Promise<{ x: number; y: number }> => {
  const b = (await locator.boundingBox())!;
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

/** Wheels in over the middle of the map until it is as close as it goes, and waits for the view to settle. */
async function zoomDeep(page: Page, area: Locator): Promise<void> {
  const at = await centre(area.locator(".dm-view"));
  await page.mouse.move(at.x, at.y);
  for (let i = 0; i < 40; i++) await page.mouse.wheel(0, -400);
  await expect.poll(async () => (await mapForm(page)).whole).toBe(false);
  await expect.poll(() => area.locator(".dm-world").evaluate((el) => (el as HTMLElement).style.willChange)).toBe("");
}

test("a mouse click on a region's area leaves the zoom as it was, and a finger's tap there still zooms", async ({
  page,
}) => {
  const area = await startSixRegionGame(page);
  await expect(area.locator(".dm-world")).toHaveAttribute("style", /transform/);
  const whole = await viewOf(area);
  const region = area.locator(".dm-region").first();
  await expect(region).toHaveCSS("cursor", "default");
  // The region's open ground: where nothing else is over it.
  const spot = await region.evaluate((el) => {
    const r = el.getBoundingClientRect();
    for (let y = r.top + 2; y < r.bottom; y += 6)
      for (let x = r.left + 2; x < r.right; x += 6) if (document.elementFromPoint(x, y) === el) return { x, y };
    return null;
  });
  expect(spot).not.toBeNull();
  await page.mouse.click(spot!.x, spot!.y);
  await nextFrames(page);
  expect(await viewOf(area)).toBe(whole);
  await fingerTap(page, spot!.x, spot!.y);
  await expect.poll(() => viewOf(area)).not.toBe(whole);
});

test("a mouse click on a country's badge opens its details and does not zoom", async ({ page }) => {
  // Only a phone's whole map draws badges, whose tap zooms (#772), so both projects check this at the phone's size.
  await page.setViewportSize({ width: 844, height: 390 });
  const area = await startSixRegionGame(page);
  await expect.poll(async () => (await mapForm(page)).form).toBe("badge");
  await expect(area.locator(".dm-world")).toHaveAttribute("style", /transform/);
  const whole = await viewOf(area);
  const marker = area.locator(".dm-marker").first();
  const name = (await marker.getAttribute("title"))!;
  const at = await centre(marker.locator(".dm-tap"));
  await page.mouse.click(at.x, at.y);
  await expect(area.getByRole("dialog", { name })).toBeVisible();
  expect(await viewOf(area)).toBe(whole);
});

test("once a wheel zoom settles the map no longer asks for will-change, and while it runs it does", async ({
  page,
}) => {
  const area = await startSixRegionGame(page);
  await expect(area.locator(".dm-world")).toHaveAttribute("style", /transform/);
  const world = area.locator(".dm-world");
  const asked = (): Promise<string> => world.evaluate((el) => getComputedStyle(el).willChange);
  await expect.poll(asked).toBe("auto");
  // A wheel turn and a look in the same moment: the view is still moving, whatever the machine's load (the wheel's
  // pause is 150 ms).
  const moving = await area.locator(".dm-view").evaluate((view) => {
    const r = view.getBoundingClientRect();
    view.dispatchEvent(
      new WheelEvent("wheel", { deltaY: -400, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 }),
    );
    return getComputedStyle(view.querySelector(".dm-world")!).willChange;
  });
  expect(moving).toBe("transform");
  const at = await centre(area.locator(".dm-view"));
  await page.mouse.move(at.x, at.y);
  await zoomDeep(page, area);
  expect(await asked()).toBe("auto");
  await nextFrames(page);
  if (SHOTS) {
    const size = page.viewportSize()!;
    await page.screenshot({ path: `${SHOTS}/zoomed-${size.width}x${size.height}.png` });
  }
});
