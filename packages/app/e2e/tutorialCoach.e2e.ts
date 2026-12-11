// The tutorial's coach beside the piece each step explains (#781; docs/design/screen-layout.md, "Tutorial coach"), at
// both screen sizes, on the built app. A whole free lesson is played and every step is measured as it shows: the panel
// wholly on screen, clear of the bars and never over the piece it points at, a ring round that piece, and Skip and
// Next at least 44 px. A second test works Next, the "Coach" tab and Skip by tap and keyboard (owner's decision on
// #781). The screenshots of a ringed step and a step with no ring are attached to the run.
import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import type { Page, TestInfo } from "@playwright/test";
import { answerOnce, decisionOrGameOver, gameOverLine, liftedCard, stripChips, yourDecision } from "./answer.ts";
import { serveBuiltApp } from "./builtApp.ts";
import { expectNoPageScroll, expectTapTargets, shoot } from "./measure.ts";
import { fixRandom, instantMoves, playOpening } from "./start.ts";

type Piece = string | { country: string } | { region: string };
type Lesson = {
  chapters: { title: string; steps: { piece?: Piece; say: string | string[] }[] }[];
  asides?: { say: string }[];
};

const lesson = JSON.parse(
  readFileSync(new URL("../../content/tutorial/first-game.json", import.meta.url), "utf8"),
) as Lesson;

/** What the panel calls a step's piece for a screen reader, and where that piece is on the page. */
const PIECES: Record<string, { name: string; selector: string }> = {
  hand: { name: "your hand", selector: '[data-testid="hand"]' },
  status: { name: "the status strip", selector: '[data-testid="status-bar"]' },
  banner: { name: "the question banner", selector: '[data-testid="prompt"]' },
  log: { name: "the Log button", selector: ".game-log-button" },
  mexico: { name: "Mexico", selector: '.dm-marker[data-country="mexico"]' },
};
const keyOf = (piece: Piece): string => (typeof piece === "string" ? piece : Object.values(piece)[0]!);
const aboutOf = (piece: Piece | undefined): string | null =>
  piece === undefined ? null : `About: ${PIECES[keyOf(piece)]!.name}.`;

type Rect = { left: number; top: number; right: number; bottom: number; width: number; height: number };
type Measured = {
  chapter: string;
  text: string;
  about: string | null;
  panel: Rect;
  ring: Rect | null;
  piece: Rect | null;
  bars: Rect[];
  buttons: { name: string; width: number; height: number }[];
};

/** From now on, measures each of the coach's steps in the page, on the frame after it first shows. */
async function measureSteps(page: Page): Promise<void> {
  await page.evaluate((pieces) => {
    const seen: Measured[] = [];
    const withAside: Measured[] = [];
    Object.assign(window, { coachSteps: seen, coachAsides: withAside });
    const rect = (el: Element): Rect => el.getBoundingClientRect().toJSON() as Rect;
    const measure = (): void => {
      const panel = document.querySelector(".tutorial-coach");
      const text = panel?.querySelector(".coaching-text")?.textContent;
      const chapter = panel?.querySelector(".coaching-chapter")?.textContent;
      const aside = panel?.querySelector(".coaching-aside")?.textContent;
      if (!panel) return;
      // The panel while an aside shows (#832), with or without a step's words: measured once per aside.
      const target = aside && !withAside.some((s) => s.text === aside) ? withAside : seen;
      if (target === seen && (!text || !chapter)) return;
      if (target === seen && seen.some((step) => step.chapter === chapter && step.text === text)) return;
      const about = panel.querySelector(".coaching .sr-only")?.textContent ?? null;
      const named = Object.values(pieces).find((p) => about === `About: ${p.name}.`);
      const piece = named ? document.querySelector(named.selector) : null;
      const ring = document.querySelector<HTMLElement>(".tutorial-ring")!;
      target.push({
        chapter: chapter ?? "",
        text: target === withAside ? aside! : text!,
        about,
        panel: rect(panel),
        ring: ring.hidden ? null : rect(ring),
        piece: piece && rect(piece),
        bars: [...document.querySelectorAll(".game-top, .game-prompt, .game-bottom, .game-banner, .dm-tools")]
          .map(rect)
          .filter((bar) => bar.width > 0 && bar.height > 0),
        buttons: [...panel.querySelectorAll("button")]
          .filter((b) => b.getClientRects().length > 0)
          .map((b) => ({ name: b.textContent ?? "", width: rect(b).width, height: rect(b).height })),
      });
    };
    new MutationObserver(() => requestAnimationFrame(measure)).observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    measure();
  }, PIECES);
}

const stepsOf = (page: Page): Promise<Measured[]> =>
  page.evaluate(() => (window as unknown as { coachSteps: Measured[] }).coachSteps);
const asidesOf = (page: Page): Promise<Measured[]> =>
  page.evaluate(() => (window as unknown as { coachAsides: Measured[] }).coachAsides);

