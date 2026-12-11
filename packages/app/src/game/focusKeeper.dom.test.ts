// @vitest-environment happy-dom
// The focus keeper (#1041): when the focused control goes away, focus moves at once to the control that matters most
// of those still shown, and never waits on the page.
import { afterEach, describe, expect, it } from "vitest";
import { keepFocus, keeperTarget } from "./focusKeeper.ts";

const settle = (): Promise<void> => new Promise((done) => setTimeout(done, 0));

function screen(html: string): HTMLElement {
  const root = document.createElement("div");
  root.innerHTML = html;
  document.body.append(root);
  return root;
}
const named = (root: HTMLElement, name: string): HTMLElement =>
  [...root.querySelectorAll<HTMLElement>("button")].find(
    (b) => (b.getAttribute("aria-label") ?? b.textContent) === name,
  )!;
const focusedName = (): string | null => {
  const at = document.activeElement;
  return at === document.body || at === null ? null : (at.getAttribute("aria-label") ?? at.textContent);
};

const MENU = '<button class="game-menu-button" aria-label="Menu">≡</button>';
const CHIP = '<div data-testid="hand"><button class="strip-chip" tabindex="0">Card A</button></div>';
const SKIP = '<div data-testid="move-beat"><button data-testid="move-skip" aria-label="Skip">Skip</button></div>';
const CHOICE = '<div data-testid="decision"><button>Place influence</button></div>';
const WALK =
  '<section data-testid="scoring-card"><div class="scoring-buttons"><button>Next region</button></div></section>';
const REVEAL = '<dialog open data-testid="reveal-panel"><button data-testid="reveal-close">Close</button></dialog>';
const OPENING =
  '<dialog open data-testid="opening-panel"><ol class="end-picks"><li><button>SAE picked a card</button></li></ol>' +
  '<div class="end-actions"><button>Continue</button></div></dialog>';
const PLAYED = '<div data-testid="played-card"><button>Play the event</button></div>';

afterEach(() => {
  document.body.innerHTML = "";
});

describe("keeperTarget", () => {
  it("puts what holds the move first: the shown hand's Close, then the walk, over the decision and Skip", () => {
    expect(keeperTarget(screen(MENU + CHIP + SKIP + CHOICE + WALK + REVEAL), true)?.textContent).toBe("Close");
    expect(keeperTarget(screen(MENU + CHIP + SKIP + CHOICE + WALK), true)?.textContent).toBe("Next region");
  });
  it("goes to the decision's first choice only when the screen can answer it", () => {
    expect(keeperTarget(screen(MENU + CHIP + SKIP + CHOICE), true)?.textContent).toBe("Place influence");
    expect(keeperTarget(screen(MENU + CHIP + SKIP + CHOICE), false)?.textContent).toBe("Skip");
  });
  it("puts the opening picks' Continue over the decision it covers (#1091)", () => {
    expect(keeperTarget(screen(MENU + CHIP + CHOICE + OPENING), true)?.textContent).toBe("Continue");
  });
  it("then the move's Skip, the hand strip's chip, and last Menu", () => {
    expect(keeperTarget(screen(MENU + CHIP + SKIP), false)?.textContent).toBe("Skip");
    expect(keeperTarget(screen(MENU + CHIP), false)?.textContent).toBe("Card A");
    expect(keeperTarget(screen(MENU), false)?.getAttribute("aria-label")).toBe("Menu");
    expect(keeperTarget(screen(""), false)).toBeNull();
  });
  it("passes over what is hidden", () => {
    expect(keeperTarget(screen(`${MENU}<div hidden>${CHIP}</div>`), false)?.getAttribute("aria-label")).toBe("Menu");
  });
});

describe("keepFocus", () => {
  it("moves focus on when the focused control is taken off the screen", async () => {
    const root = screen(MENU + CHIP + CHOICE);
    const stop = keepFocus(root, () => false);
    named(root, "Place influence").focus();
    named(root, "Place influence").remove();
    await settle();
    expect(focusedName()).toBe("Card A");
    stop();
  });
  it("moves focus on when the focused control is hidden", async () => {
    const root = screen(MENU + CHIP);
    const stop = keepFocus(root, () => false);
    const chip = named(root, "Card A");
    chip.focus();
    chip.parentElement!.hidden = true;
    chip.blur();
    await settle();
    expect(focusedName()).toBe("Menu");
    stop();
  });
  // Chromium lets go of a control hidden under `hidden` only at its next paint, with no change to the page after it:
  // the keeper must not wait for the page to get the focus first (main's red e2e, 11 Dec).
  it("moves focus on at once when the focused control is hidden, before the browser lets go of it", async () => {
    const root = screen(MENU + CHIP);
    const stop = keepFocus(root, () => false);
    const chip = named(root, "Card A");
    chip.focus();
    chip.parentElement!.hidden = true;
    await settle();
    expect(focusedName()).toBe("Menu");
    stop();
  });
  it("moves focus to the opening picks' Continue when they cover the focused card in play", async () => {
    const root = screen(MENU + CHIP + PLAYED);
    const stop = keepFocus(root, () => true);
    named(root, "Play the event").focus();
    root.insertAdjacentHTML("beforeend", OPENING);
    root.querySelector<HTMLElement>('[data-testid="played-card"]')!.hidden = true;
    await settle();
    expect(focusedName()).toBe("Continue");
    stop();
  });
  it("keeps a focus given before it started watching: the game's first decision", async () => {
    const root = screen(MENU + CHIP + CHOICE);
    named(root, "Place influence").focus();
    const stop = keepFocus(root, () => false);
    named(root, "Place influence").remove();
    await settle();
    expect(focusedName()).toBe("Card A");
    stop();
  });
  it("moves focus on when the browser lets go of a control hidden with no change it can watch", async () => {
    const root = screen(MENU + CHIP);
    const stop = keepFocus(root, () => false);
    const chip = named(root, "Card A");
    chip.focus();
    chip.style.display = "none";
    chip.blur();
    await settle();
    expect(focusedName()).toBe("Menu");
    stop();
  });
  it("leaves focus on the page when the player put it there and the control is still shown", async () => {
    const root = screen(MENU + CHIP);
    const stop = keepFocus(root, () => false);
    named(root, "Card A").focus();
    named(root, "Card A").blur();
    root.append(document.createElement("span"));
    await settle();
    expect(focusedName()).toBeNull();
    stop();
  });
  it("leaves focus alone once stopped", async () => {
    const root = screen(MENU + CHIP + CHOICE);
    keepFocus(root, () => false)();
    named(root, "Place influence").focus();
    named(root, "Place influence").remove();
    await settle();
    expect(focusedName()).toBeNull();
  });
});
