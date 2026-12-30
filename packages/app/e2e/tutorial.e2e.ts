// The tutorial offline (#642, phase 5's gate "the tutorial passes offline"): a guest opens the first lesson, "Your
// first game" (#701), with the network off and is coached through its first card, with the cards the coach refuses
// greyed out. A second test plays the tutorial past Era 1 into turn 4, as every player's goes (owner, 27 Dec
// 2026): from turn 2 every choice is open and tips show, and no Full Game offer comes. The coach's box leaves the map's tools free to tap (#666); where it sits
// beside each step's piece is tutorialCoach.e2e.ts (#781). All run on the built app, as players get it (builtApp.ts).
import { expect, test } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import {
  answerOnce,
  decisionButtons,
  decisionOrGameOver,
  liftedCard,
  questionIdOf,
  stripChips,
  yourDecision,
} from "./answer.ts";
import { serveBuiltApp } from "./builtApp.ts";
import { box, expectNoPageScroll, expectTapTargets } from "./measure.ts";
import { fixRandom, instantMoves } from "./start.ts";
import { offerOn } from "./fullGameOffer.ts";

// The first lesson's words (packages/content/tutorial/first-game.json).
const LEAD_BOX = "The lead card";
const COACH = "You and SAE each pick a card in secret. Pick Maastricht Treaty: its event happens for you.";
/** The next box, once both opening events have happened: its title, and its words, whose points come from the game. */
const EVENT_BOX = "An event";
const EVENT = /^You have \d points?\. Press Place influence, then tap a glowing country\./;
/** The first card play's words, whose points come from the game. */
const FIRST_PLAY = "Now play NATO Enlargement 1999 for its points.";
/** The box on SAE's card, whose points come from the game. */
const ORDER = /^Choose Points first, so you spend \d points now/;
/** The first tip, as turn 2 starts: from there nothing is limited (owner, 24 Dec 2026). */
const BASICS = "That's the basics. From here you choose; tips appear when something new happens.";

let app: Awaited<ReturnType<typeof serveBuiltApp>>;
test.beforeAll(async () => {
  app = await serveBuiltApp();
});
test.afterAll(async () => {
  await app.stop();
});
test.beforeEach(({ page }) => instantMoves(page));

/** Answers whatever waits for LIO until `line` shows in the coach's corner. */
async function answerUntil(page: Page, line: Locator): Promise<void> {
  for (let step = 0; step < 60 && !(await line.isVisible()); step++) {
    await yourDecision(page).or(line).first().waitFor();
    if (await line.isVisible()) return;
    await answerOnce(page);
  }
  await expect(line).toBeVisible();
}

/**
 * A greyed choice looks unavailable without colour alone (a dashed edge), stays a focusable button read as disabled,
 * and says what the coach asks for instead in one line on the screen; tapping it answers nothing (#916).
 */
async function expectGreyedSaysWhy(page: Page, chips: Locator, cards: number): Promise<void> {
  const greyedButton = liftedCard(page).locator("button[aria-disabled='true']").first();
  if ((await greyedButton.count()) === 0) {
    for (let i = 0; i < cards; i++) {
      await chips.nth(i).click();
      if ((await greyedButton.count()) > 0) break;
    }
  }
  await expect(greyedButton).toBeVisible();
  await expect(greyedButton).toBeDisabled();
  expect(await greyedButton.evaluate((el) => getComputedStyle(el).borderTopStyle)).toBe("dashed");
  const why = page.locator(`[id="${await greyedButton.getAttribute("aria-describedby")}"]`);
  await expect(why).toHaveText(/^The coach asks for \S.*/);
  await expect(greyedButton).toHaveAttribute("title", (await why.textContent())!);
  const line = (await why.boundingBox())!;
  const viewport = page.viewportSize()!;
  expect(line.y >= 0 && line.y + line.height <= viewport.height && line.x + line.width <= viewport.width).toBe(true);
  const question = await questionIdOf(page);
  await greyedButton.click({ force: true });
  await expect(page.getByText(/Refused:/)).toHaveCount(0);
  expect(await questionIdOf(page)).toBe(question);
  await expect(decisionButtons(page).and(page.locator(":disabled"))).toHaveCount(0);
}

