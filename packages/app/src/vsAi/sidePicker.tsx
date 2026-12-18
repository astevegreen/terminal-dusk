// The side picker of a game against the AI (#769): which side the human plays, the game's note, and Back to the home
// panel, where the difficulty is chosen.
import { SIDES } from "@terminal-dusk/engine";
import type { Side } from "@terminal-dusk/engine";
import type { ReactNode } from "react";
import { SIDE_NAME, SIDE_WHO, sideFullName } from "../displayText.ts";
import { SCREEN_THEME } from "../game/themes/eraTheme.ts";

const TAP = { minHeight: 44, minWidth: 44 } as const;
export const PRACTICE_NOTE = "Practice game with developer test cards";

/** The side picker opens with the keyboard on its first side, not on the page the home menu's button left behind
 *  (#1041). A ref, not a hook: the side picker's tests call it as a plain function. Called once, when the button is
 *  drawn, since it is one function for every render. */
const focusFirstSide = (button: HTMLButtonElement | null): void => button?.focus();

export function SidePicker({
  onPick,
  note = PRACTICE_NOTE,
  notice,
  onBack,
}: Readonly<{
  onPick: (side: Side) => void;
  note?: string | undefined;
  /** Anything the app has to say before a game starts (#686). */
  notice?: ReactNode;
  /** Back to the home panel, where the difficulty is chosen (#769); left out, there is no Back button. */
  onBack?: (() => void) | undefined;
}>) {
  return (
    <main className="screen" data-theme={SCREEN_THEME}>
      <h1>Play against the AI</h1>
      <p>{note}</p>
      {notice}
      {SIDES.map((side, i) => (
        <div key={side}>
          <button type="button" style={TAP} ref={i === 0 ? focusFirstSide : undefined} onClick={() => onPick(side)}>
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
