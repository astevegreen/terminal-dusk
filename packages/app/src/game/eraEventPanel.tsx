// The large panel for an era's event (#1106), for every viewer: it stays until Continue or Escape. Who shows it says
// so through EraEventStepContext: a live screen after the era's scoring walk (ScoringWalk.tsx), and a replay on the
// step that starts the event (ReplayEraEvent below). Both parts that hold state are memo-wrapped, like ScoringHold, so
// the hook-free test walkers step over them.
import type { CardId } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { firstDeckEraTitle } from "@terminal-dusk/host/first-deck";
import { createContext, memo, useContext, useEffect, useId, useMemo, useState } from "react";
import type { ReactNode, RefObject } from "react";
import { EraEventsContext, eraEventOf, eraEventStartedIn } from "../eraEvents.ts";
import { EraEventFace } from "./eraEventFace.tsx";

export type EraEventStep = { event: CardId; onDone: () => void; doneRef?: RefObject<HTMLButtonElement | null> };

export const EraEventStepContext = createContext<EraEventStep | null>(null);

/** The panel, drawn inside the game screen's grid; nothing when no event is shown. */
function EraEventPanelInner() {
  const step = useContext(EraEventStepContext);
  const event = eraEventOf(useContext(EraEventsContext), step?.event);
  const textId = useId();
  if (step === null || event === undefined) return null;
  return (
    <dialog open className="game-era-event" data-testid="era-event" aria-label={event.name} aria-describedby={textId}>
      <EraEventFace event={event} when={firstDeckEraTitle(event.era)} textId={textId}>
        <button type="button" ref={step.doneRef} onClick={step.onDone}>
          Continue
        </button>
      </EraEventFace>
    </dialog>
  );
}

export const EraEventPanel = memo(EraEventPanelInner);

/**
 * A replay's event: the step that starts it shows the panel until Continue, Escape or another step; `onShown` stops
 * Play there, so it stays until the viewer moves on. The keyboard stays on the step controls.
 */
function ReplayEraEventInner({
  frame,
  onShown,
  children,
}: Readonly<{ frame: Frame; onShown: () => void; children: ReactNode }>) {
  const known = useContext(EraEventsContext);
  const [closed, setClosed] = useState<number | null>(null);
  const { seq } = frame;
  // Coming back to the step shows it again.
  if (closed !== null && closed !== seq) setClosed(null);
  const started = eraEventOf(known, eraEventStartedIn(frame.events))?.id;
  const event = closed === seq ? undefined : started;
  useEffect(() => {
    if (event !== undefined) onShown();
    // Only as it opens: a Play pressed over it goes on.
  }, [event, seq]);
  useEffect(() => {
    if (event === undefined) return undefined;
    const onKey = (key: KeyboardEvent): void => {
      if (key.key !== "Escape" || key.defaultPrevented) return;
      key.preventDefault();
      setClosed(seq);
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [event, seq]);
  const step = useMemo(
    (): EraEventStep | null => (event === undefined ? null : { event, onDone: () => setClosed(seq) }),
    [event, seq],
  );
  return <EraEventStepContext.Provider value={step}>{children}</EraEventStepContext.Provider>;
}

export const ReplayEraEvent = memo(ReplayEraEventInner);
