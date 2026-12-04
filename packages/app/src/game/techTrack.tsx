// The tech race track in the status strip (#882, option F3 of docs/design/screen-layout.md, 3 Dec notes item 7): its own
// column beside the score track, the same way round (LIO's end at the left, parity in the middle, SAE's at the right),
// with the one shared marker in the colour of the side it favours. A phone reads "Tech LIO +1", a large screen "LIO holds
// Networks and Orbit". Tapping it opens a small panel with the four steps (techSteps.tsx); Escape or a tap outside closes
// it and the keyboard goes back to the track. The marker's movement comes from the tech race attempt's event while the
// move player plays its beat (Decision 6): it slides to the event's new place, or shakes and shows the draw when the
// attempt failed. With reduced motion, or at Instant, no beat moves anything and the new place shows at once.
import { memo, useContext, useEffect, useId, useRef, useState } from "react";
import type { CSSProperties, RefObject } from "react";
import type { PublicState, TechRaceAttempted } from "@terminal-dusk/engine";
import { SIDE_NAME } from "../displayText.ts";
import { MoveBeat } from "./movePlayer/movePlaying.ts";
import { announceOpen, onOtherOpen } from "./openOne.ts";
import { favoured, techLong, techSentence, techShort, techViewOf } from "./techRace.ts";
import { TechSteps } from "./techSteps.tsx";
import "./techTrack.css";

/** The tech race attempt among the events of the beat playing now, if there is one. */
function attemptOf(events: readonly { kind: string }[] | undefined): TechRaceAttempted | undefined {
  return events?.find((event): event is TechRaceAttempted => event.kind === "techRaceAttempted");
}

/** "Drew 3", or "Drew 3 +1" with the first-there bonus. */
const drawText = ({ draw, bonus }: TechRaceAttempted): string => {
  const extra = bonus > 0 ? " +" + bonus : "";
  return `Drew ${draw}${extra}`;
};

/** Open while `open`: closes on Escape (the keyboard goes back to `button`), on a tap outside and when anything else on
 *  the screen opens (openOne.ts). */
function useDismiss(
  open: boolean,
  close: () => void,
  button: RefObject<HTMLButtonElement | null>,
  wrap: RefObject<HTMLDivElement | null>,
): void {
  useEffect(() => {
    if (!open) return;
    announceOpen(document, "tech");
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      close();
      button.current?.focus();
    };
    const onTap = (event: Event): void => {
      if (!(event.target instanceof Node) || wrap.current?.contains(event.target)) return;
      close();
    };
    const stopHearing = onOtherOpen(document, "tech", close);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onTap);
    return () => {
      stopHearing();
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onTap);
    };
  }, [open]);
}

/** Which end of the track the cell at `index` belongs to: LIO's (the first `steps` cells), parity or SAE's. */
function endOf(index: number, steps: number): "lio" | "parity" | "sae" {
  if (index === steps) return "parity";
  return index < steps ? "lio" : "sae";
}

function TechTrackInner({ pub }: Readonly<{ pub: PublicState }>) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement | null>(null);
  const wrap = useRef<HTMLDivElement | null>(null);
  const panelId = useId();
  // While the attempt's beat plays, the screen still holds the frame before it: the event says where the marker goes.
  const attempt = attemptOf(useContext(MoveBeat)?.events);
  // Each new attempt flips the shake's beat, so two failures in a row each shake (the pulse's way, pulse.ts). It also
  // remembers the event with the held frame it played over: the frame stays held through the beats that follow in the
  // same move (Escalation's rise, the rival's events), and the marker stays at the event's new place through them.
  const [seen, setSeen] = useState<{ event: TechRaceAttempted | null; beat: 0 | 1; pub: PublicState | null }>({
    event: null,
    beat: 0,
    pub: null,
  });
  if (attempt !== undefined && seen.event !== attempt) setSeen({ event: attempt, beat: seen.beat === 0 ? 1 : 0, pub });
  const shake = seen;
  const placed = seen.event !== null && seen.pub === pub ? seen.event.to : undefined;
  useDismiss(open, () => setOpen(false), button, wrap);
  const view = techViewOf(pub, attempt?.to ?? placed);
  if (view === null) return null;
  const cells = 2 * view.steps.length + 1;
  const at = view.marker + view.steps.length;
  const failed = attempt !== undefined && attempt.to === attempt.from;
  // Only the attempt's own beat slides the marker, from the event's old place; a jump of the replay has no such beat.
  const slid = attempt !== undefined && !failed;
  const side = favoured(view.marker);
  const drew = attempt === undefined ? null : drawText(attempt);
  return (
    <div ref={wrap} className="track-tech" data-testid="tech-track">
      <button
        ref={button}
        type="button"
        className="tech-button"
        aria-label={`${techSentence(view)}. Tap for the steps.`}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen(!open)}
      >
        <span className="tech-bar" style={{ gridTemplateColumns: `repeat(${cells}, 1fr)` }} aria-hidden="true">
          {Array.from({ length: cells }, (_, i) => (
            <span key={i} className="tech-cell" data-end={endOf(i, view.steps.length)} />
          ))}
          <span
            className="tech-marker"
            data-side={side ?? "even"}
            data-failed={failed ? shake.beat : undefined}
            data-slide={slid ? shake.beat : undefined}
            style={
              {
                left: `${(at / cells) * 100}%`,
                width: `${100 / cells}%`,
                "--from": `${(((attempt?.from ?? 0) + view.steps.length) / cells) * 100}%`,
              } as CSSProperties
            }
          />
        </span>
        <span className="tech-label" aria-hidden="true">
          {drew !== null && failed ? (
            <span className="tech-draw">{drew}</span>
          ) : (
            <>
              <span className="strip-short">{techShort(view.marker)}</span>
              <span className="strip-long">{techLong(view)}</span>
            </>
          )}
        </span>
      </button>
      {open && (
        <dialog open id={panelId} aria-label="Tech race" className="tech-panel">
          <p className="tech-panel-lead">{`${techLong(view)}. A draw of ${view.success} or more moves the marker one step.`}</p>
          <TechSteps view={view} />
          <button
            type="button"
            className="tech-close"
            onClick={() => {
              setOpen(false);
              button.current?.focus();
            }}
          >
            Close
          </button>
        </dialog>
      )}
      {drew !== null && <span className="sr-only">{`${SIDE_NAME[attempt!.side]} ${drew}`}</span>}
    </div>
  );
}

/** Wrapped in `memo`, like GamePanels: the test walkers that call function components step over its hooks. */
export const TechTrack = memo(TechTrackInner);
