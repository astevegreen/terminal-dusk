// The status strip along the top (#770; docs/design/screen-layout.md): the menu and LIO's side at the left, SAE's
// side at the right, and centred between them the turn over the era, the score track and Escalation. A phone's strip
// shows short labels; the whole sentences stay in it for a screen reader (statusStrip.css).
import type { EraId, Side, Viewer } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import type { ReactNode } from "react";
import { SIDE_NAME } from "../displayText.ts";
import { StatusBar } from "./regions.tsx";
import { Tracks } from "./tracks.tsx";
import "./statusStrip.css";

/** One side's chip, in its colour, marked "You" on the viewer's own. #771 adds the emblems and the deadline ring. */
function SideChip({ side, viewer }: Readonly<{ side: Side; viewer: Viewer }>) {
  return (
    <span className="side-chip" data-side={side}>
      <b>{SIDE_NAME[side]}</b>
      {viewer === side && <span className="side-chip-you">You</span>}
    </span>
  );
}

export function StatusStrip({ frame, era, menu }: Readonly<{ frame: Frame; era: EraId | null; menu: ReactNode }>) {
  return (
    <div className="game-top">
      <div className="strip-left">
        {menu}
        <SideChip side="lio" viewer={frame.viewer} />
      </div>
      <div className="strip-middle">
        <StatusBar frame={frame} era={era} />
        <Tracks pub={frame.view.public} />
      </div>
      <div className="strip-right">
        <SideChip side="sae" viewer={frame.viewer} />
      </div>
    </div>
  );
}
