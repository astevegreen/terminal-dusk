// The list of screens outside a game that screenThemes.e2e.ts walks (#784; not a test file). It holds a row for every
// value of the app's `Screen` type (the compiler and screenList.test.ts both fail when one is missing), and rows for the
// screens that type does not hold: home, the Play online steps, watching before its game loads, and the empty replay.
// "Update required" (docs/architecture.md, line 362) has no screen in the app yet, so it has no row.
import type { Page } from "@playwright/test";
import type { Screen } from "../src/home/HomeScreen.tsx";

export type Row = {
  /** What the row stands for, in failure messages. */
  name: string;
  /** Opens the screen, from nothing. */
  open: (page: Page) => Promise<void>;
  /** The screen's root: the element that carries data-theme. */
  root: string;
  /** Where the map shows behind the root (home): this panel's backing is checked instead of the root's. */
  panel?: string;
  /** A button on the screen, whose look is checked; left out where the screen has none. */
  button?: string;
};

const fromHome =
  (entry: string) =>
  async (page: Page): Promise<void> => {
    await page.goto("/");
    await page.getByRole("button", { name: entry, exact: true }).click();
  };
/** A free player's tap on a Full Game entry (#1103), once its offer shows. */
const offerFromHome =
  (entry: string) =>
  async (page: Page): Promise<void> => {
    await fromHome(entry)(page);
    await page.getByRole("region", { name: "The Full Game" }).waitFor();
  };
const at =
  (path: string) =>
  async (page: Page): Promise<void> => {
    await page.goto(path);
  };

/** One row for each value of the `Screen` type. */
export const SCREEN_ROWS: Record<Screen, Row> = {
  vsAi: {
    name: "Full Game offer (Play against the AI)",
    // The home page's player is free, so the Full Game's entries carry its tag (#913) and open its offer (#1103).
    open: offerFromHome("Play against the AI Full Game"),
    root: "main.home",
    panel: ".home-panel",
    button: ".home-panel > button",
  },
  vsAiFree: {
    name: "side picker (the free game)",
    open: fromHome("Play the free game: The Thaw (Era 1)"),
    root: "main.screen",
    button: "main.screen button",
  },
  vsAiFuture: {
    name: "Full Game offer (the 2025-2027 game)",
    open: offerFromHome("Play 1991 to 2027 Full Game"),
    root: "main.home",
    panel: ".home-panel",
    button: ".home-panel > button",
  },
  tutorial: {
    name: "tutorial",
    open: fromHome("Tutorial"),
    root: "main.game-page",
    button: ".tutorial-coach button",
  },
  online: {
    name: "Play online (sign-in, online play not set up)",
    open: fromHome("Play online"),
    root: "main.screen",
    button: "main.screen button:enabled",
  },
  continue: {
    name: "Continue game (nothing to continue)",
    open: fromHome("Continue game"),
    root: "main.screen",
    button: "main.screen button",
  },
  replays: {
    name: "Replays (sign-in, online play not set up)",
    open: fromHome("Replays"),
    root: "main.screen",
    button: "main.screen button:enabled",
  },
  codex: {
    name: "Codex",
    open: fromHome("Codex"),
    root: "main.screen",
    button: "main.screen .codex-top button",
  },
  settings: {
    name: "Settings",
    open: fromHome("Settings"),
    root: "main.screen",
    button: "main.screen button",
  },
  testMode: {
    name: "Test mode",
    open: fromHome("Test mode"),
    root: "main.game-page",
    button: ".test-mode-bar button",
  },
};

/** The rows for screens the type does not hold. */
export const OTHER_ROWS: Row[] = [
  {
    name: "home",
    open: at("/"),
    root: "main.home",
    panel: ".home-panel",
    // A locked entry (#1103) wears the disabled colour, not the button's text colour.
    button: ".home-panel .home-entries button:not(.home-locked), .home-dev",
  },
  {
    name: "Play online: the lobby",
    open: at("/e2e/profileLobby/index.html"),
    root: "main.screen",
    button: "main.screen button",
  },
  {
    name: "Play online: my profile",
    open: async (page) => {
      await page.goto("/e2e/profileLobby/index.html");
      await page.getByRole("button", { name: "My profile" }).click();
    },
    root: "main.screen",
    button: "main.screen button",
  },
  {
    name: "Play online: find a ranked game",
    open: at("/e2e/ranked/index.html"),
    root: "main.screen",
    button: "main.screen button",
  },
  {
    name: "watching, before its game loads",
    open: at("/e2e/screens/index.html?view=watchLoading"),
    root: "main.game-page",
    button: "main.game-page button",
  },
  { name: "the empty replay's alert", open: at("/e2e/screens/index.html?view=emptyReplay"), root: "main.screen" },
];

export const ALL_ROWS: Row[] = [...Object.values(SCREEN_ROWS), ...OTHER_ROWS];
