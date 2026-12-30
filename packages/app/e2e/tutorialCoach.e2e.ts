// The tutorial's coach beside the piece each step explains (#781; docs/design/screen-layout.md, "Tutorial coach"), at
// both screen sizes, on the built app. A whole free lesson is played and every step is measured as it shows: the panel
// wholly on screen, clear of the bars and never over the piece it points at, a ring round that piece, and its
// buttons at least 44 px. A second test fits the longest words behind Why?, and a third works OK, Why?, the "Coach" tab and End coaching by tap and keyboard (owner's decision on
// #781). The screenshots of a ringed step and a step with no ring are attached to the run.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
import { answerOnce, decisionOrGameOver, gameOverLine, liftedCard, stripChips, yourDecision } from "./answer.ts";
import { serveBuiltApp } from "./builtApp.ts";
import { PIECES, aboutOf, holdAiForMeasuring, measureSteps, overlaps, stepsOf } from "./coachMeasure.ts";
import type { Measured, Piece, Rect } from "./coachMeasure.ts";
import { expectNoPageScroll, expectTapTargets, shoot } from "./measure.ts";
import { fixRandom, instantMoves, playOpening } from "./start.ts";

type Words = { say: string | string[]; why?: string | string[] };
type Lesson = {
  chapters: { title: string; steps: (Words & { piece?: Piece })[] }[];
  after: { tips: Words[] };
};

const lesson = JSON.parse(
  readFileSync(new URL("../../content/tutorial/first-game.json", import.meta.url), "utf8"),
) as Lesson;

let app: Awaited<ReturnType<typeof serveBuiltApp>>;
test.beforeAll(async () => {
  app = await serveBuiltApp();
});
test.afterAll(async () => {
  await app.stop();
});
test.beforeEach(({ page }) => instantMoves(page));

async function openTutorial(page: Page): Promise<void> {
  await fixRandom(page, 647);
  await holdAiForMeasuring(page);
  await page.goto(app.url);
  await page.getByRole("button", { name: "Tutorial" }).click();
  await expect(page.locator(".tutorial-coach")).toBeVisible();
}

/** Plays the free lesson to its end, taking a screenshot of a ringed step, a step with no ring and the country. */
async function playLesson(page: Page, testInfo: TestInfo): Promise<string[]> {
  const coach = page.getByRole("status", { name: "Coach" });
  const ring = page.locator(".tutorial-ring");
  const shot = new Set<string>();
  const shootOnce = async (name: string): Promise<void> => {
    if (shot.has(name)) return;
    shot.add(name);
    await shoot(page, testInfo, "coach", name);
  };
  const shows = async (words: string): Promise<boolean> => (await coach.getByText(words).count()) > 0;
  const noRing = async (): Promise<boolean> =>
    (await coach.locator(".coaching-text").count()) > 0 && (await ring.isHidden());
  const over = gameOverLine(page);
  for (let step = 0; step < 200 && !(await over.isVisible()); step++) {
    await decisionOrGameOver(page);
    if (await over.isVisible()) break;
    if (await shows("About: your hand.")) await shootOnce("ringed");
    else if (await noRing()) await shootOnce("no-ring");
    // The map may have been left zoomed elsewhere: the step brings the country it names into view, and rings it.
    if (!shot.has("country") && (await shows("About: Mexico."))) {
      await expect(ring).toBeVisible();
      await shootOnce("country");
    }
    await answerOnce(page);
  }
  await expect(over).toBeVisible();
  return [...shot].sort((a, b) => a.localeCompare(b));
}

