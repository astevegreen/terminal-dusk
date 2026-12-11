// The online and watch menus' lines held to the step the game screen shows (game/movePlayer/heldAt.tsx; Decision
// (architect) on the #785 follow-up): while a move plays or an era's scoring walks, the turn line, the deadline line, the
// Details deadline and the watcher's "Waiting for …" keep that step's, and take the newest once the screen catches up.
// The deadline is held, not its words, so the time left still counts from the newest read. Each sits inside the game
// page, which says the step shown. Wrapped in `memo`, like ScoringHold: the test walkers that call function components
// step over their hooks.
import type { Viewer } from "@terminal-dusk/engine";
import { memo } from "react";
import { useHeldAt } from "../game/movePlayer/heldAt.tsx";
import { deadlineDetail, deadlineText, turnText } from "./gameText.ts";
import type { OnlineDeadline } from "./matchClock.ts";
import type { OnlineGameSnapshot } from "./onlineGame.ts";
import { watchText } from "./watch/watchText.ts";

type TurnOf = Pick<OnlineGameSnapshot, "turn" | "frame">;

function HeldTurnLineInner({ turn, frame }: Readonly<TurnOf>) {
  return <p>{turnText(useHeldAt<TurnOf>({ turn, frame }, frame?.seq))}</p>;
}

function HeldWatchLineInner({ turn, frame }: Readonly<TurnOf>) {
  return <p>{watchText(useHeldAt<TurnOf>({ turn, frame }, frame?.seq))}</p>;
}

/** `deadline`: the newest one, or null. `viewer` given, the line is the Details panel's, which says whose it is. */
function HeldDeadlineInner({
  deadline,
  seq,
  viewer,
}: Readonly<{ deadline: OnlineDeadline | null; seq: number | undefined; viewer?: Viewer }>) {
  const held = useHeldAt(deadline, seq);
  if (held === null) return null;
  const counting = deadline === null ? held : { ...held, now: deadline.now };
  return viewer === undefined ? (
    <p>{deadlineText(counting)}</p>
  ) : (
    <p data-testid="deadline-detail">{deadlineDetail(counting, viewer)}</p>
  );
}

export const HeldTurnLine = memo(HeldTurnLineInner);
export const HeldWatchLine = memo(HeldWatchLineInner);
export const HeldDeadline = memo(HeldDeadlineInner);
