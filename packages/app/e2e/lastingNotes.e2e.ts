// The lasting changes' chips, the rival's move summary and the log's outline (#892), at 844x390 and 1280x800, on the
// real game view (e2e/notes/): a change in force shows as a chip under the status strip, a reaction firing pulses its
// chip and a change ending fades it, both only for their beat; the recap of SAE's move stays until the player taps
// it away, and "Show again" plays the move again; a log line outlines its countries on the map, which stays after the log closes. A
// lasting marker's chip (#920) comes in on the beat that sets it, names it, stays, and opens the card that set it.
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import { firstDeckCardName } from "@terminal-dusk/host/first-deck";
import { NOTES_TAP_GUARD_MS } from "../src/game/map/notesWatch.ts";
import { zoomDeep } from "./deepZoom.ts";
import { box, shoot } from "./measure.ts";
import { logButton } from "./menu.ts";
import type { NotesPage } from "./notes/notes.tsx";

async function openNotes(page: Page, speed: "normal" | "instant"): Promise<NotesPage> {
  await page.addInitScript((s) => localStorage.setItem("move.speed", s), speed);
  await page.goto("/e2e/notes/index.html");
  await expect(page.getByTestId("map-area")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate(() => (window as unknown as { notesPage: NotesPage }).notesPage);
}

const bring = (page: Page, what: "aiMove" | "fire" | "endModifier" | "setMarker"): Promise<void> =>
  page.evaluate((w) => (window as unknown as { notesPage: NotesPage }).notesPage[w](), what);

const chip = (page: Page, card: string): Locator => page.locator(`.lasting-chip[data-card="${card}"]`);
const summary = (page: Page): Locator => page.getByTestId("move-summary");
const lit = (page: Page): Promise<string[]> =>
  page
    .locator('[data-touched="true"]')
    .evaluateAll((markers) => markers.map((m) => (m as HTMLElement).dataset["country"] ?? "").sort());

/** Notes each value `data-beat` takes on any chip, on every frame the browser draws. */
async function noteBeats(page: Page): Promise<void> {
  await page.evaluate(() => {
    const beats = new Set<string>();
    const tick = (): void => {
      for (const el of document.querySelectorAll<HTMLElement>(".lasting-chip[data-beat]")) {
        beats.add(el.dataset["beat"] ?? "");
      }
      requestAnimationFrame(tick);
    };
    tick();
    Object.assign(window, { beats });
  });
}
const beats = (page: Page): Promise<string[]> =>
  page.evaluate(() => [...(window as unknown as { beats: Set<string> }).beats]);

type SeenLine = { line: string; summary: boolean };

/** Notes each beat line the page shows, and whether the move's summary stood beside it, as the DOM changes. */
async function noteLines(page: Page): Promise<void> {
  await page.evaluate(() => {
    const seen: SeenLine[] = [];
    const look = (): void => {
      const line = document.querySelector('[data-testid="beat-line"]');
      if (line === null) return;
      seen.push({
        line: line.textContent ?? "",
        summary: document.querySelector('[data-testid="move-summary"]') !== null,
      });
    };
    new MutationObserver(look).observe(document.body, { childList: true, subtree: true, characterData: true });
    look();
    Object.assign(window, { seenLines: seen });
  });
}
const seenLines = (page: Page): Promise<SeenLine[]> =>
  page.evaluate(() => (window as unknown as { seenLines: SeenLine[] }).seenLines);

/** Notes the time the move's summary is put on the page, to wait out the notes' tap guard (see `tappable`). */
async function noteSummaryAppears(page: Page): Promise<void> {
  await page.evaluate(() => {
    const look = (): void => {
      const at = (window as unknown as { summaryAt?: number }).summaryAt;
      const there = document.querySelector('[data-testid="move-summary"]') !== null;
      if (there && at === undefined) Object.assign(window, { summaryAt: performance.now() });
      if (!there && at !== undefined) Object.assign(window, { summaryAt: undefined });
    };
    new MutationObserver(look).observe(document.body, { childList: true, subtree: true });
    look();
  });
}

/**
 * Waits until the summary takes taps. A tap on a note added a moment ago is ignored on purpose (notesWatch.ts, #1028:
 * a finger already on its way to a country must not land on a note that appears under it), so a click as soon as the
 * summary shows does nothing. The guard runs NOTES_TAP_GUARD_MS from when the summary was put on the page.
 */
const tappable = (page: Page): Promise<unknown> =>
  page.waitForFunction((guard) => {
    const at = (window as unknown as { summaryAt?: number }).summaryAt;
    // One frame past the guard, as the page's own clock reads it in its own observer.
    return at !== undefined && performance.now() - at > guard + 16;
  }, NOTES_TAP_GUARD_MS);

test("a change in force stands as a chip under the strip, a tap opens its card, and it fits the screen", async ({
  page,
}, testInfo) => {
  const { modifier, reaction } = await openNotes(page, "normal");
  // From the frame alone, as after a reload.
  await expect(page.locator(".lasting-chip")).toHaveCount(2);
  const strip = await box(page.locator(".game-top"));
  const viewport = page.viewportSize()!;
  for (const card of [modifier, reaction]) {
    const b = await box(chip(page, card));
    expect(b.height).toBeGreaterThanOrEqual(44);
    expect(b.width).toBeGreaterThanOrEqual(44);
    expect(b.top).toBeGreaterThanOrEqual(strip.bottom - 1);
    expect(b.right).toBeLessThanOrEqual(viewport.width);
  }
  // The strip itself holds its place: its parts keep their sides.
  expect((await box(page.locator(".strip-middle"))).right).toBeLessThanOrEqual(viewport.width);
  await shoot(page, testInfo, "892", "chips");
  const name = (await chip(page, modifier).innerText()).trim();
  await chip(page, modifier).click();
  await expect(page.getByRole("dialog", { name })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name })).toBeHidden();
});