test("a guest plays the tutorial offline: the first lesson coaches the first card and greys the others", async ({
  page,
  context,
}) => {
  await fixRandom(page, 642);
  await page.goto(app.url);
  await expect(page.getByRole("button", { name: "Tutorial" })).toBeVisible();
  // The picture is its own chunk (#1149): it must have arrived before the network goes, as it has for any player.
  await expect(page.locator(".home-map .dm-picture[src]")).toBeVisible();
  await context.setOffline(true);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));

  // No sign-in: the guest opens it straight from Home.
  await page.getByRole("button", { name: "Tutorial" }).click();
  // The first lesson is the real one now, so the placeholder label (TutorialScreen.tsx) is gone.
  await expect(page.locator(".tutorial-coach")).toBeVisible();
  await expect(page.locator(".tutorial-coach .tutorial-label")).toHaveCount(0);
  const coach = page.getByRole("status", { name: "Coach" });
  await answerUntil(page, coach.getByText(COACH, { exact: true }));
  await expect(coach.getByText(LEAD_BOX, { exact: true })).toBeVisible();
  await expect(coach.getByText("4 of 9")).toBeVisible();
  await yourDecision(page).waitFor();

  // A choice the coach refuses is greyed out, never hidden: every card stays in the hand, and only Maastricht
  // Treaty's pick can be tapped.
  const chips = stripChips(page);
  const cards = await chips.count();
  expect(cards, "the whole hand shows").toBeGreaterThan(1);
  let tappable = 0;
  let greyed = 0;
  for (let i = 0; i < cards; i++) {
    const chip = chips.nth(i);
    if ((await chip.getAttribute("aria-expanded")) !== "true") await chip.click();
    const buttons = liftedCard(page).getByRole("button");
    for (let b = 0; b < (await buttons.count()); b++)
      if (await buttons.nth(b).isDisabled()) greyed++;
      else tappable++;
  }
  expect({ tappable, greyedSome: greyed > 0 }).toEqual({ tappable: 1, greyedSome: true });

  await expectGreyedSaysWhy(page, chips, cards);

  // Pick it: the coach moves on to the next step.
  await answerOnce(page);
  await answerUntil(page, coach.getByText(EVENT));
  await expect(coach.getByText(EVENT_BOX, { exact: true })).toBeVisible();
  await expect(page.getByText(/^AI refused:/)).toHaveCount(0);
  await expect(page.getByText("Game over")).toHaveCount(0);

  // The coach names the buttons by their own words (playtest round 6).
  const inPlay = page.locator(".game-played:visible");
  await yourDecision(page).waitFor();
  await expect(inPlay.getByRole("button", { name: "Place influence" })).toBeEnabled();
  await answerUntil(page, coach.getByText(ORDER));
  await yourDecision(page).waitFor();
  await expect(inPlay.getByRole("button", { name: "Points first" })).toBeEnabled();
  await expect(inPlay.getByRole("button", { name: "Event first" })).toBeDisabled();

  // Nothing left the page for the network.
  expect(requests.filter((url) => !url.startsWith("blob:") && !url.startsWith("data:"))).toEqual([]);
});

type Rect = Pick<DOMRect, "left" | "right" | "top" | "bottom">;
/** Whether two boxes share any area; touching edges do not count. */
const overlaps = (a: Rect, b: Rect): boolean =>
  a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

/** The coach box lies over none of the map's tools, the thin banner, the answer buttons or the hand strip, shows all
 *  its text on the screen, and the page does not scroll. */
async function expectCoachClear(page: Page): Promise<void> {
  const coach = page.locator(".tutorial-coach");
  const coachBox = await box(coach);
  const others = {
    "map tools": page.getByRole("toolbar", { name: "Map view" }),
    "thin banner": page.getByTestId("prompt"),
    "hand strip": page.getByTestId("hand"),
  };
  for (const [name, other] of Object.entries(others)) {
    await expect(other).toBeVisible();
    expect(overlaps(coachBox, await box(other)), `the coach box overlaps the ${name}`).toBe(false);
  }
  // The answer buttons' region takes no room when the decision's choices are on the cards or the map (#770).
  const answers = page.getByTestId("decision");
  if (await answers.isVisible()) expect(overlaps(coachBox, await box(answers)), "the answers").toBe(false);
  const viewport = page.viewportSize()!;
  expect(coachBox.left).toBeGreaterThanOrEqual(0);
  expect(coachBox.top).toBeGreaterThanOrEqual(0);
  expect(coachBox.right).toBeLessThanOrEqual(viewport.width);
  expect(coachBox.bottom).toBeLessThanOrEqual(viewport.height);
  // Nothing in the box is cut off, and nothing else is drawn over its words.
  const text = await coach.evaluate((el) => ({
    cut: el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight,
    covered: [...el.querySelectorAll("p:not(.sr-only), h2")]
      .filter((line) => {
        const r = line.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return hit === null || !el.contains(hit);
      })
      .map((line) => line.textContent),
  }));
  expect(text).toEqual({ cut: false, covered: [] });
  await expectNoPageScroll(page);
}

