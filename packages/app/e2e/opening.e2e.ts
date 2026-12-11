// The opening before turn 1 (#1073) in the six-region game against the AI, at both configured sizes: LIO's secret
// bid offers one "Bid" button per number left in its own Contingency deck, each a 44 px tap target, with no sideways
// scroll; once both bids are in, the log tells both numbers and that the winner chooses when to place, then the
// winner's choice (#1097); then only LIO's opening countries glow for its 7 placings, each logged at 1 point, as are
// SAE's; and turn 1 starts with the hands dealt.
import { expect, test } from "@playwright/test";
import { answeredOrRefused, countryButtons, decisionButtons, questionIdOf, questionOf, stripChips } from "./answer.ts";
import { logButton } from "./menu.ts";
import { openOwnerGame, pageSize, playOpening } from "./start.ts";

/** LIO's opening countries in the six-region scenario (List B, #1072), by the names the map shows. */
const LIO_LIST = ["Canada", "Mexico", "United Kingdom", "France", "Germany", "Italy", "Japan", "Israel"];
const BID = /bid a Contingency card in secret/;
const ORDER = /LIO won the bid: place your opening influence first or second\?/;

test("the opening: a secret bid, its reveal in the log, 7 placings in the side's own countries, then turn 1", async ({
  page,
}) => {
  await openOwnerGame(page, "Play against the AI");
  await page.getByRole("button", { name: "Play as LIO" }).click();
  await expect(questionOf(page)).toContainText("LIO: bid a Contingency card in secret");
  const bids = decisionButtons(page);
  const names = await bids.allTextContents();
  expect(names.length).toBeGreaterThan(1);
  for (const name of names) expect(name).toMatch(/^Bid \d+$/);
  for (let i = 0; i < names.length; i++) {
    const b = (await bids.nth(i).boundingBox())!;
    expect(Math.min(b.width, b.height), names[i]).toBeGreaterThanOrEqual(43.99);
  }
  expect((await pageSize(page)).width).toBeLessThanOrEqual(page.viewportSize()!.width);
  await expect(stripChips(page)).toHaveCount(0);
  // The strip names the opening, with no turn, no plays count and no Credibility yet (#1078, #1085).
  const strip = page.locator(".game-top");
  await expect(strip).toContainText("Opening");
  await expect(strip).not.toContainText(/Turn \d/);
  await expect(strip).not.toContainText(/Plays this turn/);
  await expect(strip).not.toContainText(/Cred/);

  // A tie bids again (the AI's bid is random): bid until the placings start.
  for (let n = 0; n < 20 && BID.test((await questionOf(page).textContent()) ?? ""); n++) {
    const asked = await questionIdOf(page);
    await bids.first().click();
    await answeredOrRefused(page, asked);
  }
  // On winning the bid LIO chooses its place (#1097): first, so its placings come at once.
  if (ORDER.test((await questionOf(page).textContent()) ?? "")) {
    await expect(decisionButtons(page)).toHaveText(["Place first", "Place second"]);
    await decisionButtons(page).first().click();
  }
  // When SAE won and chose to place first, its 7 placings play out before LIO's first.
  await expect(questionOf(page)).toContainText(/LIO: place 1 influence \(\d+ points? left\)/, { timeout: 30_000 });
  const glowing = await countryButtons(page).evaluateAll((buttons) => buttons.map((b) => b.dataset["choice"] ?? ""));
  expect(glowing.toSorted()).toEqual(LIO_LIST.map((name) => `Place in ${name}`).toSorted());

  await playOpening(page);
  await expect(stripChips(page).first()).toBeVisible();
  // Turn 1 starts: the strip reads the turn and Credibility's count against its target (#1078, #1085).
  await expect(strip).toContainText(/Turn 1/);
  await expect(strip).not.toContainText("Opening");
  await expect(strip.locator(".strip-credibility:visible")).toContainText(/Cred(ibility)? 0( of |\/)\d/);
  await logButton(page).click();
  const log = page.getByTestId("log");
  await expect(log).toContainText(/Opening bid: LIO \d+, SAE \d+\. (LIO|SAE) wins and chooses when to place\./);
  await expect(log).toContainText(/(LIO|SAE) chose to place (first|second): (LIO|SAE) places first\./);
  for (const side of ["LIO", "SAE"]) {
    await expect(log.getByText(new RegExp(`^${side} placed 1 influence in .+ for 1 point\\.$`))).toHaveCount(7);
  }
});
