// Region labels on the map (#773; standings since L8, #488), in the six-region game against the AI at both configured
// sizes (844x390 and 1280x800): on the whole map six labels, each in its region's button, none over a country, a home
// box or another label, even with the most each can say; a label changes once influence placed changes who controls a
// country; and zoomed in they give way to the region header. A screenshot of each size is saved in the test's output
// folder and attached.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { LABEL, labelSize } from "../src/game/map/layout.ts";
import { answerTowardPlacing, closeOpeningPanel, countryButtons, nextDecision, tapCountry } from "./answer.ts";
import { mapForm, tapRegion } from "./mapTaps.ts";
import { shoot } from "./measure.ts";
import { startSixRegionGame } from "./start.ts";

type Box = { left: number; top: number; right: number; bottom: number };

type Named = { name: string; box: Box };

/**
 * The labels (named after their regions), the things they must not cover (each country as drawn, its plaque or its
 * badge, not its larger see-through tap target (#772), and each home box), and the map's view.
 */
const boxesOnMap = (page: Page): Promise<{ labels: Named[]; things: Named[]; view: Box }> =>
  page.evaluate(() => {
    const boxOf = (el: Element): Box => {
      const { left, top, right, bottom } = el.getBoundingClientRect();
      return { left, top, right, bottom };
    };
    const named = (selector: string, name: (el: HTMLElement) => string) =>
      [...document.querySelectorAll<HTMLElement>(selector)]
        .filter((el) => el.getBoundingClientRect().width > 0)
        .map((el) => ({ name: name(el), box: boxOf(el) }));
    const country = (el: HTMLElement) => el.closest<HTMLElement>(".dm-marker")!.dataset["country"]!;
    return {
      labels: named(".dm-label", (el) => el.closest<HTMLElement>(".dm-region")!.dataset["region"]!),
      things: [
        ...named(".dm-marker .dm-plaque, .dm-marker .dm-badge", country),
        ...named(".dm-home", (el) => `${el.dataset["home"]} home`),
      ],
      view: boxOf(document.querySelector(".dm-view")!),
    };
  });

const meet = (a: Box, b: Box): boolean => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
const inside = (a: Box, view: Box): boolean =>
  a.left >= view.left && a.top >= view.top && a.right <= view.right && a.bottom <= view.bottom;

/** Every label that shares screen area with a country, a home box or another label, or reaches past the map's view. */
async function labelsInTheWay(page: Page): Promise<string[]> {
  const { labels, things, view } = await boxesOnMap(page);
  return labels.flatMap(({ name, box }) => [
    ...[...things, ...labels]
      .filter((other) => other.name !== name && meet(box, other.box))
      .map((other) => `${name} over ${other.name}`),
    ...(inside(box, view) ? [] : [`${name} past the view`]),
  ]);
}

/** Whether a tap at the middle of `button` reaches it, rather than something drawn over it (a decision card, say). */
const uncovered = (button: Locator): Promise<boolean> =>
  button.evaluate((el) => {
    const r = el.getBoundingClientRect();
    const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    return top !== null && el.contains(top);
  });

/** Each label as it reads: the region, then each side's level and points. */
const labelStandings = (map: Locator): Promise<string[]> =>
  map.locator(".dm-region").evaluateAll((regions) =>
    regions.map((region) => {
      const sides = [...region.querySelectorAll<HTMLElement>(".dm-chip-side")].map(
        (s) => `${s.dataset["side"]} ${s.dataset["level"]} ${s.querySelector(".dm-points")!.textContent}`,
      );
      return `${(region as HTMLElement).dataset["region"]}: ${sides.join(" | ")}`;
    }),
  );

/**
 * On a phone, checks that no label is wider than the room the layout keeps for it (LABEL in layout.ts), and that
 * each real box fits inside the size its region's label is planned at (labelSize in layout.ts, #905), whatever fonts
 * the system has.
 */
async function expectPlannedSizes(page: Page, map: Locator): Promise<void> {
  if (page.viewportSize()!.width >= 1000) return;
  for (const label of await map.locator(".dm-label").all())
    expect((await label.boundingBox())!.width, (await label.textContent())!).toBeLessThanOrEqual(LABEL.w);
  for (const { name, box } of (await boxesOnMap(page)).labels) {
    // Planned at the name the label shows (the layout's short one: "Eurasia" is one line), read from the page.
    const shown = await map.locator(`.dm-region[data-region="${name}"] .dm-label-name`).textContent();
    const planned = labelSize(shown!);
    expect(box.right - box.left, `${name} width`).toBeLessThanOrEqual(planned.w + 0.5);
    expect(box.bottom - box.top, `${name} height`).toBeLessThanOrEqual(planned.h + 0.5);
  }
}

/**
 * Writes the most a label can say into every label: one side holding every battleground (three pips) and the other
 * present (one), two-digit points, and "closed" on the three regions Escalation can close.
 */
