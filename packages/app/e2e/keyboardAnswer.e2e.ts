// The keyboard answering (keyboardAnswer.ts) against a page of its own, laid out in the game's Tab order: the decision,
// the hand, then the lead cards panel. The panel clears itself when the rival's secret answer arrives, which can be
// while the keyboard is still on its way to Continue.
import { expect, test } from "@playwright/test";
import { answerByKeyboard } from "./keyboardAnswer.ts";

// A Yes/No decision waits. No card answers it, so a lifted card has only its Close.
const PAGE = `
  <div data-testid="status-bar">Your decision</div>
  <div data-testid="prompt"><p class="decision-question"><span id="q1">Bail out your partners?</span></p></div>
  <div data-testid="decision"><button id="yes">Yes</button><button>No</button></div>
  <section data-testid="hand">
    <div role="toolbar"><button class="strip-chip">A card</button></div>
    <div class="game-lifted" hidden><button class="card-close">Close</button></div>
  </section>
  <dialog open data-testid="opening-panel"><button>Continue</button></dialog>
  <script>
    const chip = document.querySelector(".strip-chip");
    const card = document.querySelector(".game-lifted");
    const close = document.querySelector(".card-close");
    chip.addEventListener("focus", () => document.querySelector("dialog")?.remove());
    chip.addEventListener("click", () => { card.hidden = false; close.focus(); });
    close.addEventListener("click", () => { card.hidden = true; chip.focus(); });
    const yes = document.querySelector("#yes");
    yes.addEventListener("click", () => yes.remove());
    yes.focus();
  </script>`;

test("a panel that clears itself while the keyboard is on the hand leaves the decision answered", async ({ page }) => {
  await page.setContent(PAGE);
  await answerByKeyboard(page);
  await expect(page.locator("#yes")).toHaveCount(0);
});

// A card decision the first card cannot answer: lifted, it has only its Close, which answers nothing.
const CARDS = `
  <div data-testid="prompt"><p class="decision-question"><span id="q1">Choose a card to discard.</span></p></div>
  <section data-testid="hand">
    <div role="toolbar"><button class="strip-chip">No answer</button><button class="strip-chip" tabindex="-1">Answers</button></div>
    <div class="game-lifted" hidden><button class="card-close">Close</button></div>
    <div class="game-lifted" hidden><button id="discard">Discard</button><button class="card-close">Close</button></div>
  </section>
  <script>
    const chips = [...document.querySelectorAll(".strip-chip")];
    const cards = [...document.querySelectorAll(".game-lifted")];
    let at = 0;
    const drop = () => { cards[at].hidden = true; chips[at].focus(); };
    chips.forEach((chip, i) => chip.addEventListener("click", () => {
      at = i; cards[i].hidden = false; cards[i].querySelector("button").focus();
    }));
    document.querySelectorAll(".card-close").forEach((close) => close.addEventListener("click", drop));
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") drop();
      if (event.key === "Home") chips[0].focus();
      if (event.key === "ArrowRight") chips[1].focus();
    });
    const discard = document.querySelector("#discard");
    discard.addEventListener("click", () => discard.remove());
    chips[0].focus();
  </script>`;

test("a card with no answer is passed over, its Close left alone", async ({ page }) => {
  await page.setContent(CARDS);
  await answerByKeyboard(page);
  await expect(page.locator("#discard")).toHaveCount(0);
});
