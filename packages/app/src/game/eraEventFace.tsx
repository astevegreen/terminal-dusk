// An era's event as it reads (#1106): on the large panel, in the Codex and when its name is opened from the log. It is
// no card of either side, so it has no picture, side or points: `when` says the era it belongs to, and `children` is
// the face's one button, if it has one.
import type { CardId } from "@terminal-dusk/engine";
import { useContext } from "react";
import type { ReactNode } from "react";
import { EraEventsContext, eraEventOf, happensText } from "../eraEvents.ts";
import type { EraEventCard } from "../eraEvents.ts";
import { CloseCard } from "./cardFace.tsx";
import "./eraEvent.css";

export function EraEventFace({
  event,
  when,
  textId,
  children,
}: Readonly<{ event: EraEventCard; when: string; textId?: string; children?: ReactNode }>) {
  return (
    <div className="era-event-face">
      <div className="era-event-head">
        <div>
          <p className="era-event-when">{when}</p>
          <h2 className="era-event-name">{event.name}</h2>
        </div>
        {children}
      </div>
      <p className="era-event-text" id={textId}>
        {event.text}
      </p>
      <h3>History</h3>
      <p className="era-event-history">{event.history}</p>
    </div>
  );
}

/** An opened card named by `card`: the era event's face when it names one, else `children`, the card's own face. */
export function EraEventOr({ card, children }: Readonly<{ card: CardId; children: ReactNode }>) {
  const event = eraEventOf(useContext(EraEventsContext), card);
  if (event === undefined) return children;
  return (
    <EraEventFace event={event} when={happensText(event.era)}>
      <CloseCard />
    </EraEventFace>
  );
}
