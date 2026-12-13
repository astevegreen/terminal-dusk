// Fetches the games file (cards and rules) beside the home screen (#1031) and, when the fetch fails (a bad
// connection), says so with a Try again button instead of leaving taps that do nothing.
import { startTransition, useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";

export const GAMES_FAILED = "Couldn't load the games.";
export const GAMES_RETRY = "Try again";

export function Games<G>({
  load,
  children,
}: Readonly<{ load: () => Promise<G>; children: (games: G | null) => ReactNode }>) {
  const [games, setGames] = useState<G | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    load().then(
      (loaded) => {
        // A transition: a screen picked on the home menu while the games load waits on the menu, and when the games
        // come the screen's own file may still be on its way. An ordinary update would hide the menu for that time
        // and drop the keyboard onto the page (B21, #1183); a transition keeps the menu and the focus on its entry.
        if (live) startTransition(() => setGames(loaded));
      },
      () => {
        if (live) setFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [load, attempt]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return (
    <>
      {failed && games === null && (
        <div role="alert">
          <p>{GAMES_FAILED}</p>
          <button type="button" style={{ minHeight: 44, minWidth: 44 }} onClick={retry}>
            {GAMES_RETRY}
          </button>
        </div>
      )}
      {children(games)}
    </>
  );
}
