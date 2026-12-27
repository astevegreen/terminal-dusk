// The side picker of a game against the AI (#769): which side the human plays, the game's note, and Back to the home
// panel, where the difficulty is chosen.
import { SIDES } from "@terminal-dusk/engine";
import type { Side } from "@terminal-dusk/engine";
import type { ReactNode } from "react";
import { SIDE_NAME, SIDE_WHO, sideFullName } from "../displayText.ts";
import { SCREEN_THEME } from "../game/themes/eraTheme.ts";

const TAP = { minHeight: 44, minWidth: 44 } as const;
export const PRACTICE_NOTE = "Practice game with developer test cards";

/** The game waiting under Continue game, as the side picker names it. */
export type SavedGameNote = {
  text: string;
  /** Null while it is not known whether this player may open it. */
  onContinue: (() => void) | null;
  /** Set once a side was picked that would replace it: the picker then asks first. */
  asking: { onReplace: () => void; onKeep: () => void } | null;
};

export const CONTINUE_SAVED = "Continue the saved game";
export const START_NEW = "Start a new game";
export const KEEP_SAVED = "Keep the saved game";
export const REPLACES_SAVED = "A new game takes the place of your saved game, which can't be brought back.";

/** The side picker opens with the keyboard on its first side, not on the page the home menu's button left behind
 *  (#1041). A ref, not a hook: the side picker's tests call it as a plain function. Called once, when the button is
 *  drawn, since it is one function for every render. */
const focusFirst = (button: HTMLButtonElement | null): void => button?.focus();

export function SidePicker({
  onPick,
  note = PRACTICE_NOTE,
  notice,
  onBack,
  saved = null,
}: Readonly<{
  onPick: (side: Side) => void;
  note?: string | undefined;
  /** Anything the app has to say before a game starts (#686). */
  notice?: ReactNode;
  /** Back to the home panel, where the difficulty is chosen (#769); left out, there is no Back button. */
  onBack?: (() => void) | undefined;
  /** The saved game a new one would replace (playtest, 27 Dec 2026); null when there is none. */
  saved?: SavedGameNote | null;
}>) {
  if (saved?.asking) {
    return (
      <main className="screen" data-theme={SCREEN_THEME}>
        <h1>Start a new game?</h1>
        <p role="alert">{REPLACES_SAVED}</p>
        <p>{saved.text}</p>
        {/* The keyboard starts on the choice that loses nothing. */}
        <button key="keep" type="button" style={TAP} ref={focusFirst} onClick={saved.asking.onKeep}>
          {KEEP_SAVED}
        </button>
        <button type="button" style={TAP} onClick={saved.asking.onReplace}>
          {START_NEW}
        </button>
      </main>
    );
  }
  return (
    <main className="screen" data-theme={SCREEN_THEME}>
      <h1>Play against the AI</h1>
      <p>{note}</p>
      {notice}
      {saved && (
        <section aria-label="Your saved game">
          <p>{saved.text}</p>
          {saved.onContinue && (
            <button type="button" style={TAP} onClick={saved.onContinue}>
              {CONTINUE_SAVED}
            </button>
          )}
        </section>
      )}
      {SIDES.map((side, i) => (
        <div key={side}>
          <button type="button" style={TAP} ref={i === 0 ? focusFirst : undefined} onClick={() => onPick(side)}>
            {`Play as ${SIDE_NAME[side]}`}
          </button>
          <p>{`${sideFullName(side)}: ${SIDE_WHO[side]}`}</p>
        </div>
      ))}
      {onBack && (
        <button type="button" style={TAP} onClick={onBack}>
          Back
        </button>
      )}
    </main>
  );
}