test("a reaction firing pulses its chip and a change ending fades it, each for its beat, and never at Instant", async ({
  page,
}) => {
  const { modifier, reaction } = await openNotes(page, "normal");
  await noteBeats(page);
  await bring(page, "fire");
  await expect.poll(() => beats(page)).toContain("pulse");
  await expect(chip(page, reaction)).not.toHaveAttribute("data-beat", /.+/);
  await bring(page, "endModifier");
  await expect.poll(() => beats(page)).toContain("fade");
  await expect(chip(page, modifier)).toHaveCount(0);
  await expect(chip(page, reaction)).toHaveCount(1);
});

test("a lasting marker's chip comes in pulsing on its beat, names it, stays, and opens the card that set it", async ({
  page,
}, testInfo) => {
  await openNotes(page, "normal");
  await noteBeats(page);
  const marker = page.locator('.lasting-chip[data-marker="union founded"]');
  await expect(marker).toHaveCount(0);
  await bring(page, "setMarker");
  await expect.poll(() => beats(page)).toContain("pulse");
  await expect(marker).toHaveText("Union founded");
  await expect(marker).not.toHaveAttribute("data-beat", /.+/);
  await expect(page.locator(".lasting-chip")).toHaveCount(3);
  const b = await box(marker);
  const strip = await box(page.locator(".game-top"));
  expect(b.height).toBeGreaterThanOrEqual(44);
  expect(b.width).toBeGreaterThanOrEqual(44);
  expect(b.top).toBeGreaterThanOrEqual(strip.bottom - 1);
  expect(b.right).toBeLessThanOrEqual(page.viewportSize()!.width);
  await shoot(page, testInfo, "920", "marker-chip");
  await expect(marker).toHaveAttribute("data-card", "e1-lio-001");
  await marker.click();
  await expect(page.getByRole("dialog", { name: firstDeckCardName("e1-lio-001") })).toBeVisible();
});

test("with the speed at Instant the chips follow the frame and nothing moves", async ({ page }) => {
  const { modifier, reaction } = await openNotes(page, "instant");
  await noteBeats(page);
  await bring(page, "fire");
  await bring(page, "endModifier");
  await expect(chip(page, modifier)).toHaveCount(0);
  await expect(chip(page, reaction)).toHaveCount(1);
  expect(await beats(page)).toEqual([]);
});