/** The panel is wholly on screen, 300 px wide, over no bar, and its buttons are tap targets. */
function expectPanel(step: Measured, viewport: { width: number; height: number }, where: string): void {
  const { panel } = step;
  expect(panel.left, where).toBeGreaterThanOrEqual(0);
  expect(panel.top, where).toBeGreaterThanOrEqual(0);
  expect(panel.right, where).toBeLessThanOrEqual(viewport.width);
  expect(panel.bottom, where).toBeLessThanOrEqual(viewport.height);
  expect(panel.width, where).toBe(300);
  for (const bar of step.bars) expect(overlaps(panel, bar), `${where}: over a bar`).toBe(false);
  // The countries it asks the player to tap stay uncovered, and nothing lies over its words (#1081).
  for (const glow of step.glowing) {
    const x = (glow.left + glow.right) / 2;
    const y = (glow.top + glow.bottom) / 2;
    const under = x > panel.left && x < panel.right && y > panel.top && y < panel.bottom;
    expect(under, `${where}: over a glowing country at ${Math.round(x)},${Math.round(y)}`).toBe(false);
  }
  for (const note of step.notes) expect(overlaps(panel, note), `${where}: meets a chip or banner`).toBe(false);
  expect(
    step.buttons.map((b) => b.name),
    where,
  ).toContain("OK");
  for (const b of step.buttons) {
    expect(b.height, `${where}: ${b.name}`).toBeGreaterThanOrEqual(44);
    expect(b.width, `${where}: ${b.name}`).toBeGreaterThanOrEqual(44);
  }
}

/** A step about a piece rings it, and the panel is never over it; a step about none has no ring. */
function expectRing(step: Measured, viewport: { width: number; height: number }, where: string): void {
  const { panel, ring, piece } = step;
  if (step.about === null) {
    expect(ring, `${where}: no piece, so no ring`).toBeNull();
    return;
  }
  if (piece) expect(overlaps(panel, piece), `${where}: over its piece`).toBe(false);
  // A country may be off the map's view when its step first shows; playLesson checks it on the whole map.
  const onBar = Object.values(PIECES).some((p) => p.name !== "Mexico" && step.about === `About: ${p.name}.`);
  if (!onBar && ring === null) return;
  expect(ring, `${where}: ringed`).not.toBeNull();
  expect(ring!.left, where).toBeLessThanOrEqual(piece!.left + 0.5);
  expect(ring!.top, where).toBeLessThanOrEqual(piece!.top + 0.5);
  expect(ring!.right, where).toBeGreaterThanOrEqual(Math.min(piece!.right, viewport.width) - 0.5);
  expect(ring!.bottom, where).toBeGreaterThanOrEqual(Math.min(piece!.bottom, viewport.height) - 0.5);
}

