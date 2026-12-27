// The scoring card and the era's total panel (#777; docs/design/screen-layout.md, Scoring card and Panels). No hooks:
// ScoringWalk holds which region is shown and passes it in, so tests render and walk these without a browser. Every
// number is an event's (scoringWalk.ts): the card says what each side holds in the region, and the points and the
// track's move the events gave.
import type { Side } from "@terminal-dusk/engine";
import type { Ref } from "react";
import { SIDE_NAME, scoreText } from "../displayText.ts";
import { swingText } from "./scoringSwing.ts";
import { LEVEL_WORDS, cappedAt, cappedShort, cappedText, regionFacts } from "./scoringWalk.ts";
import type { RegionFacts, ScoredRegion, ScoringEntry } from "./scoringWalk.ts";
import "./scoringWalk.css";

const SIDE_ORDER: readonly Side[] = ["lio", "sae"];
const plural = (n: number, word: string): string => `${n} ${word}${n === 1 ? "" : "s"}`;

/** What one side holds in the region, in a line: "ahead, 4 of 7 countries, 2 of 3 battlegrounds". */
function holdsText(facts: RegionFacts, side: Side): string {
  const s = facts.sides[side];
  // Nothing to count, and a phone's card has no line to spare.
  if (s.level === "none") return LEVEL_WORDS.none;
  const grounds = facts.battlegrounds === 1 ? "battleground" : "battlegrounds";
  return `${LEVEL_WORDS[s.level]}, ${s.countries} of ${facts.countries} countries, ${s.battlegrounds} of ${facts.battlegrounds} ${grounds}`;
}

/** The track's move in words, or that it did not move. */
const moveText = (move: ScoredRegion["move"]): string =>
  move === null
    ? "The score track does not move."
    : `The score track moves from ${scoreText(move.from)} to ${scoreText(move.to)}.`;

type CardProps = {
  entry: ScoringEntry;
  /** Which region of the entry's list is shown. */
  at: number;
  onNext: () => void;
  onSkip: () => void;
  nextRef?: Ref<HTMLButtonElement>;
};

export function ScoringCard({ entry, at, onNext, onSkip, nextRef }: Readonly<CardProps>) {
  const { batch, pub } = entry;
  const scored = batch.regions[at]!;
  const facts = regionFacts(pub, scored.region);
  const last = at === batch.regions.length - 1;
  const capped = cappedAt(batch, pub, at);
  return (
    <section className="game-scoring" aria-label="Era scoring" data-testid="scoring-card">
      <h2 className="scoring-name">
        {facts.name}
        {facts.closed && <span className="scoring-closed">closed</span>}
      </h2>
      <p className="scoring-step">{`Region ${at + 1} of ${batch.regions.length}`}</p>
      {facts.worth !== undefined && (
        <p className="scoring-worth">
          {`Worth: present ${facts.worth.present}, ahead ${facts.worth.ahead}, every battleground ${facts.worth.all}, +1 for each one held`}
        </p>
      )}
      <ul className="scoring-sides">
        {SIDE_ORDER.map((side) => (
          <li key={side} data-side={side}>
            <strong>{SIDE_NAME[side]}</strong>
            <span className="scoring-holds">{holdsText(facts, side)}</span>
            <span className="scoring-points">{plural(scored[side], "point")}</span>
          </li>
        ))}
      </ul>
      <p className="scoring-move">
        {moveText(scored.move)}
        {/* The region's own swing, in the score track's words (#889): the region header steps aside during the walk (#785). */}
        {scored.move !== null && (
          <strong className="scoring-swing" data-testid="scoring-swing">
            {swingText(scored.move)}
          </strong>
        )}
        {/* Short, on the move's own line: a line of its own pushed the buttons off the phone's screen. */}
        {capped !== null && (
          <strong className="scoring-capped" data-testid="scoring-capped">
            {cappedShort(capped)}
          </strong>
        )}
      </p>
      <div className="scoring-buttons">
        <button type="button" ref={nextRef} onClick={onNext}>
          {last ? "Show the total" : "Next region"}
        </button>
        {!last && (
          <button type="button" onClick={onSkip}>
            Skip to the end
          </button>
        )}
      </div>
    </section>
  );
}

type TotalProps = { entry: ScoringEntry; onDone: () => void; doneRef?: Ref<HTMLButtonElement> };

export function ScoringTotal({ entry, onDone, doneRef }: Readonly<TotalProps>) {
  const { batch, pub } = entry;
  const capped = cappedAt(batch, pub);
  return (
    <dialog open className="game-scoring-total" aria-label="Era scoring total" data-testid="scoring-total">
      <h2>Era scoring</h2>
      <table>
        <thead>
          <tr>
            <th scope="col">Region</th>
            <th scope="col">{SIDE_NAME.lio}</th>
            <th scope="col">{SIDE_NAME.sae}</th>
          </tr>
        </thead>
        <tbody>
          {batch.regions.map((scored) => {
            const facts = regionFacts(pub, scored.region);
            return (
              <tr key={scored.region}>
                <th scope="row">
                  {facts.name}
                  {facts.closed && <span className="scoring-closed">closed</span>}
                </th>
                <td>{scored.lio}</td>
                <td>{scored.sae}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="scoring-track">
        {batch.track === null
          ? "The score track did not move."
          : `The score track moved from ${scoreText(batch.track.from)} to ${scoreText(batch.track.to)}.`}
        {capped !== null && (
          <>
            {" "}
            <span className="scoring-capped" data-testid="scoring-capped" title={cappedText(capped)}>
              {cappedShort(capped)}
            </span>
          </>
        )}
      </p>
      <button type="button" ref={doneRef} onClick={onDone}>
        Continue
      </button>
    </dialog>
  );
}