// The second is a narrow phone held upright, where the tools are one row across the map's top.
for (const size of [
  { width: 844, height: 390 },
  { width: 375, height: 667 },
]) {
  test(`the coach box stays clear of the map's tools at ${size.width}x${size.height} (#666)`, async ({ page }) => {
    // The game is answered up to the first coached card play held sideways, then the screen takes the size under test.
    await page.setViewportSize({ width: 844, height: 390 });
    await fixRandom(page, 642);
    await page.goto(app.url);
    await page.getByRole("button", { name: "Tutorial" }).click();
    await answerUntil(page, page.getByRole("status", { name: "Coach" }).getByText(FIRST_PLAY));
    await yourDecision(page).waitFor();
    await page.setViewportSize(size);
    // The coach box is placed again for the new size a moment after the resize: measure once it has been, or the
    // checks read its old 844 px layout (CI, #895). Every check below still runs on the settled screen.
    await expect(async () => {
      expect((await box(page.locator(".tutorial-coach"))).right).toBeLessThanOrEqual(size.width);
    }).toPass({ timeout: 5_000 });

    await expectCoachClear(page);
    await expectTapTargets(page);
    // A covered button fails its click: Playwright waits until nothing else would take the tap.
    const tool = (name: string): Locator =>
      page.getByRole("toolbar", { name: "Map view" }).getByRole("button", { name, exact: true });
    await tool("Whole map").click({ timeout: 5_000 });
    await tool("List").click({ timeout: 5_000 });
    await expect(tool("List")).toHaveAttribute("aria-pressed", "true");
    // The List moves the tools, so the same holds there.
    await expectCoachClear(page);
    await tool("Map").click({ timeout: 5_000 });
    await expect(tool("Map")).toHaveAttribute("aria-pressed", "true");
  });
}

/** The coach refuses no card in the hand. */
async function expectNothingGreyed(page: Page): Promise<void> {
  await yourDecision(page).waitFor();
  const chips = stripChips(page);
  const cards = await chips.count();
  expect(cards).toBeGreaterThan(1);
  for (let i = 0; i < cards; i++) {
    const chip = chips.nth(i);
    if ((await chip.getAttribute("aria-expanded")) !== "true") await chip.click();
    await expect(liftedCard(page).getByRole("button").first()).toBeVisible();
    await expect(liftedCard(page).locator("button:is(:disabled, [aria-disabled='true'])")).toHaveCount(0);
  }
}

test("the tutorial plays on past Era 1 for a player who owns nothing, with no Full Game offer, offline (#647)", async ({
  page,
  context,
}) => {
  // More than three turns on the six-region map, every country tapped through the zoom: as long as the other map games.
  test.setTimeout(240_000);
  await fixRandom(page, 647);
  await page.goto(app.url);
  await expect(page.locator(".home-map .dm-picture[src]")).toBeVisible();
  await context.setOffline(true);
  const requests: string[] = [];
  page.on("request", (request) => requests.push(request.url()));
  await page.getByRole("button", { name: "Tutorial" }).click();

  const status = page.getByTestId("status-bar");
  const gameOver = status.getByText(/^Game over: /);
  const turn4 = status.getByText("Turn 4 of 10");
  const coach = page.getByRole("status", { name: "Coach" });
  const leads = page.getByTestId("opening-panel");
  let leadsShown = 0;
  let basics = false;
  for (let step = 0; step < 300 && !(await turn4.isVisible()); step++) {
    await decisionOrGameOver(page);
    if ((await gameOver.isVisible()) || (await turn4.isVisible())) break;
    if (!basics && (await coach.getByText(BASICS, { exact: true }).isVisible())) {
      basics = true;
      await expectNothingGreyed(page);
    }
    // From turn 2 both lead cards show in their panel, and the coach waits until it closes (playtest round 6).
    if (await leads.isVisible()) {
      leadsShown++;
      await expect(status.getByText("Turn 1 of 10")).toHaveCount(0);
      await expect(leads.getByRole("listitem")).toHaveText([/^(LIO|SAE) picked \S/, /^(LIO|SAE) picked \S/]);
      await expect(page.locator(".tutorial-coach")).toBeHidden();
      await leads.getByRole("button", { name: "Continue" }).click();
      await expect(page.locator(".tutorial-coach")).toBeVisible();
    }
    await answerOnce(page);
  }
  await expect(turn4).toBeVisible();
  await expect(gameOver).toHaveCount(0);
  expect(basics, "the first tip showed").toBe(true);
  expect(leadsShown, "the lead cards showed after turn 1").toBeGreaterThan(0);
  await expect(offerOn(page)).toHaveCount(0);
  await expect(page.getByText(/^AI refused:/)).toHaveCount(0);

  expect(requests.filter((url) => !url.startsWith("blob:") && !url.startsWith("data:"))).toEqual([]);
});