test("every step's panel is on screen beside its piece, never over it, with a ring round it (#781)", async ({
  page,
}, testInfo) => {
  test.setTimeout(240_000);
  await openTutorial(page);
  await measureSteps(page);
  // OK on the first box brings the bid's at once.
  await expect.poll(async () => (await stepsOf(page)).length).toBe(1);
  await page.locator(".tutorial-coach").getByRole("button", { name: "OK" }).click();
  expect(await playLesson(page, testInfo)).toEqual(["country", "no-ring", "ringed"]);
  // The lesson ends on the same Game over panel as any game, with a way to the replay, a new game and Home (#1084).
  const gameOver = page.getByTestId("game-over-panel");
  await expect(gameOver).toBeVisible();
  for (const name of ["See the replay", "New game", "Home"]) {
    await expect(gameOver.getByRole("button", { name })).toBeVisible();
  }

  // The last lesson's words show with it, never under it and never over its buttons (playtest round 3).
  const coach = page.locator(".tutorial-coach");
  await expect(coach.locator(".coaching-text")).toBeVisible();
  const spots = await page.evaluate(() => {
    const words = document.querySelector(".tutorial-coach .tutorial-coach-body")!.getBoundingClientRect();
    const at = document.elementFromPoint((words.left + words.right) / 2, (words.top + words.bottom) / 2);
    const buttons = [...document.querySelectorAll(".end-panel button")].filter((b) => b.getClientRects().length > 0);
    return {
      wordsOnTop: at?.closest(".tutorial-coach") !== null && at !== null,
      hidden: buttons
        .filter((b) => {
          const { left, right, top, bottom } = b.getBoundingClientRect();
          return document.elementFromPoint((left + right) / 2, (top + bottom) / 2)?.closest(".tutorial-coach");
        })
        .map((b) => b.textContent),
    };
  });
  expect(spots).toEqual({ wordsOnTop: true, hidden: [] });
  await shoot(page, testInfo, "coach", "game-over");
  if (page.viewportSize()!.width >= 1280) {
    const boxOf = async (part: typeof coach) =>
      (await part.evaluate((el) => el.getBoundingClientRect().toJSON())) as Rect;
    expect(overlaps(await boxOf(coach), await boxOf(gameOver)), "beside the Game over panel").toBe(false);
  }

  // Every box showed, naming its own piece, in the lesson's order, then the tips. The box on the map follows the
  // points left to place, so it may go on from Mexico to another battleground, or to none: then it stays on Mexico
  // and shows again without its "makes it yours" sentence (#1106).
  const steps = await stepsOf(page);
  const boxes = steps.filter((s) => s.chapter !== "Tip").map((s) => [s.chapter, s.about]);
  const wanted = lesson.chapters.flatMap((c) => c.steps.map((s) => [c.title, aboutOf(s.piece)]));
  const left = [...wanted];
  const followed = boxes.filter((b) => {
    if (b[0] !== left[0]?.[0] || b[1] !== left[0]?.[1]) return true;
    left.shift();
    return false;
  });
  expect(left, "lesson boxes not shown, in order").toEqual([]);
  for (const [title] of followed) expect(title).toBe("Playing for points");
  expect(steps.filter((s) => s.chapter === "Tip").length, "tips showed").toBeGreaterThanOrEqual(2);
  for (const step of steps) {
    const where = `${step.chapter}: ${step.text.slice(0, 40)}`;
    expectPanel(step, page.viewportSize()!, where);
    expectRing(step, page.viewportSize()!, where);
    // On a laptop there is always room for all of a step's words, so none is cut short to sit nearer its piece.
    if (page.viewportSize()!.width >= 1280) expect(step.cut, `${where}: words cut off`).toBeLessThanOrEqual(1);
  }
});

test("the panel with the lesson's longest words behind Why? open still fits and covers no button (#832)", async ({
  page,
}) => {
  await openTutorial(page);
  await playOpening(page); // the lead card's box shows at turn 1, after the opening (#1073)
  await yourDecision(page).waitFor();
  await page.locator(".tutorial-coach").getByRole("button", { name: "Why?" }).click();
  const every: Words[] = [...lesson.chapters.flatMap((c) => c.steps), ...lesson.after.tips];
  const longest = every
    .map((words) => [words.why ?? []].flat())
    .reduce((a, b) => (b.join("").length > a.join("").length ? b : a));
  // The words are the lesson's own; the panel's layout follows the page every frame, so it re-fits to them.
  await page.evaluate((paragraphs) => {
    const why = document.querySelector(".tutorial-coach .coaching-why")!;
    why.replaceChildren(...paragraphs.map((text) => Object.assign(document.createElement("p"), { textContent: text })));
  }, longest);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));
  const viewport = page.viewportSize()!;
  const measured = await page.evaluate(() => {
    const rect = (el: Element) => el.getBoundingClientRect().toJSON() as Rect;
    const panel = document.querySelector(".tutorial-coach")!;
    return {
      panel: rect(panel),
      bars: [...document.querySelectorAll(".game-top, .game-prompt, .game-bottom, .game-banner, .dm-tools")]
        .map(rect)
        .filter((bar) => bar.width > 0 && bar.height > 0),
      hand: rect(document.querySelector('[data-testid="hand"]')!),
      buttons: [...panel.querySelectorAll("button")]
        .filter((b) => b.getClientRects().length > 0)
        .map((b) => ({ name: b.textContent ?? "", ...rect(b) })),
    };
  });
  expect(measured.panel.left).toBeGreaterThanOrEqual(0);
  expect(measured.panel.top).toBeGreaterThanOrEqual(0);
  expect(measured.panel.right).toBeLessThanOrEqual(viewport.width);
  expect(measured.panel.bottom).toBeLessThanOrEqual(viewport.height);
  for (const bar of measured.bars) expect(overlaps(measured.panel as Rect, bar), "over a bar").toBe(false);
  expect(overlaps(measured.panel as Rect, measured.hand), "over the hand").toBe(false);
  expect(measured.buttons.map((b) => b.name)).toContain("OK");
  for (const b of measured.buttons) {
    expect(b.height, b.name).toBeGreaterThanOrEqual(44);
    expect(b.width, b.name).toBeGreaterThanOrEqual(44);
  }
});