test("the recap of SAE's move stays under the strip until it is tapped away, and Show again plays the move again", async ({
  page,
}, testInfo) => {
  const { countries } = await openNotes(page, "normal");
  await noteSummaryAppears(page);
  await bring(page, "aiMove");
  await expect(summary(page)).toHaveCount(0);
  const text = `SAE played for 3 points: ${countries[0]!.name} +1, ${countries[1]!.name} +1.`;
  await expect(summary(page)).toHaveText(text);
  const b = await box(summary(page));
  const strip = await box(page.locator(".game-top"));
  expect(b.top).toBeGreaterThanOrEqual(strip.bottom - 1);
  expect(b.right).toBeLessThanOrEqual(page.viewportSize()!.width);
  expect(b.height).toBeGreaterThanOrEqual(44);
  if (page.viewportSize()!.width < 1200) {
    // On a phone with a yes/no's card up it is in the row between the banner and the map (else: summaryStrip.e2e.ts).
    expect(b.top).toBeGreaterThanOrEqual((await box(page.getByTestId("prompt"))).bottom - 1);
    expect(b.bottom).toBeLessThanOrEqual((await box(page.locator(".dm"))).top + 1);
  }
  await shoot(page, testInfo, "892", "summary");

  await noteLines(page);
  await tappable(page);
  const again = page.locator(".move-again");
  expect((await box(again)).height).toBeGreaterThanOrEqual(44);
  await again.click();
  // The move plays again with its beat line while the summary is away. At normal speed both can come and go between
  // two polls, so the page notes them as the DOM changes.
  await expect.poll(async () => (await seenLines(page)).length).toBeGreaterThan(0);
  expect((await seenLines(page)).every((seen) => !seen.summary)).toBe(true);
  await expect(summary(page)).toHaveText(text);
  await expect(page.getByTestId("beat-line")).toHaveCount(0);
  await tappable(page);
  await summary(page).click();
  await expect(summary(page)).toHaveCount(0);
});

test("a log line outlines its countries on the map, which stay outlined after the log closes, until Escape", async ({
  page,
}, testInfo) => {
  const { countries } = await openNotes(page, "instant");
  await bring(page, "aiMove");
  await expect(summary(page)).toBeVisible();
  const ids = countries.map((c) => c.id).sort();
  expect(await lit(page)).toEqual(ids);

  await logButton(page).click();
  const log = page.getByRole("dialog", { name: "Game log" });
  await expect(log).toBeVisible();
  // The move's lines sit together under SAE.
  await expect(log.locator("li[data-head]")).toHaveCount(1);
  await expect(log.locator("li[data-head]")).toHaveAttribute("data-head", "SAE");
  const outlines = log.getByRole("button", { name: "Outline this line's countries on the map" });
  await expect(outlines).toHaveCount(2);
  const b = await box(outlines.first());
  expect(b.width).toBeGreaterThanOrEqual(44);
  expect(b.height).toBeGreaterThanOrEqual(44);
  await outlines.last().click();
  await expect(outlines.last()).toHaveAttribute("aria-pressed", "true");
  await log.getByRole("button", { name: "Close", exact: true }).click();
  await expect(log).toBeHidden();
  expect(await lit(page)).toEqual([countries[1]!.id]);
  await shoot(page, testInfo, "892", "outline");
  await page.keyboard.press("Escape");
  await expect.poll(() => lit(page)).toEqual(ids);
});

test("zoomed in, the move's notes and the region header with its arrows never overlap, also when a line grows", async ({
  page,
}, testInfo) => {
  await openNotes(page, "normal");
  await bring(page, "aiMove");
  await expect(summary(page)).toBeVisible();
  await zoomDeep(page, page.getByTestId("map-area"));
  const lowest = async (): Promise<number> =>
    Math.max(
      ...(await page
        .locator(".dm-header, .dm-header button")
        .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().bottom))),
    );
  // On a large screen the notes stand below the header; on a phone, above the whole map, the header with it.
  const highest = async (): Promise<number> =>
    Math.min(
      ...(await page
        .locator(".dm, .dm-header, .dm-header button")
        .evaluateAll((els) => els.map((e) => e.getBoundingClientRect().top))),
    );
  const apart = async (): Promise<void> => {
    const notes = await box(page.locator(".move-notes"));
    if (page.viewportSize()!.width < 1200) expect(notes.bottom).toBeLessThanOrEqual((await highest()) + 1);
    else expect(notes.top).toBeGreaterThanOrEqual((await lowest()) - 1);
  };
  await apart();
  // A longer summary grows the notes, which still stand clear of the header.
  await summary(page).evaluate((el) => {
    el.textContent =
      (el.textContent ?? "") + " And a good deal more besides, so that the line wraps onto a second line.";
  });
  await apart();
  await shoot(page, testInfo, "972", "notes-below-header");
});
