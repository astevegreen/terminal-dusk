// The in-game menu's Home item (#1186). Against the AI it goes straight home: the game is already kept on the device,
// so Continue game opens it again. The tutorial has no saved game, so it asks "Are you sure?" first.
import { useState } from "react";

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
    <div role="group" aria-label="Leave the tutorial">
      <p>Are you sure?</p>
      <button type="button" style={TAP} onClick={onHome}>
        Yes, go home
      </button>
      <button type="button" style={TAP} onClick={() => setAsking(false)}>
        Stay
      </button>
    </div>
  );
}