test("OK folds the coach to a tab until the next step; End coaching ends it (#781)", async ({ page }) => {
  await openTutorial(page);
  await playOpening(page); // the lead card's box shows at turn 1, after the opening (#1073)
  const panel = page.locator(".tutorial-coach");
  const ring = page.locator(".tutorial-ring");
  const named = (name: string) => panel.getByRole("button", { name, exact: true });
  await yourDecision(page).waitFor();
  await expect(ring).toBeVisible();
  await expectTapTargets(page);
  // The panel wears the era's furniture colours.
  const era = await page.locator(".game").evaluate((game) => getComputedStyle(game).color);
  await expect(panel).toHaveCSS("color", era);

  // By tap.
  await named("OK").click();
  await expect(panel.locator(".coaching-text")).toBeHidden();
  await expect(ring).toBeHidden();
  await expect(named("Coach")).toBeFocused();
  await expectTapTargets(page);
  await named("Coach").click();
  await expect(panel.locator(".coaching-text")).toBeVisible();
  await expect(ring).toBeVisible();
  await expect(named("OK")).toBeFocused();

  // By keyboard: Enter folds, Space opens.
  await page.keyboard.press("Enter");
  await expect(named("Coach")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(named("OK")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(named("End coaching")).toBeFocused();

  // Why? opens the fuller words and closes them again.
  const why = panel.locator(".coaching-why");
  await expect(why).toHaveCount(0);
  await named("Why?").click();
  await expect(named("Why?")).toHaveAttribute("aria-expanded", "true");
  await expect(why).toBeVisible();
  await expectTapTargets(page);
  await named("Why?").click();
  await expect(why).toHaveCount(0);

  // Folded, the step's limits stay: another card's choices are still greyed out.
  await named("OK").click();
  const refused = stripChips(page).nth(1);
  await refused.click();
  // A refused choice is greyed and read as disabled, but stays tappable so it can say why (#916).
  await expect(liftedCard(page).locator("button:is(:disabled, [aria-disabled='true'])").first()).toBeVisible();
  await expect(named("Coach")).toBeVisible();
  await refused.click();
  // The next step opens the panel by itself.
  await answerOnce(page);
  await expect(panel.locator(".coaching-text")).toBeVisible();
  await expect(named("Coach")).toBeHidden();

  // End coaching, by keyboard: no more limits, nothing left to skip, and focus stays in the panel.
  await named("End coaching").focus();
  await page.keyboard.press("Enter");
  await expect(named("End coaching")).toHaveCount(0);
  await expect(named("OK")).toBeFocused();
  await expect(ring).toBeHidden();
  // The lesson's approved last line, not a placeholder (playtest round 1).
  await expect(panel).toContainText("That's the coaching. From here it's a normal game.");
  await yourDecision(page).waitFor();
  await expect(page.locator(`[data-testid="decision"] button:is(:disabled, [aria-disabled='true'])`)).toHaveCount(0);
  for (let i = 0; i < (await stripChips(page).count()); i++) {
    const chip = stripChips(page).nth(i);
    if ((await chip.getAttribute("aria-expanded")) !== "true") await chip.click();
    await expect(liftedCard(page).locator("button:is(:disabled, [aria-disabled='true'])")).toHaveCount(0);
  }
  await answerOnce(page);
  // The closing line folds away by itself once the game moves on, with no OK (playtest round 5).
  await expect(named("Coach")).toBeVisible();
  await expect(panel.getByText("That's the coaching.")).toBeHidden();
  await expect(page.getByText(/^AI refused:/)).toHaveCount(0);
  await expectNoPageScroll(page);
});
