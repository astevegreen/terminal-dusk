// The home screen (#769; docs/design/screen-layout.md, Home menu): the six-region map's picture edge to edge, with one
// slim panel over it holding the game's name, the games against the AI (#767), the tutorial (#642), Play online,
// developer test mode, the AI's difficulty (#508) and the sound controls (#646). The AI games, the tutorial and test
// mode need no account; only Play online asks to sign in. Test mode shows only where the app turns it on: the dev
// server, never a release build (#911). No hooks, so tests can walk it without a browser.
import { ERA_1_FREE_BUTTON } from "@terminal-dusk/host/first-deck";
import type { ReactNode } from "react";
import { HomeSound } from "../audio/soundControls.tsx";
import type { AiTier } from "../vsAi/aiOpponent.ts";
import { DEFAULT_TIER, DifficultyPicker } from "../vsAi/difficulty.tsx";
import { SCREEN_THEME } from "../game/themes/eraTheme.ts";
import { HomeMap } from "./HomeMap.tsx";
import "../game/typeScale.css";
import "./home.css";

/** What an entry on the home panel opens. */
export type Screen = "vsAi" | "vsAiFree" | "vsAiFuture" | "tutorial" | "online" | "testMode";

const TAP = { minHeight: 44, minWidth: 44 } as const;

/** The panel's entries, in the order they are read and tabbed through. */
const ENTRIES: readonly (readonly [Screen, string])[] = [
  ["vsAi", "Play against the AI"],
  ["vsAiFuture", "Play the 2025-2027 game"],
  ["vsAiFree", ERA_1_FREE_BUTTON],
  ["tutorial", "Tutorial"],
  ["online", "Play online"],
  ["testMode", "Test mode"],
];

/** The home screen; `onPick` opens the chosen screen. */
export function Home({
  onPick,
  notice,
  tier = DEFAULT_TIER,
  onTier = () => {},
  testMode = false,
}: Readonly<{
  onPick: (screen: Screen) => void;
  /** Whether the developer's Test mode entry is on the panel: only in the dev server's build, never in a release. */
  testMode?: boolean | undefined;
  /** Anything the app has to say, such as the check of what the player owns (#686). */
  notice?: ReactNode;
  /** The AI's difficulty the next game against the AI starts with (#508). */
  tier?: AiTier | undefined;
  onTier?: ((tier: AiTier) => void) | undefined;
}>) {
  return (
    <main className="home" data-theme={SCREEN_THEME}>
      <HomeMap />
      <div className="home-panel">
        <h1>Terminal Dusk</h1>
        {notice && <div className="home-notice">{notice}</div>}
        <div className="home-entries">
          {ENTRIES.filter(([screen]) => testMode || screen !== "testMode").map(([screen, text]) => (
            <button key={screen} type="button" style={TAP} onClick={() => onPick(screen)}>
              {text}
            </button>
          ))}
        </div>
        <DifficultyPicker tier={tier} onTier={onTier} />
        <HomeSound />
      </div>
    </main>
  );
}
