// The two panels over the map (#779; the Panels row of docs/design/screen-layout.md): the lead cards once both are
// revealed, and the end of the game. Both read the frame and its events only. Memo-wrapped, as they hold hooks: the
// hook-free test walkers step over them (see panels.tsx).
import type { CardId } from "@terminal-dusk/engine";
import { isVoided } from "@terminal-dusk/host";
import type { Frame } from "@terminal-dusk/host";
import { memo, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { SIDE_NAME, scoreShort, statusReasonText, voidedText } from "../displayText.ts";
import type { CardPoints, CardRules } from "../displayText.ts";
import type { CardAffiliation } from "../decisionPrompts.tsx";
import { useReportFlag } from "../screenFlags.tsx";
import { CardFace } from "./cardFace.tsx";
import type { CardArt } from "./cardFace.tsx";
import { NO_MEMORY, NO_OPENING, openingPicks, remember, rememberOpening } from "./endPanelData.ts";
import type { OpeningMemory, ScoringMemory } from "./endPanelData.ts";
import { chipsOf } from "./handCards.tsx";
import type { Label } from "./regions.tsx";
import "./endPanels.css";

/** What a game's end offers besides its result: the screens its buttons open, and the page's own offer. A button whose
 *  callback is left out is not drawn. Passing this at all turns both panels on (a replay passes none). */
export type EndPanelProps = {
  /** See the replay: opens the game's replay. */
  onReplay?: (() => void) | undefined;
  /** New game: against the AI the side picker, online the Play online screen. */
  onNewGame?: (() => void) | undefined;
  /** Home: the home menu. */
  onHome?: (() => void) | undefined;
  /** The game over panel is on the screen, so the player sees the result. */
  onResultShown?: (() => void) | undefined;
  /** Said with See the replay: a game against the AI, whose replay is kept nowhere. */
  replayNote?: string | undefined;
  /** Shown in the game over panel: a free game's Full Game offer (#668). */
  offer?: ReactNode;
  /** The tutorial draws no Lead cards panel: its coach explains the picks (#1084). */
  withoutOpeningPanel?: boolean | undefined;
};

type CardData = {
  frame: Frame;
  label: Label;
  affiliation: CardAffiliation;
  points: CardPoints | undefined;
  rules: CardRules | undefined;
  art: CardArt | undefined;
};

function OpeningPanelInner({ frame, label, affiliation, points, rules, art }: Readonly<CardData>) {
  const pub = frame.view.public;
  const [memory, setMemory] = useState<OpeningMemory>(NO_OPENING);
  // Kept as each frame arrives (during the render, as the game over panel does).
  const known = rememberOpening(memory, frame);
  if (known !== memory) setMemory(known);
  const picks = openingPicks(known, pub);
  // Closed for one turn's reveal: the key is the match and the turn, so the next turn's reveal opens it again.
  const key = `${frame.matchId}:${pub.turn}`;
  const [closed, setClosed] = useState<string | null>(null);
  const [opened, setOpened] = useState<CardId | null>(null);
  const shown = picks !== null && closed !== key;
  useEffect(() => {
    if (!shown) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") setClosed(key);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [shown, key]);
  // The card in play stays out of the picks' way while they show (#1091).
  useReportFlag("opening", picks !== null && shown);
  if (picks === null || !shown) return null;
  const open = picks.find((p) => p.card === opened);
  const chip = open && chipsOf([open.card], label, points, affiliation)[0];
  const first = picks[0];
  // The engine orders the picks; this only says that their points were level, so the order is not a surprise (#1256).
  const [one, two] = picks.map((p) => points?.(p.card));
  const level = one !== undefined && one === two;
  return (
    <dialog open className="end-panel" aria-label="Lead cards" data-testid="opening-panel">
      <h2>Lead cards</h2>
      {chip ? (
        <CardFace chip={chip} rules={rules} art={art}>
          <div className="card-close-row">
            <button type="button" className="card-close" onClick={() => setOpened(null)}>
              Back to the picks
            </button>
          </div>
        </CardFace>
      ) : (
        <>
          <p>{`${level ? "Both cards have the same points. " : ""}${first ? SIDE_NAME[first.by] : ""}'s card resolves first.`}</p>
          <ol className="end-picks">
            {picks.map((p) => (
              <li key={p.card}>
                <button type="button" onClick={() => setOpened(p.card)}>
                  {`${SIDE_NAME[p.by]} picked ${label(p.card)}`}
                </button>
              </li>
            ))}
          </ol>
          <div className="end-actions">
            <button type="button" onClick={() => setClosed(key)}>
              Continue
            </button>
          </div>
        </>
      )}
    </dialog>
  );
}

/** The lead cards, revealed: both cards in the order they resolve, each opening whole when tapped. */
export const OpeningPanel = memo(OpeningPanelInner);

function GameOverPanelInner({
  frame,
  onReplay,
  onNewGame,
  onHome,
  onResultShown,
  replayNote,
  offer,
}: Readonly<{ frame: Frame } & EndPanelProps>) {
  const [memory, setMemory] = useState<ScoringMemory>(NO_MEMORY);
  // Kept as each frame arrives (during the render, the pattern React documents for state that follows props).
  const known = remember(memory, frame);
  if (known !== memory) setMemory(known);
  const pub = frame.view.public;
  const status = pub.status;
  const isOver = status.kind === "over";
  // Only when the panel comes up: the callback is a new one on each render.
  useEffect(() => {
    if (isOver) onResultShown?.();
  }, [isOver]);
  if (status.kind !== "over") return null;
  // A voided game (an account deleted: the owner's decision, 9 Dec 2026; or a rules change) has no result: never "a draw".
  const voided = isVoided(status);
  let headline = status.winner === null ? "It is a draw" : `${SIDE_NAME[status.winner]} wins`;
  if (voided) headline = "No winner";
  const why = voided ? voidedText(status, frame.viewer) : statusReasonText(status, frame.viewer);
  return (
    <dialog open className="end-panel end-over" aria-label="Game over" data-testid="game-over-panel">
      <div className="end-over-main">
        <h2>{voided ? "Game voided" : "Game over"}</h2>
        <p className="end-headline">{headline}</p>
        <p>{`Why: ${why}.`}</p>
        {pub.score !== undefined && <p>{`Final track: ${scoreShort(pub.score)}`}</p>}
        {known.rows.length > 0 && (
          <table className="end-scoring">
            <caption>The last era&apos;s scoring</caption>
            <thead>
              <tr>
                <th scope="col">Region</th>
                <th scope="col">LIO</th>
                <th scope="col">SAE</th>
              </tr>
            </thead>
            <tbody>
              {known.rows.map((row) => (
                <tr key={row.region}>
                  <th scope="row">{row.region}</th>
                  <td>{row.lio}</td>
                  <td>{row.sae}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {known.rows.length === 0 && known.seen && <p>No era was scored.</p>}
      </div>
      <div className="end-over-side">
        {offer}
        {onReplay && replayNote !== undefined && <p className="end-replay-note">{replayNote}</p>}
        <div className="end-actions">
          {onReplay && (
            <button type="button" onClick={onReplay}>
              See the replay
            </button>
          )}
          {onNewGame && (
            <button type="button" onClick={onNewGame}>
              New game
            </button>
          )}
          {onHome && (
            <button type="button" onClick={onHome}>
              Home
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}

/** The end of the game: the winner and why, the final track, the last era's scoring by region, and what to do next. */
export const GameOverPanel = memo(GameOverPanelInner);
