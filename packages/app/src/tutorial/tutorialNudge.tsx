// The nudge to the tutorial (docs/design/screen-layout.md, "Tutorial nudge"; owner, 24 Dec 2026): the page where the
// player picks a side offers the tutorial first until they have opened it once on this device (Platform.storage).
import { useEffect, useRef, useState } from "react";
import type { KeyValueStore } from "../platform/storage.ts";

/** The storage key that says the tutorial has been opened here. */
export const PLAYED_KEY = "tutorial.played";
const PLAYED = "yes";

/** Whether to nudge, and what to call when the tutorial opens. No nudge until the store has answered, nor without one. */
export function useTutorialNudge(store: KeyValueStore | undefined): [boolean, () => void] {
  const [wanted, setWanted] = useState(false);
  // The tutorial can open before the store has answered: its late "never opened" then counts for nothing.
  const opened = useRef(false);
  useEffect(() => {
    if (!store) return;
    let live = true;
    void store.get(PLAYED_KEY).then((saved) => {
      if (live && !opened.current) setWanted(saved !== PLAYED);
    });
    return () => {
      live = false;
    };
  }, [store]);
  const played = (): void => {
    opened.current = true;
    setWanted(false);
    void store?.set(PLAYED_KEY, PLAYED);
  };
  return [wanted, played];
}

/** The nudge's words and button, above the sides. */
export function TutorialNudge({ onPlay }: Readonly<{ onPlay: () => void }>) {
  return (
    <p>
      New here?{" "}
      <button type="button" style={{ minHeight: 44, minWidth: 44 }} onClick={onPlay}>
        Play the tutorial first
      </button>
    </p>
  );
}
