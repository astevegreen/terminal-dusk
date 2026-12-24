// The home screen (#769; docs/design/screen-layout.md, Home menu): the six-region map's picture edge to edge, with one
// slim panel over it holding the game's name, the games against the AI (#767), the tutorial (#642), Continue game,
// Play online, Replays, the Codex, Settings, the AI's difficulty (#508) and the sound controls (#646). The AI games, the tutorial
// and test mode need no account; only Play online asks to sign in. Developer test mode is a button of its own in the
// map's top-right corner, off the panel, and shows only where the app turns it on: the dev server, never a release
// build (#911). For a free player, the entries that belong to the Full Game carry a "Full Game"
// tag and are drawn locked; tapping one opens the Full Game offer (#913, #1103). No hooks, so tests can walk it without a browser.
import { ERA_1_FREE_BUTTON } from "@terminal-dusk/host/home";
import type { ReactNode } from "react";
import { HomeSound } from "../audio/soundControls.tsx";
import type { AiTier } from "../vsAi/aiOpponent.ts";
import { DEFAULT_TIER, DifficultyPicker } from "../vsAi/difficulty.tsx";
import { SCREEN_THEME } from "../game/themes/eraTheme.ts";
import { HomeMap } from "./HomeMap.tsx";
import "../game/typeScale.css";
import "./home.css";

/** What an entry on the home panel opens. */
export type Screen =
  | "continue"
  | "vsAi"
  | "vsAiFree"
  | "vsAiFuture"
  | "tutorial"
  | "online"
  | "replays"
  | "codex"
  | "settings"
  | "testMode";

const TAP = { minHeight: 44, minWidth: 44 } as const;

/** The panel's entries, in the order they are read and tabbed through. */
const ENTRIES: readonly (readonly [Screen, string])[] = [
  ["vsAi", "Play against the AI"],
  ["vsAiFuture", "Play 1991 to 2027"],
  ["vsAiFree", ERA_1_FREE_BUTTON],
  ["tutorial", "Tutorial"],
  ["continue", "Continue game"],
  ["online", "Play online"],
  ["replays", "Replays"],
  ["codex", "Codex"],
  ["settings", "Settings"],
];

/** The entries that belong to the Full Game: a free player sees them tagged and locked, and they open the offer (#1103). */
const FULL_GAME: ReadonlySet<Screen> = new Set<Screen>(["vsAi", "vsAiFuture"]);
/** Whether a home entry belongs to the Full Game. */
export const isFullGameEntry = (screen: Screen): screen is "vsAi" | "vsAiFuture" => FULL_GAME.has(screen);
/** The tag on a Full Game entry for a free player; it is read with the entry's words (#913). */
export const FULL_GAME_TAG = "Full Game";

/** The home screen; `onPick` opens the chosen screen. */
export function Home({
  onPick,
  notice,
  tier = DEFAULT_TIER,
  onTier = () => {},
  testMode = false,
  owns = true,
  checking = false,
}: Readonly<{
  onPick: (screen: Screen) => void;
  /** Whether the developer's Test mode button is drawn, in the corner off the panel: only in the dev server's build, never in a release. */
  testMode?: boolean | undefined;
  /** Anything the app has to say, such as the check of what the player owns (#686). */
  notice?: ReactNode;
  /** The AI's difficulty the next game against the AI starts with (#508). */
  tier?: AiTier | undefined;
  onTier?: ((tier: AiTier) => void) | undefined;
  /** Whether the player owns the Full Game; left out, they do, and no entry is tagged (#913). */
  owns?: boolean | undefined;
  /** True until the check of what the player owns has answered: the tags are drawn but hidden, at the same size, so
   *  neither the free player's tags nor their absence shows before the answer, and nothing moves when it comes. */
  checking?: boolean | undefined;
}>) {
  return (
    <main className="home" data-theme={SCREEN_THEME}>
      <HomeMap />
      <div className="home-panel">
        <h1>Terminal Dusk</h1>
        {notice && <div className="home-notice">{notice}</div>}
        <div className="home-entries">
          {ENTRIES.map(([screen, text]) => (
            <button
              key={screen}
              type="button"
              style={TAP}
              className={FULL_GAME.has(screen) && !checking && !owns ? "home-locked" : undefined}
              onClick={() => onPick(screen)}
            >
              {text}
              {FULL_GAME.has(screen) && (checking || !owns) && (
                <span
                  className={checking ? "home-tag home-tag-pending" : "home-tag"}
                  aria-hidden={checking ? true : undefined}
                >
                  {` ${FULL_GAME_TAG}`}
                </span>
              )}
            </button>
          ))}
        </div>
        <div className="home-controls">
          <DifficultyPicker tier={tier} onTier={onTier} />
          <HomeSound />
        </div>
      </div>
      {/* Off the panel, so the panel keeps its height on a phone with every player's entry (#911). */}
      {testMode && (
        <button type="button" className="home-dev" style={TAP} onClick={() => onPick("testMode")}>
          Test mode
        </button>
      )}
    </main>
  );
}
