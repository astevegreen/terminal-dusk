// The screen states #785 lists for Era 2's and Era 3's themes, the spectator states and the era-change checks, and
// which run reaches each (not a test file: only *.e2e.ts files are tests). Each run names its states by the theme it
// saw them in (`inTheme`), read from the game's root, never set by the test; each run fails if it never reaches one
// of its states (stateChecks.ts, `finish`), and laterEraStates.test.ts checks that together they cover the issue's
// list. Era 1's states are in era1States.ts.
import type { ThemeName } from "../../src/game/themes/eraTheme.ts";

/** A state as seen in a theme: "newsDesk: your turn". */
export const inTheme = (theme: string, state: string): string => `${theme}: ${state}`;

/** The states #785 lists for Era 2's and Era 3's themes (Acceptance criteria, second bullet), by the names era1States.ts
 *  gives them. "The decision card" is the card in play's action choice, which every card played for its points asks;
 *  "a card opened whole" is one opened from the log. */
export const LATER_ERA_STATES = [
  "your turn",
  "lifted card",
  "decision card, play-as choice",
  "placing influence",
  "zoomed region with its header",
  "country details",
  "era scoring",
  "era scoring total",
  "the log",
  "Details",
  "card opened from the log",
] as const;

/**
 * The same states in Era 1's theme, taken in the later eras' run too, so each piece's box can be compared with the
 * same state in the later themes within one run. An era's scoring walk is not among them: it shows the frame that
 * starts the next era (ScoringWalk.tsx), so it wears the next era's theme. Era 1's theme is held on the scoring page
 * (eraPages.e2e.ts) instead.
 */
export const BASELINE_STATES: readonly string[] = LATER_ERA_STATES.filter((s) => !s.startsWith("era scoring"));

/** The end of the game, in the theme of the era it ends in: Era 3's, as every base game lasts 10 turns or ends early
 *  in an era a seeded run reaches (laterEras.e2e.ts checks the era). */
export const GAME_OVER = "game over";

/** Every state the live run must reach (laterEras.e2e.ts): Era 1's baseline, then Era 2's and Era 3's, then game over. */
export const LIVE_STATES: readonly string[] = [
  ...BASELINE_STATES.map((s) => inTheme("terminal", s)),
  ...LATER_ERA_STATES.map((s) => inTheme("newsDesk", s)),
  ...LATER_ERA_STATES.map((s) => inTheme("dashboard", s)),
  inTheme("dashboard", GAME_OVER),
];

/** The themes in era order (eraTheme.ts THEMES), as the runs here name them. */
export const ERA_THEMES: readonly ThemeName[] = ["terminal", "newsDesk", "dashboard"];

/** The replay's states (replayEras.e2e.ts): a frame in each era, and each era's longest card text opened whole at a
 *  frame in that era. */
export const REPLAY_STATES: readonly string[] = ERA_THEMES.flatMap((t) => [
  inTheme(t, "replay"),
  inTheme(t, "longest card text opened whole"),
]);

/** The pages around online play (eraPages.e2e.ts), as far as the end-to-end build reaches them without the local
 *  stack: watching from a watch link (its fake server's game is in Era 1); the watch view, and an online game with the
 *  deadline ring round the emblem of the side to move and its deadline line in the menu, on the bars test page in
 *  each era's theme; and an era's scoring
 *  and its total in Era 1's theme, on the scoring test page. */
export const PAGE_STATES: readonly string[] = [
  inTheme("terminal", "watching from a watch link"),
  ...ERA_THEMES.flatMap((t) => [
    inTheme(t, "watching live"),
    inTheme(t, "deadline ring"),
    inTheme(t, "deadline line in the menu"),
  ]),
  inTheme("terminal", "era scoring"),
  inTheme("terminal", "era scoring total"),
];

/** The issue's list for the later eras, each with the runs' names for it (laterEraStates.test.ts). */
export const ISSUE_LATER_ERA_LIST: Readonly<Record<string, readonly string[]>> = {
  "your turn": ["your turn"],
  "a lifted card": ["lifted card"],
  "the decision card": ["decision card, play-as choice"],
  "placing influence": ["placing influence"],
  "a zoomed region": ["zoomed region with its header"],
  "a country's details": ["country details"],
  "the era's scoring": ["era scoring", "era scoring total"],
  "the log": ["the log"],
  Details: ["Details"],
  "a card opened whole": ["card opened from the log"],
};
