// The in-game menu's Home item (#1186). Against the AI it goes straight home: the game is already kept on the device,
// so Continue game opens it again. The tutorial and Test mode's games are not saved, so there it asks first and says the game is gone.
import { useState } from "react";

/** Asked before leaving a game that is kept nowhere. */
export const LEAVE_ASK = "Are you sure? This game is not saved: once you go home, it is gone.";

const TAP = { minHeight: 44, minWidth: 44 } as const;

export function HomeItem({ onHome, confirm = false }: Readonly<{ onHome: () => void; confirm?: boolean | undefined }>) {
  const [asking, setAsking] = useState(false);
  if (!asking)
    return (
      <button type="button" style={TAP} onClick={confirm ? () => setAsking(true) : onHome}>
        Home
      </button>
    );
  return (
    <div>
      <p>{LEAVE_ASK}</p>
      <button type="button" style={TAP} onClick={onHome}>
        Yes, go home
      </button>
      <button type="button" style={TAP} onClick={() => setAsking(false)}>
        Stay
      </button>
    </div>
  );
}
