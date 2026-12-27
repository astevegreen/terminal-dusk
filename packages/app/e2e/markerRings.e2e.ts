// The rings round the countries (playtest, 27 Dec 2026, numbers 1 and 5), on the card test page (cards/cards.tsx) while a
// realignment asks for a country: a ring never covers a neighbour's name or numbers, on the whole map and zoomed into
// Europe, and the country the keyboard is on wears dashes of their own colour in front of its neighbours. Each at
// 844x390 and 1280x800. With SHOTS_DIR set, the pictures are saved there, one for each era theme.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import type { CardsChange, CardsPage } from "./cards/cards.tsx";
import { tapRegion } from "./mapTaps.ts";
import { pulsesDone } from "./measure.ts";

const THEMES = ["terminal", "newsDesk", "dashboard"] as const;

async function askForACountry(page: Page): Promise<void> {
  await page.goto("/e2e/cards/index.html");
  await expect(page.getByTestId("hand")).toBeVisible();
  await page.evaluate((c) => (window as unknown as { cardsPage: CardsPage }).cardsPage.show(c), {
    ask: "realign",
    escalation: 2,
  } satisfies CardsChange);
  await expect(page.locator('.dm-marker[data-pick="glow"]').first()).toBeAttached();
  await pulsesDone(page);
}

/** Marks every glowing country as touched too, so both rings are measured. */
const touchAll = (page: Page): Promise<void> =>
  page.evaluate(() => {
    for (const m of document.querySelectorAll<HTMLElement>(".dm-marker")) m.dataset["touched"] = "true";
  });

/** Each ring that reaches a neighbour's words or numbers, as "<country> over <neighbour>: <its text>". */
const covering = (page: Page): Promise<string[]> =>
  page.evaluate(() => {
    const drawn = [...document.querySelectorAll<HTMLElement>(".dm-marker")].flatMap((marker) => {
      const box = [...marker.querySelectorAll<HTMLElement>(".dm-plaque, .dm-badge")].find(
        (el) => el.getBoundingClientRect().width > 0,
      );
      const layer = Number(getComputedStyle(marker).zIndex);
      return box === undefined ? [] : [{ name: marker.dataset["country"]!, box, layer }];
    });
    /** How far the rings outside a box reach, on screen. */
    const reach = (box: HTMLElement): number => {
      const zoom = box.getBoundingClientRect().width / box.offsetWidth;
      // Computed, each shadow reads "rgb(…) x y blur spread", with "inset" after it when it is drawn inside.
      const outside = getComputedStyle(box)
        .boxShadow.split("rgb")
        .slice(1)
        .filter((shadow) => !shadow.includes("inset"));
      const px = outside.map((shadow) => {
        const lengths = shadow.slice(shadow.indexOf(")") + 1).split("px");
        return Number(lengths[2]) + Number(lengths[3]);
      });
      return Math.max(0, ...px) * zoom;
    };
    /** Where the letters stand, not the boxes round them. */
    const lettersOf = (box: HTMLElement): { text: string; at: DOMRect }[] => {
      const found: { text: string; at: DOMRect }[] = [];
      const walk = document.createTreeWalker(box, NodeFilter.SHOW_TEXT);
      while (walk.nextNode()) {
        const range = document.createRange();
        range.selectNodeContents(walk.currentNode);
        const at = range.getBoundingClientRect();
        // An empty country's badge says only a dot, whose line is far taller than it is.
        if (at.width > 0 && walk.currentNode.textContent !== "·")
          found.push({ text: walk.currentNode.textContent ?? "", at });
      }
      return found;
    };
    return drawn.flatMap(({ name, box, layer }, order) => {
      const b = box.getBoundingClientRect();
      const far = reach(box);
      return (
        drawn
          // Only a marker drawn later, or on a higher layer, lies over another.
          .filter((other, at) => layer > other.layer || (layer === other.layer && order > at))
          .flatMap((other) =>
            lettersOf(other.box)
              // The letters' line is taller than they are: a quarter of it, above and below, is empty.
              .filter(
                ({ at }) =>
                  at.left < b.right + far &&
                  at.right > b.left - far &&
                  at.top + at.height / 4 < b.bottom + far &&
                  at.bottom - at.height / 4 > b.top - far,
              )
              .map(({ text }) => `${name} over ${other.name}: ${text}`),
          )
      );
    });
  });

