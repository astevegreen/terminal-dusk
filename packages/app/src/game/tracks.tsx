// The score track and the Escalation track in the status strip, drawn from the frame's public state alone
// (docs/architecture.md, Decision 6; A15, issue #448; #770). Both are hidden on a map without scoring. The strip
// shows a short label; the whole sentences are kept for a screen reader (statusStrip.css). The tech race track
// (techTrack.tsx, #882) sits between them. A tap on any of the three says what it means (explain.tsx).
// They move with their events (#889): while the move player plays a scoreChanged beat the marker slides from the event's
// old place with "+2 LIO" over the label; an escalationChanged beat fills or empties the segments one step at a time with
// a pulse; and during an era's scoring each region's swing shows the same way (scoringSwing.ts). Skip, Instant and a
// jump of the replay start nothing: the new place shows at once, and with reduced motion the piece wears a steady
// highlight when the frame's events moved it (statusStrip.css).
import { closedRegions } from "@terminal-dusk/host/first-deck";
import type { GameEvent, PublicState } from "@terminal-dusk/engine";
import { memo, useContext } from "react";
import type { CSSProperties } from "react";
import { TechTrack } from "./techTrack.tsx";
import { ESCALATION_NAME, regionNamer, scoreShort, scoreText } from "../displayText.ts";
import { useBeatEvent } from "./movePlayer/beatEvent.ts";
import { Explain } from "./explain.tsx";
import { ESCALATION_TOP, explainEscalation, explainScore } from "./explainText.ts";
import { ScoringSwing, swingText } from "./scoringSwing.ts";
import "./trackMoves.css";

type Events = readonly GameEvent[] | undefined;

/** True when the frame on screen carries an event of `kind`: the reduced-motion highlight's cue (an event, not a comparison). */
const brought = (events: Events, kind: GameEvent["kind"]): "true" | undefined =>
  events?.some((event) => event.kind === kind) ? "true" : undefined;

function ScoreTrackInner({
  pub,
  score,
  end,
  events,
}: Readonly<{ pub: PublicState; score: number; end: number; events: Events }>) {
  const beat = useBeatEvent("scoreChanged", pub);
  const walk = useContext(ScoringSwing);
  // The beat's event, or the region on the scoring card, says where the marker goes and where it came from.
  const move = walk === null ? (beat.event ?? null) : walk.move;
  const slide = walk === null ? beat.beat : walk.step % 2;
  const shown = walk?.place ?? beat.event?.to ?? beat.held?.to ?? score;
  const percent = ((shown + end) / (2 * end)) * 100;
  const moved = move !== null && move.to !== move.from;
  return (
    <div className="track-score">
      <span className="sr-only">{`LIO wins at LIO ${end}`}</span>
      <div // NOSONAR: role="meter" on a div: a native <meter> cannot hold the marker span
        className="track-bar"
        role="meter"
        aria-label="Score track"
        aria-valuemin={-end} // NOSONAR: a whole number, negated
        aria-valuemax={end}
        aria-valuenow={shown}
        aria-valuetext={scoreText(shown)}
      >
        <span
          // A new key for each slide restarts its animation, so each region or event in a row slides.
          key={moved ? `slide-${slide}` : "rest"}
          className="track-marker"
          data-slide={moved ? slide : undefined}
          data-changed={brought(events, "scoreChanged")}
          style={
            { left: `${percent}%`, "--from": `${(((move?.from ?? 0) + end) / (2 * end)) * 100}%` } as CSSProperties
          }
        />
      </div>
      <span className="sr-only">{`SAE wins at SAE ${end}`}</span>
      <span className="sr-only">{`Score: ${scoreText(shown)}`}</span>
      <span className="track-label" aria-hidden="true">
        <span className="track-value">{scoreShort(shown)}</span>
        <span className="strip-long">{`${end} at either end wins`}</span>
      </span>
      {move !== null && moved && (
        <span key={slide} className="track-swing" aria-hidden="true">
          {swingText(move)}
        </span>
      )}
      <Explain what="score" lines={explainScore(pub)} />
    </div>
  );
}

/** Wrapped in `memo`, like TechTrack: the test walkers that call function components step over its hooks. */
const ScoreTrack = memo(ScoreTrackInner);

/** "Closed: Europe, East and South Asia", or "Closed: none": the regions Escalation has closed. */
export function closedText(pub: PublicState): string {
  const name = regionNamer(pub);
  return `Closed: ${closedRegions(pub).map(name).join(", ") || "none"}`;
}

/** "Escalation 3 of 6: Confrontation. Closed: Europe, East and South Asia" (or "Closed: none"). */
const escalationText = (pub: PublicState, escalation: number): string =>
  `Escalation ${escalation} of ${ESCALATION_TOP}: ${ESCALATION_NAME[escalation] ?? ""}. ${closedText(pub)}`;

/**
 * Escalation's level in short, over one segment for each level from 1 to the top, as many lit as the level (none at 0). While its beat
 * plays, the segments between the old level and the new one change one at a time (`--step` is each one's turn, the
 * top one first when it falls), and the whole row pulses.
 */
function EscalationTrackInner({
  pub,
  escalation,
  events,
}: Readonly<{ pub: PublicState; escalation: number; events: Events }>) {
  const beat = useBeatEvent("escalationChanged", pub);
  const change = beat.event;
  const level = change?.to ?? beat.held?.to ?? escalation;
  const levels = Array.from({ length: ESCALATION_TOP }, (_, i) => i + 1);
  const rising = change !== undefined && change.to > change.from;
  const stepOf = (at: number): { move: "up" | "down"; step: number } | null => {
    if (change === undefined) return null;
    if (rising) return at > change.from && at <= change.to ? { move: "up", step: at - change.from } : null;
    return at > change.to && at <= change.from ? { move: "down", step: change.from - at + 1 } : null;
  };
  return (
    <p className="track-escalation">
      <span className="sr-only">{escalationText(pub, level)}</span>
      <span aria-hidden="true">
        <span className="strip-short">{`Esc ${level}`}</span>
        <span className="strip-long">{`Escalation ${level}: ${ESCALATION_NAME[level] ?? ""}`}</span>
      </span>
      <span
        // A new key for each event restarts the steps, so two changes in a row each play.
        key={change === undefined ? "rest" : beat.beat}
        className="esc-segments"
        aria-hidden="true"
        data-pulse={change === undefined ? undefined : "true"}
        data-changed={brought(events, "escalationChanged")}
      >
        {levels.map((at) => {
          const turn = stepOf(at);
          return (
            <span
              key={at}
              className="esc-segment"
              data-on={at <= level}
              data-move={turn?.move}
              style={turn === null ? undefined : { animationDelay: `${turn.step * 150}ms` }}
            />
          );
        })}
      </span>
    </p>
  );
}

const EscalationTrack = memo(EscalationTrackInner);

/** The two tracks in one region of the status strip; nothing when the map has no scoring. `events` are the shown frame's. */
export function Tracks({ pub, events }: Readonly<{ pub: PublicState; events?: Events }>) {
  const scoring = pub.map?.scoring;
  if (scoring === undefined) return null;
  return (
    <section aria-label="Score, tech race and Escalation" data-testid="tracks" className="game-tracks">
      {pub.score !== undefined && <ScoreTrack pub={pub} score={pub.score} end={scoring.track.end} events={events} />}
      <TechTrack pub={pub} events={events} />
      {pub.escalation !== undefined && (
        <div className="explained">
          <EscalationTrack pub={pub} escalation={pub.escalation} events={events} />
          <Explain what="escalation" lines={explainEscalation(pub)} />
        </div>
      )}
    </section>
  );
}
