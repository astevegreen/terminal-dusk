// Keyboard play's focus keeper (#1041): when the control the keyboard is on goes away (an answered decision's button, a
// card in the hand once played, the move player's Skip between beats, the shown hand's panel once closed, the card in
// play hidden under the lead cards), focus would fall to the page: the next Tab starts again from the top and a
// screen reader goes quiet. The keeper puts it at once
// on the control that matters most of those still on the screen. The screens' own focus moves (a new decision, the
// scoring walk, the crisis banner) still run after it and win. Hook-free, so FocusingGameScreen owns the one effect.
import { FIRST_CHOICE, MAP_CHOICE, STRIP_CHIP, ANY_CHIP } from "./decisionFocusRule.ts";

/** What holds the move, in the order it goes over the screen: the crisis banner, the shown hand's Close, the walk; and
 *  the lead cards panel's Continue, which covers the card in play while the lead cards show (#1091). */
const HOLDS = [
  '[data-testid="crisis-banner"]',
  '[data-testid="reveal-close"]',
  '[data-testid="scoring-card"] .scoring-buttons button',
  '[data-testid="scoring-total"] button',
  '[data-testid="era-event"] button',
  '[data-testid="opening-panel"] .end-actions button',
];
/** While a move plays: its Skip. Then the hand strip's chip, and last the status strip's Menu, which is always there. */
const AFTER = ['[data-testid="move-skip"]', STRIP_CHIP, ANY_CHIP, ".game-menu-button"];

/** Shown on the screen: in the page and under no `hidden`, and laid out where the browser can tell. */
export function isShown(el: Element): boolean {
  if (!el.isConnected || el.closest("[hidden]") !== null) return false;
  const check = (el as Element & { checkVisibility?: () => boolean }).checkVisibility;
  return check === undefined ? true : check.call(el);
}

/**
 * Where focus goes once it is lost: the first shown match of what holds the move; then, when the screen can answer a
 * waiting decision, its first choice (as a new decision's focus goes); then Skip, the hand strip, Menu. Null when
 * none shows.
 */
export function keeperTarget(root: ParentNode, decisionWaits: boolean): HTMLElement | null {
  const choices = decisionWaits ? [FIRST_CHOICE, MAP_CHOICE] : [];
  for (const selector of [...HOLDS, ...choices, ...AFTER]) {
    const found = [...root.querySelectorAll<HTMLElement>(selector)].find(isShown);
    if (found) return found;
  }
  return null;
}

/**
 * Watches `root`: once the element focus was last on inside it goes away or hides and focus is left on the page, focus
 * moves to `keeperTarget`. A focus the player moved to the page themselves (a click on nothing) is left there: the
 * element it left is still shown. Returns the clean-up.
 */
export function keepFocus(root: HTMLElement, decisionWaits: () => boolean): () => void {
  const doc = root.ownerDocument;
  // A focus given before the watch began counts: the game's first decision takes it in the same commit (#1041).
  const given = doc.activeElement;
  let last: Element | null = given !== null && given !== root && root.contains(given) ? given : null;
  const onFocus = (event: FocusEvent): void => {
    if (event.target instanceof Element) last = event.target;
  };
  const check = (): void => {
    const at = doc.activeElement;
    const onPage = at === null || at === doc.body || at === doc.documentElement;
    // A focused control put under `hidden`, not taken off (the card in play under the lead cards, #1091), keeps the
    // focus until the browser's next paint, which then drops it to the page with no change here to watch: it counts as
    // lost now. Only the attribute is read here, so a change never makes the browser lay out the page early.
    const hiddenNow = at !== null && at === last && at.closest("[hidden]") !== null;
    if (!onPage && !hiddenNow) return;
    if (last === null || isShown(last)) return;
    last = null;
    // The map is moved only by its one CSS transform (Decision 6), so nothing focused here scrolls.
    keeperTarget(root, decisionWaits())?.focus({ preventScroll: true });
  };
  // The browser's own drop to the page, for a control hidden in a way the watcher does not see (a style).
  const onBlur = (event: FocusEvent): void => {
    if (event.relatedTarget === null) check();
  };
  const watcher = new MutationObserver(check);
  root.addEventListener("focusin", onFocus);
  root.addEventListener("focusout", onBlur);
  watcher.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "class"] });
  return () => {
    watcher.disconnect();
    root.removeEventListener("focusin", onFocus);
    root.removeEventListener("focusout", onBlur);
  };
}
