// The screen states #785 lists for Era 1's theme (not a test file: only *.e2e.ts files are tests), and which run
// reaches each. Each run fails if it never reaches one of its states (stateChecks.ts, `finish`), and
// era1States.test.ts checks that together they cover the issue's whole list, each state once.

/** Reached in one seeded game against the AI, played on through Era 1's scoring (era1Game.e2e.ts). */
export const ERA1_GAME_STATES = [
  "opening pick, the AI's pick in and yours open",
  "opening pick, yours in and waiting for the AI",
  "opening picks panel",
  "lifted card",
  "your turn",
  "opponent's turn",
  "waiting for the AI to decide",
  "decision card, yes or no",
  "decision card, play-as choice",
  "decision card, Event first or Points first",
  "placing influence",
  "zoomed region with its header",
  "zoomed all the way in",
  "closed region",
  "List view",
  "country details",
  "the log",
  "the log pinned",
  "Details",
  "card opened from Discard",
  "card opened from Removed",
  "card opened from the log",
  "era scoring",
  "era scoring total",
] as const;

/** The log can be pinned only on a large screen (largeScreen.e2e.ts): a phone has no Pin. */
export const LARGE_SCREEN_ONLY: readonly string[] = ["the log pinned"];

/** Reached outside that game (era1Screens.e2e.ts): Test mode, the home menu, the tutorial, and the strip's empty hand
 *  and deck, which no Era 1 game reaches (hands refill to 8 and 3 cards leave a hand each turn; Era 1's deck never
 *  runs dry before Era 2), so they are drawn on the strip test page from a real frame. */
export const ERA1_SCREEN_STATES = [
  "refused action in Test mode",
  "empty hand",
  "empty deck",
  "home menu",
  "tutorial",
] as const;

/** The issue's Era 1 list, in its own order, by the names above (#785, Acceptance criteria, first bullet). */
export const ERA1_STATES: readonly string[] = [
  "your turn",
  "opponent's turn",
  "opening pick, the AI's pick in and yours open",
  "opening pick, yours in and waiting for the AI",
  "waiting for the AI to decide",
  "lifted card",
  "decision card, yes or no",
  "decision card, play-as choice",
  "decision card, Event first or Points first",
  "placing influence",
  "refused action in Test mode",
  "zoomed region with its header",
  "zoomed all the way in",
  "closed region",
  "List view",
  "country details",
  "era scoring",
  "era scoring total",
  "the log",
  "the log pinned",
  "Details",
  "card opened from Discard",
  "card opened from Removed",
  "card opened from the log",
  "empty hand",
  "empty deck",
  "opening picks panel",
  "home menu",
  "tutorial",
];

/** The states a run at `width` must reach from `states`: the large screen's own only at 1200 px and up. */
export const statesAt = (states: readonly string[], width: number): string[] =>
  states.filter((state) => width >= 1200 || !LARGE_SCREEN_ONLY.includes(state));
