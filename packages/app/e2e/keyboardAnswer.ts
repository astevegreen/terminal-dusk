// How the keyboard tests answer a waiting decision (keyboard.e2e.ts): keys only, as a keyboard player does.
import { expect } from "@playwright/test";
import type { Locator, Page } from "@playwright/test";
import {
  answerButtons,
  answeredOrRefused,
  choiceButtons,
  countryButtons,
  liftedCard,
  questionIdOf,
  stripChips,
  takenOrRefused,
  yourDecision,
} from "./answer.ts";

/**
 * Presses Tab until the focused element is the button named `name` (its label, or its whole text). No clicks. With
 * `within`, it stops early, returning false, once that part of the screen has gone (a panel that clears itself).
 */
export async function tabTo(page: Page, name: string, within?: Locator): Promise<boolean> {
  for (let i = 0; i < 60; i++) {
    if (within !== undefined && !(await within.isVisible())) return false;
    const text = await page.evaluate(() =>
      document.activeElement?.tagName === "BUTTON"
        ? (document.activeElement.getAttribute("aria-label") ?? document.activeElement.textContent)
        : null,
    );
    if (text === name) return true;
    await page.keyboard.press("Tab");
  }
  throw new Error(`Tab never reached the "${name}" button`);
}

/**
 * Presses Enter on the focused choice, then Tab to the next one while each is refused. Focus starts on the first
 * of `choices`; a refused answer leaves focus on the pressed button. True when an answer was taken.
 */
async function enterUntilTaken(page: Page, choices: Locator): Promise<boolean> {
  await expect(choices.first()).toBeFocused();
  const count = await choices.count();
  for (let i = 0; i < count; i++) {
    const pressed = await page.evaluateHandle(() => document.activeElement as HTMLElement);
    // The card in play's "Intervene" answers nothing by itself (#775): it lights the countries, so pass it.
    if ((await pressed.evaluate((button) => button.textContent)) === "Intervene") {
      await page.keyboard.press("Tab");
      continue;
    }
    const question = await questionIdOf(page);
    await page.keyboard.press("Enter");
    if (await takenOrRefused(page, pressed, question)) return true;
    expect(await pressed.evaluate((button) => button === document.activeElement)).toBe(true);
    await page.keyboard.press("Tab");
  }
  return false;
}

/**
 * The same along the map's glowing countries (L7, #487). A country can stay pickable after its tap is taken, so the
 * next question, not the button, says whether the answer was taken.
 */
async function pickCountryByKeyboard(page: Page): Promise<boolean> {
  await expect(countryButtons(page).first()).toBeFocused();
  const count = await countryButtons(page).count();
  for (let i = 0; i < count; i++) {
    const question = await questionIdOf(page);
    await page.keyboard.press("Enter");
    if (await answeredOrRefused(page, question)) return true;
    await page.keyboard.press("Tab");
  }
  return false;
}

/** Where focus is: on a choice of the waiting decision (a button, a glowing country, a chip in the strip), or not. */
const focusedChoice = (): "chip" | "country" | "choice" | false => {
  const at = document.activeElement;
  if (at?.classList.contains("strip-chip")) return "chip";
  if (at?.tagName !== "BUTTON") return false;
  if (at.closest(".dm-marker") !== null) return "country";
  return at.closest('[data-testid="decision"], [data-testid="played-card"]') !== null ? "choice" : false;
};

/** The choice a new decision puts focus on (decisionFocusRule.ts): its first button, else the first glowing
 *  country, else the hand strip's chip. */
async function firstChoice(page: Page): Promise<Locator> {
  if ((await choiceButtons(page).count()) > 0) return choiceButtons(page).first();
  if ((await countryButtons(page).count()) > 0) return countryButtons(page).first();
  return page.getByTestId("hand").locator('.strip-chip[tabindex="0"]');
}

/**
 * Presses Tab until focus is on the waiting decision's first choice, as a keyboard player does when it is elsewhere.
 * Any other stop will not do: a hand chip or the asking card's button answers nothing of a Yes/No.
 */
async function tabToChoice(page: Page): Promise<void> {
  const choice = await firstChoice(page);
  for (let i = 0; i < 60; i++) {
    if (await choice.evaluate((element) => element === document.activeElement)) return;
    await page.keyboard.press("Tab");
  }
  throw new Error("Tab never reached the decision's first choice");
}

/**
 * Answers the waiting decision with the keyboard only. A new decision puts focus on its first choice: a button in
 * the decision's region or on the card in play (#775); a glowing country on the map, for a decision that has no button; or, for a card decision
 * (L6, #486), a chip in the hand strip. Along the strip: Enter lifts
 * the card and moves focus onto its choices, Escape drops it and puts focus back on its chip, and the arrow keys
 * move to the next card.
 */
export async function answerByKeyboard(page: Page): Promise<void> {
  // The lead cards panel hides the card in play (#1091): a keyboard player presses its Continue first. The panel
  // clears itself at the next decision, which can come while the test still tabs towards Continue (#1213's e2e (4)):
  // then a Tab may already have taken focus past the new decision's first choice, so the player tabs back to it.
  const picks = page.getByTestId("opening-panel");
  if (await picks.isVisible()) {
    if (await tabTo(page, "Continue", picks)) {
      await page.keyboard.press("Enter");
      await expect(picks).toBeHidden();
    } else {
      await yourDecision(page).waitFor();
      await tabToChoice(page);
    }
  }
  // Focus moves once the new decision is on screen: wait for it to land on a choice or a chip.
  const landed = await page.waitForFunction(focusedChoice);
  const on = await landed.jsonValue();
  await landed.dispose();
  if (on === "country") {
    expect(await pickCountryByKeyboard(page)).toBe(true);
    return;
  }
  if (on === "choice") {
    expect(await enterUntilTaken(page, choiceButtons(page))).toBe(true);
    return;
  }
  const chips = stripChips(page);
  await page.keyboard.press("Home");
  const count = await chips.count();
  for (let i = 0; i < count; i++) {
    await expect(chips.nth(i)).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(liftedCard(page)).toHaveCount(1);
    // A card the decision is not answered from has only a Close, which drops it: waiting for that press to be taken
    // would never end.
    const choices = answerButtons(liftedCard(page));
    if ((await choices.count()) > 0 && (await enterUntilTaken(page, choices))) return;
    await page.keyboard.press("Escape");
    await expect(liftedCard(page)).toHaveCount(0);
    await expect(chips.nth(i)).toBeFocused();
    await page.keyboard.press("ArrowRight");
  }
  throw new Error("every card's choices were refused");
}
