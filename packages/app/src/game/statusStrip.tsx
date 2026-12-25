// The status strip along the top (#770; docs/design/screen-layout.md): the menu and LIO's side at the left, SAE's
// side at the right, and centred between them the turn over the era, the score track and Escalation. A phone's strip
// shows short labels; the whole sentences stay in it for a screen reader (statusStrip.css). Each side's emblem sits at
// its end, lit while it is to move, with an online game's deadline ring around it (sideEmblem.tsx, #771).
import type { EraId, Side, Viewer } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import type { ReactNode } from "react";
import { SIDE_NAME } from "../displayText.ts";
import type { DeadlineRings, RingDeadline } from "../online/matchClock.ts";
import { DeadlineRing, SideEmblem } from "./sideEmblem.tsx";
import { sidesToMove } from "./turnCues.ts";
import { StatusBar } from "./regions.tsx";
import type { Walking } from "./regions.tsx";
import { Tracks } from "./tracks.tsx";
import "./statusStrip.css";

type StripProps = {
  frame: Frame;
  era: EraId | null;
  menu: ReactNode;
  /** An online game's deadline rings (#771): one for each side to move with a deadline; left out, none. */
  deadlines?: DeadlineRings | undefined;
  /** True while an era's scoring walks: the status text says so (#785). */
  walking?: Walking;
};

/**
 * One side's end of the strip: its emblem at the outer end, lit while it is to move (#771), with its deadline ring
 * when it has one, and its chip in its colour, marked "You" on the viewer's own.
 */
function SideEnd({
  side,
  viewer,
  toMove,
  ring,
}: Readonly<{ side: Side; viewer: Viewer; toMove: boolean; ring: RingDeadline | undefined }>) {
  const emblem = (
    <span className="side-mark" data-side={side}>
      <SideEmblem side={side} lit={toMove} />
      {toMove && ring !== undefined && <DeadlineRing deadline={ring} />}
    </span>
  );
  const chip = (
    <span className="side-chip" data-side={side} data-to-move={toMove ? "true" : undefined}>
      <b>{SIDE_NAME[side]}</b>
      {viewer === side && <span className="side-chip-you">You</span>}
      {toMove && <span className="sr-only">, to move</span>}
    </span>
  );
  return side === "lio" ? (
    <>
      {emblem}
      {chip}
    </>
  ) : (
    <>
      {chip}
      {emblem}
    </>
  );
}

export function StatusStrip({ frame, era, menu, deadlines, walking = false }: Readonly<StripProps>) {
  const toMove = sidesToMove(frame.view.public);
  const end = (side: Side) => (
    <SideEnd side={side} viewer={frame.viewer} toMove={toMove.includes(side)} ring={deadlines?.[side]} />
  );
  return (
    <div className="game-top">
      <div className="strip-left">
        {menu}
        {end("lio")}
      </div>
      <div className="strip-middle">
        <StatusBar frame={frame} era={era} walking={walking} />
        <Tracks pub={frame.view.public} events={frame.events} />
      </div>
      <div className="strip-right">{end("sae")}</div>
    </div>
  );
}
