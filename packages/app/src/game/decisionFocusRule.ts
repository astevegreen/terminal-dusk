// Keyboard play: the rule and the effect that move focus to a new decision's first choice, as plain functions. They
// are hook-free so both the focusing wrapper (decisionFocus.tsx) and the scoring walk (ScoringWalk.tsx, #851) can use
// them without an import cycle through GameScreen.
import type { Decision } from "@terminal-dusk/engine";

type DecisionId = Decision["id"];

/**
 * Move focus or not. `previousId` is the decision id seen at the last check (null when the screen has just
 * mounted or no decision was waiting). Focus moves only to a waiting decision with a new id, and only when the
 * screen can answer it: a refusal or a re-render keeps the same id, and a read-only screen never moves focus.
 */
export function shouldFocusDecision(previousId: DecisionId | null, decision: Decision | null, canAnswer: boolean) {
  return canAnswer && decision !== null && decision.id !== previousId;
}

/** The little the effect needs from the page: a place to find the decision's first button in. */
export type FocusRoot = {
  querySelector: (selector: string) => { focus: (options?: FocusOptions) => void } | null;
};
/** The decision's first button: above the hand, or on the card in play while it is open (#775), when the region above
 *  the hand has none. */
export const FIRST_CHOICE = '[data-testid="decision"] button, [data-testid="played-card"]:not([hidden]) button';
/** The List's countries that can be picked now: one that can't has a button too, for its reason (#916). */
const LIST_CHOICE = '.map-pick:not(:disabled, [aria-disabled="true"])';
/** The first glowing country, on the drawn map or in the List (L7, #487): where a placing's choices start. Every
 *  country on the drawn map is a button since #772; only a glowing one is a choice. */
export const MAP_CHOICE = `[data-testid="map-area"] .dm-marker .dm-pick, [data-testid="map-area"] ${LIST_CHOICE}`;
/** The List's button the keyboard is on, when it can still be pressed: a placing asks again after each point, and the
 *  player goes on with the same country (27 Dec 2026 playtest). */
export const LIST_CHOICE_HELD = `[data-testid="map-area"] ${LIST_CHOICE}:focus`;
/** The hand strip's chip the keyboard is on (L6, #486): where a card decision's choices start, as they are on the
 *  cards. */
export const STRIP_CHIP = '[data-testid="hand"] .strip-chip[tabindex="0"]';
/** The strip's first chip, for when the keyboard's place in the strip is on a pile's button (#774). */
export const ANY_CHIP = '[data-testid="hand"] .strip-chip';

/**
 * The effect: applies the rule, focuses the first choice inside `root` when it says so (the decision banner's first
 * button; or, when it has none, the first glowing country, as for a placing; or the hand strip's chip, as for a
 * play), and returns the id to remember for the next check. A keyboard already on a country the new decision offers in
 * the List stays there. A glowing country is focused without scrolling: the
 * browser must never scroll the map area, which only the one CSS transform moves (Decision 6).
 */
export function applyDecisionFocus(
  previousId: DecisionId | null,
  decision: Decision | null,
  canAnswer: boolean,
  root: FocusRoot | null,
): DecisionId | null {
  if (shouldFocusDecision(previousId, decision, canAnswer)) {
    const banner = root?.querySelector(FIRST_CHOICE);
    const country = banner ? null : (root?.querySelector(LIST_CHOICE_HELD) ?? root?.querySelector(MAP_CHOICE));
    if (banner) banner.focus();
    else if (country) country.focus({ preventScroll: true });
    else (root?.querySelector(STRIP_CHIP) ?? root?.querySelector(ANY_CHIP))?.focus();
  }
  return decision?.id ?? null;
}