const fillEveryLabel = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const closing = ["eastern-europe-central-asia", "east-south-asia", "europe"];
    for (const region of document.querySelectorAll<HTMLElement>(".dm-region")) {
      region.querySelectorAll(".dm-chip-side").forEach((side, i) => {
        const pips = Array.from({ length: i === 0 ? 3 : 1 }, () => {
          const pip = document.createElement("span");
          pip.className = "dm-pip";
          return pip;
        });
        side.querySelector(".dm-pips")!.replaceChildren(...pips);
        side.querySelector(".dm-points")!.textContent = "13";
      });
      if (closing.includes(region.dataset["region"]!)) {
        const closed = document.createElement("span");
        closed.className = "dm-label-closed";
        closed.textContent = "closed";
        region.querySelector(".dm-label")!.append(closed);
      }
    }
  });

test("six region labels sit on the whole map, each with both sides' points, over no country, home box or label", async ({
  page,
}, testInfo) => {
  const map = await startSixRegionGame(page, 1);
  // No panel lies over the map: the Details panel (L10, #490) starts closed.
  await expect(page.getByRole("dialog", { name: "Game details" })).toBeHidden();
  await map.getByRole("button", { name: "Whole map", exact: true }).click();
  await expect.poll(async () => (await mapForm(page)).whole).toBe(true);

  const labels = map.locator(".dm-label");
  await expect(labels).toHaveCount(6);
  for (const label of await labels.all()) await expect(label).toBeVisible();
  await expect.poll(() => labelsInTheWay(page)).toEqual([]);
  await expectPlannedSizes(page, map);
  // Every side names itself and ends with the region's points now, as the engine works them out.
  for (const text of await labelStandings(map))
    expect(text).toMatch(/: lio (none|present|ahead|all) \d+ \| sae (none|present|ahead|all) \d+$/);
  // A pip for each step of a side's level, and none for a side with no influence there.
  const pips = await map
    .locator(".dm-chip-side")
    .evaluateAll((sides) =>
      sides.map((s) => [(s as HTMLElement).dataset["level"]!, s.querySelectorAll(".dm-pip").length] as const),
    );
  for (const [level, count] of pips) expect(count, level).toBe(["none", "present", "ahead", "all"].indexOf(level));
  // A reader hears each region's standing in full.
  await expect(map.getByRole("button", { name: "Europe", exact: true })).toHaveAccessibleDescription(
    /^Europe, if it scored now: LIO .*; SAE .*\.$/,
  );
  await expect(page.getByRole("navigation", { name: "Region shown" })).toBeHidden();
  await shoot(page, testInfo, "773", "whole");

  await fillEveryLabel(page);
  expect(await labelsInTheWay(page)).toEqual([]);
  // The fullest standing a game shows (three pips against one, one-digit points: a six-region region scores at most
  // 8) still fits the sizes the labels are planned at (#1073: turn 1 now starts with standings to show).
  await page.evaluate(() => {
    for (const points of document.querySelectorAll(".dm-points")) points.textContent = "8";
  });
  await expectPlannedSizes(page, map);

  // Zoomed in, the labels give way to the header.
  await tapRegion(page, "Europe");
  await expect(page.getByRole("navigation", { name: "Region shown" })).toBeVisible();
  for (const label of await labels.all()) await expect(label).toBeHidden();
});

test("a label changes after influence is placed", async ({ page }, testInfo) => {
  const map = await startSixRegionGame(page);
  const prompt = page.getByTestId("prompt");
  const before = await labelStandings(map);
  expect(before).toHaveLength(6);
  // Play LIO's choices, placing influence in the same country while it can, until some label reads differently. A
  // placing's countries glow on the map (L7, #487); a card decision's choices are on the card lifted from the hand
  // strip (L6, #486); the choices after a play are on the card in play (#775); every other choice is a button
  // above the hand. Each tap waits until its answer is taken, as the tap returns before the redraw.
  // A Yes/No's big decision card may be as tall as the room between the strips (screen-layout.md note 2), so on the
  // phone it can lie over the map's "Whole map" (main's run of #1210). The loop waits for the next decision before it
  // checks, and ends only when that decision leaves "Whole map" clear, as a player answers the card first.
  const whole = map.getByRole("button", { name: "Whole map", exact: true });
  let target: string | undefined;
  for (let step = 0; step < 80; step++) {
    await nextDecision(page);
    await closeOpeningPanel(page);
    if ((await labelStandings(map)).join() !== before.join() && (await uncovered(whole))) break;
    if (/: place 1 influence/.test((await prompt.textContent()) ?? "")) {
      const glowing = await countryButtons(page)
        .locator("xpath=..")
        .evaluateAll((all) => all.map((li) => (li as HTMLElement).dataset["country"]!));
      if (target === undefined || !glowing.includes(target)) target = glowing[0];
      const taken = (await tapCountry(page, map.locator(`.dm-marker[data-country="${target}"] .dm-pick`))).taken;
      if (!taken) target = glowing.find((c) => c !== target);
      continue;
    }
    await answerTowardPlacing(page);
  }
  expect((await labelStandings(map)).join()).not.toBe(before.join());
  await whole.click();
  await shoot(page, testInfo, "773", "changed");
});
