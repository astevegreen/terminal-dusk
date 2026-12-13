// The Resign item in an online game's menu: a button that asks first, then concedes (the owner's decision of
// 13 Dec 2026). The server ends the game with the other side the winner (host resign, through `submit`).
import { memo, useState } from "react";

const TAP = { minHeight: 44, minWidth: 44 } as const;

export const RESIGN_ASK = "Are you sure? You lose this game.";

function ResignItemInner({ onResign }: Readonly<{ onResign: () => void }>) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" style={TAP} onClick={() => setAsking(true)}>
        Resign
      </button>
    );
  }
  return (
    <fieldset aria-label="Resign this game" style={{ border: 0, margin: 0, padding: 0 }}>
      <p>{RESIGN_ASK}</p>
      <button
        type="button"
        style={TAP}
        onClick={() => {
          setAsking(false);
          onResign();
        }}
      >
        Resign
      </button>
      <button type="button" style={TAP} onClick={() => setAsking(false)}>
        Keep playing
      </button>
    </fieldset>
  );
}

/** Wrapped in `memo`, like GameMenu: the test walkers step over its hooks (online/test/screenTree.ts). */
export const ResignItem = memo(ResignItemInner);
