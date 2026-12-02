// The page around a live game (#785): against the AI, online, watching and Test mode. It wears the theme the game inside
// it reports (pageTheme.ts), so the page and what it draws beside the game keep the scored era during a scoring walk;
// with no report (no game yet, or a step through past moves) it wears `theme`, the view's own themeOfPage choice.
// Wrapped in `memo`, like ScoringHold: the test walkers that call function components step over it into `children`.
import { memo, useState } from "react";
import type { ReactNode } from "react";
import { PageTheme } from "./pageTheme.ts";
import type { ThemeName } from "./themes/eraTheme.ts";

function GamePageInner({ theme, children }: Readonly<{ theme: ThemeName; children: ReactNode }>) {
  const [reported, setReported] = useState<ThemeName | null>(null);
  return (
    <main className="game-page" data-theme={reported ?? theme}>
      <PageTheme.Provider value={setReported}>{children}</PageTheme.Provider>
    </main>
  );
}

export const GamePage = memo(GamePageInner);
