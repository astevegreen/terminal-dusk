// The page around a live game (#785): against the AI, online, watching and Test mode. It wears the theme the game inside
// it reports (pageTheme.ts), so the page and what it draws beside the game keep the scored era during a scoring walk;
// a watcher stepped back reports the move it shows (LiveWatch); with no report (no game yet) it wears `theme`, the
// view's own themeOfPage choice. The game also reports the step its screen shows while a move plays
// (movePlayer/movePlaying.ts, #885), for what the page draws beside it: the tutorial coach keeps that step's coaching
// until the move ends. It holds the game's screen flags too (screenFlags.tsx): the coach has words for the List.
// Wrapped in `memo`, like ScoringHold: the test walkers that call function components step over it into `children`.
import { memo, useState } from "react";
import type { ReactNode } from "react";
import { ScreenFlags } from "../screenFlags.tsx";
import { MovePlaying, MoveShowing } from "./movePlayer/movePlaying.ts";
import { PageTheme } from "./pageTheme.ts";
import type { ThemeName } from "./themes/eraTheme.ts";

function GamePageInner({ theme, children }: Readonly<{ theme: ThemeName; children: ReactNode }>) {
  const [reported, setReported] = useState<ThemeName | null>(null);
  const [showing, setShowing] = useState<number | null>(null);
  return (
    <main className="game-page" data-theme={reported ?? theme}>
      <PageTheme.Provider value={setReported}>
        <MovePlaying.Provider value={setShowing}>
          <MoveShowing.Provider value={showing}>
            <ScreenFlags>{children}</ScreenFlags>
          </MoveShowing.Provider>
        </MovePlaying.Provider>
      </PageTheme.Provider>
    </main>
  );
}

export const GamePage = memo(GamePageInner);
