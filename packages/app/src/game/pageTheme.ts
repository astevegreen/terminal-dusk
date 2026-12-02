// How the page around a live game learns the theme the game inside it shows (#785). During an era's scoring walk the
// game keeps the scored era's theme (ScoringWalk.tsx), so the page (GamePage.tsx) must not read it from the newest
// frame. The context carries only the state setter, which never changes, so a report redraws the page and nothing else.
import { createContext, useContext, useLayoutEffect } from "react";
import type { ThemeName } from "./themes/eraTheme.ts";

export const PageTheme = createContext<((theme: ThemeName | null) => void) | null>(null);

/**
 * Tells the page the theme the game shows. A layout effect, so the page is drawn again before anything reaches the
 * screen. When the game goes, or is drawn without the hold (a replay's step), the page goes back to its own choice.
 */
export function useShownTheme(theme: ThemeName): void {
  const report = useContext(PageTheme);
  useLayoutEffect(() => {
    report?.(theme);
    return () => report?.(null);
  }, [report, theme]);
}