/** Whether two boxes share any area; touching edges do not count. */
const overlaps = (a: Rect, b: Rect): boolean =>
  a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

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
  expect(
    step.buttons.map((b) => b.name),
    where,
  ).toContain("Next");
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
  if (step.about === aboutOf({ country: "mexico" }) && ring === null) return;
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
  expect(await playLesson(page, testInfo)).toEqual(["country", "no-ring", "ringed"]);

  const steps = await stepsOf(page);
  // Every step of every chapter showed, naming its own piece, in the lesson's order.
  expect(steps.map((s) => [s.chapter, s.about])).toEqual(
    lesson.chapters.flatMap((c) => c.steps.map((s) => [c.title, aboutOf(s.piece)])),
  );
  for (const step of steps) {
    const where = `${step.chapter}: ${step.text.slice(0, 40)}`;
    expectPanel(step, page.viewportSize()!, where);
    expectRing(step, page.viewportSize()!, where);
  }

  // An aside that happens to fire in this game (which ones do depends on the play) is a lesson line, and the panel
  // fits; the test below measures the worst case on purpose.
  const lines = new Set((lesson.asides ?? []).map((a) => a.say));
  for (const step of await asidesOf(page)) {
    const where = `aside: ${step.text.slice(0, 40)}`;
    expect(lines.has(step.text), `${where}: words from the lesson`).toBe(true);
    expectPanel(step, page.viewportSize()!, where);
    if (step.piece) expect(overlaps(step.panel, step.piece), `${where}: over its piece`).toBe(false);
  }
});

test("the panel with the longest lesson aside under the longest step still fits and covers no button (#832)", async ({
  page,
}) => {
  await openTutorial(page);
  await playOpening(page); // the lesson's first step shows at turn 1, after the opening (#1073)
  await yourDecision(page).waitFor();
  const longest = (lines: string[]): string => lines.reduce((a, b) => (b.length > a.length ? b : a), "");
  const say = longest(lesson.chapters.flatMap((c) => c.steps.map((s) => [s.say].flat().join("\n\n"))));
  const aside = longest((lesson.asides ?? []).map((a) => a.say));
  // The words are the lesson's own; the panel's layout follows the page every frame, so it re-fits to them.
  await page.evaluate(
    ([sayText, asideText]) => {
      const body = document.querySelector(".tutorial-coach .coaching")!;
      body.querySelector(".coaching-text")!.textContent = sayText!;
      body.querySelector(".coaching-aside")?.remove();
      const line = document.createElement("p");
      line.className = "coaching-aside";
      line.textContent = asideText!;
      body.append(line);
    },
    [say, aside],
  );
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
  expect(measured.buttons.map((b) => b.name)).toContain("Next");
  for (const b of measured.buttons) {
    expect(b.height, b.name).toBeGreaterThanOrEqual(44);
    expect(b.width, b.name).toBeGreaterThanOrEqual(44);
  }
});

test("Next folds the coach to a tab until the next step; Skip ends the coaching (#781)", async ({ page }) => {
  await openTutorial(page);
  await playOpening(page); // the lesson's first step shows at turn 1, after the opening (#1073)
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
  await named("Next").click();
  await expect(panel.locator(".coaching-text")).toBeHidden();
  await expect(ring).toBeHidden();
  await expect(named("Coach")).toBeFocused();
  await expectTapTargets(page);
  await named("Coach").click();
  await expect(panel.locator(".coaching-text")).toBeVisible();
  await expect(ring).toBeVisible();
  await expect(named("Next")).toBeFocused();

  // By keyboard: Enter folds, Space opens.
  await page.keyboard.press("Enter");
  await expect(named("Coach")).toBeFocused();
  await page.keyboard.press("Space");
  await expect(named("Next")).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(named("Skip")).toBeFocused();

  // Folded, the step's limits stay: another card's choices are still greyed out.
  await named("Next").click();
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

  // Skip, by keyboard: no more limits, nothing left to skip, and focus stays in the panel.
  await named("Skip").focus();
  await page.keyboard.press("Enter");
  await expect(named("Skip")).toHaveCount(0);
  await expect(named("Next")).toBeFocused();
  await expect(ring).toBeHidden();
  await expect(panel).toContainText("coaching is over");
  await yourDecision(page).waitFor();
  await expect(page.locator(`[data-testid="decision"] button:is(:disabled, [aria-disabled='true'])`)).toHaveCount(0);
  for (let i = 0; i < (await stripChips(page).count()); i++) {
    const chip = stripChips(page).nth(i);
    if ((await chip.getAttribute("aria-expanded")) !== "true") await chip.click();
    await expect(liftedCard(page).locator("button:is(:disabled, [aria-disabled='true'])")).toHaveCount(0);
  }
  await answerOnce(page);
  await expect(page.getByText(/^AI refused:/)).toHaveCount(0);
  await expectNoPageScroll(page);
});
