// The score track and the Escalation track in the status strip, drawn from the frame's public state alone
// (docs/architecture.md, Decision 6; A15, issue #448; #770). Both are hidden on a map without scoring. The strip
// shows a short label; the whole sentences are kept for a screen reader (statusStrip.css). The tech race track
// (techTrack.tsx, #882) sits between them and is the one tappable piece.
import { closedRegions } from "@terminal-dusk/host/first-deck";
import type { PublicState } from "@terminal-dusk/engine";
import { TechTrack } from "./techTrack.tsx";
import { ESCALATION_NAME, regionNamer, scoreShort, scoreText } from "../displayText.ts";

/** Escalation's top level: the crisis. */
const ESCALATION_TOP = 6;

function ScoreTrack({ score, end }: Readonly<{ score: number; end: number }>) {
  const percent = ((score + end) / (2 * end)) * 100;
  return (
    <div className="track-score">
      <span className="sr-only">{`LIO wins at -${end}`}</span>
      <div
        className="track-bar"
        role="meter"
        aria-label="Score track"
        aria-valuemin={-end}
        aria-valuemax={end}
        aria-valuenow={score}
        aria-valuetext={scoreText(score)}
      >
        <span className="track-marker" style={{ left: `${percent}%` }} />
      </div>
      <span className="sr-only">{`SAE wins at +${end}`}</span>
      <span className="sr-only">{`Score: ${scoreText(score)}`}</span>
      <span className="track-label" aria-hidden="true">
        <span className="track-value">{scoreShort(score)}</span>
        <span className="strip-long">{`${end} at either end wins`}</span>
      </span>
    </div>
  );
}

/** "Closed: Europe, East and South Asia", or "Closed: none": the regions Escalation has closed. */
export function closedText(pub: PublicState): string {
  const name = regionNamer(pub);
  return `Closed: ${closedRegions(pub).map(name).join(", ") || "none"}`;
}

/** "Escalation 3 of 6: Confrontation. Closed: Europe, East and South Asia" (or "Closed: none"). */
const escalationText = (pub: PublicState, escalation: number): string =>
  `Escalation ${escalation} of ${ESCALATION_TOP}: ${ESCALATION_NAME[escalation] ?? ""}. ${closedText(pub)}`;

/** Escalation's level in short, over one segment for each level from 0 to the top, lit up to this one. */
function EscalationTrack({ pub, escalation }: Readonly<{ pub: PublicState; escalation: number }>) {
  const levels = Array.from({ length: ESCALATION_TOP + 1 }, (_, level) => level);
  return (
    <p className="track-escalation">
      <span className="sr-only">{escalationText(pub, escalation)}</span>
      <span aria-hidden="true">
        <span className="strip-short">{`Esc ${escalation}`}</span>
        <span className="strip-long">{`Escalation ${escalation}: ${ESCALATION_NAME[escalation] ?? ""}`}</span>
      </span>
      <span className="esc-segments" aria-hidden="true">
        {levels.map((level) => (
          <span key={level} className="esc-segment" data-on={level <= escalation} />
        ))}
      </span>
    </p>
  );
}

/** The two tracks in one region of the status strip; nothing when the map has no scoring. */
export function Tracks({ pub }: Readonly<{ pub: PublicState }>) {
  const scoring = pub.map?.scoring;
  if (scoring === undefined) return null;
  return (
    <section aria-label="Score, tech race and Escalation" data-testid="tracks" className="game-tracks">
      {pub.score !== undefined && <ScoreTrack score={pub.score} end={scoring.track.end} />}
      <TechTrack pub={pub} />
      {pub.escalation !== undefined && <EscalationTrack pub={pub} escalation={pub.escalation} />}
    </section>
  );
}