const shot = async (page: Page, name: string): Promise<void> => {
  const dir = process.env["SHOTS_DIR"];
  if (dir !== undefined) await page.screenshot({ path: `${dir}/rings-${name}-${page.viewportSize()!.width}.png` });
};

test("no ring covers a neighbour's name or numbers, on the whole map or zoomed into Europe", async ({ page }) => {
  await askForACountry(page);
  await shot(page, "whole");
  expect(await covering(page)).toEqual([]);
  await touchAll(page);
  await shot(page, "whole-touched");
  expect(await covering(page)).toEqual([]);
  await tapRegion(page, "Europe");
  await expect(page.locator(".dm-world")).not.toHaveAttribute("data-whole", "true");
  await shot(page, "europe");
  expect(await covering(page)).toEqual([]);
});

test("the country the keyboard is on wears dashes of their own colour, in front of the others, in every era", async ({
  page,
}) => {
  await askForACountry(page);
  const france = page.locator('.dm-marker[data-country="france"]');
  await page.locator("body").press("Tab");
  const there = (): Promise<string | undefined> =>
    page.evaluate(() => document.activeElement?.closest<HTMLElement>(".dm-marker")?.dataset["country"]);
  for (let i = 0; i < 90 && (await there()) !== "france"; i++) await page.keyboard.press("Tab"); // NOSONAR: one Tab at a time
  expect(await there()).toBe("france");
  // The dashes go round this one country: the frame they are drawn on (inside a badge's larger button) is no larger than
  // its plaque or badge, and the button stays a tap target.
  const sizes = await france.evaluate((marker) => {
    const drawn = [...marker.querySelectorAll(".dm-plaque, .dm-badge")].map((el) => el.getBoundingClientRect());
    const box = drawn.find((r) => r.width > 0)!;
    const button = document.activeElement!.getBoundingClientRect();
    const frame = getComputedStyle(document.activeElement!, "::before");
    const inside = frame.content !== "none";
    const scale = button.width / (document.activeElement as HTMLElement).offsetWidth;
    const width = inside ? Number.parseFloat(frame.width) * scale : button.width;
    const height = inside ? Number.parseFloat(frame.height) * scale : button.height;
    return { wider: width - box.width, taller: height - box.height, tap: Math.min(button.width, button.height) };
  });
  // A large screen's plaque is 36 px tall in a 44 px tap area.
  expect(sizes.wider).toBeLessThanOrEqual(2);
  expect(sizes.taller).toBeLessThanOrEqual(10);
  expect(sizes.tap).toBeGreaterThanOrEqual(44);
  for (const theme of THEMES) {
    await page.evaluate((name) => {
      for (const el of document.querySelectorAll<HTMLElement>("[data-theme]")) el.dataset["theme"] = name;
    }, theme);
    const look = await france.evaluate((marker) => {
      const inside = getComputedStyle(document.activeElement!, "::before");
      const css = inside.content === "none" ? getComputedStyle(document.activeElement!) : inside;
      const layers = [...document.querySelectorAll(".dm-marker")]
        .filter((m) => m !== marker)
        .map((m) => Number(getComputedStyle(m).zIndex));
      const world = getComputedStyle(marker);
      const setting = (name: string): string => world.getPropertyValue(name).trim();
      return {
        style: css.outlineStyle,
        colour: css.outlineColor,
        inFront: Number(world.zIndex) > Math.max(...layers),
        others: ["--map-pick", "--map-touched", "--map-lio", "--map-sae"].map(setting),
        own: setting("--map-country-focus"),
      };
    });
    expect(look.style, theme).toBe("dashed");
    expect(look.inFront, theme).toBe(true);
    expect(look.others, theme).not.toContain(look.own);
    const [r, g, b] = [1, 3, 5].map((at) => Number.parseInt(look.own.slice(at, at + 2), 16));
    expect(look.colour, theme).toBe(`rgb(${r}, ${g}, ${b})`);
    await shot(page, `keyboard-${theme}`);
  }
});
