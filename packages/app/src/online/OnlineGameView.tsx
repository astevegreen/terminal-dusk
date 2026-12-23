// One online game drawn from an online game snapshot (online/onlineGame.ts): the turn line, the deadline line,
// Back, and the board through the same GameScreen the game against the AI uses. It uses no hooks, so tests can
// walk and press it without a browser. While the game is loading only the turn line and Back show.
import type { CardId } from "@terminal-dusk/engine";
import type { ReactNode } from "react";
import type { CardAffiliation, CardQuestion } from "../decisionPrompts.tsx";
import type { CardPoints, CardRules } from "../displayText.ts";
import { GamePage } from "../game/GamePage.tsx";
import { GameScreen } from "../game/GameScreen.tsx";
import { CONNECTION_LOST, deadlineText, turnText } from "./gameText.ts";
import { HeldDeadline, HeldTurnLine } from "./heldLines.tsx";
import { LOBBY_REFUSAL } from "./lobbyText.ts";
import type { OnlineGame, OnlineGameSnapshot } from "./onlineGame.ts";
import { ResignItem } from "./ResignItem.tsx";
import { RATING_WORDS, ratingChangeText } from "./ratingText.ts";
import type { RatingChange } from "./ratingText.ts";

import { themeOfPage } from "../game/themes/eraTheme.ts";

const TAP = { minHeight: 44, minWidth: 44 } as const;
const BAR = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 } as const;

/** What the view calls on the session: answer the waiting decision, resign, and close it on Back. */
export type OnlineGameActions = Pick<OnlineGame, "answer" | "close" | "resign">;

export type OnlineGameViewProps = {
  snapshot: OnlineGameSnapshot;
  /** The session, or null before it is made (the view then shows loading). */
  game: OnlineGameActions | null;
  label: (id: CardId) => string;
  question: CardQuestion;
  /** A card's rules text for the hand; left out, the hand shows names only. */
  rules?: CardRules | undefined;
  /** A card's points for its chip in the hand strip; left out, the chips show names only. */
  points?: CardPoints | undefined;
  affiliation: CardAffiliation;
  /** The rating change of a ranked game, shown once the game is over; left out, nothing about ratings shows. */
  ratingChange?: RatingChange | undefined;
  /** Returns to the lobby, after the session is closed. */
  onBack: () => void;
  /** Home on the game over panel (#779), after the session is closed; left out, the panel has no Home button. */
  onHome?: (() => void) | undefined;
  /** See the replay on the game over panel (#811): opens the recording; left out, the panel has no such button. */
  onReplay?: (() => void) | undefined;
};

/** A leaving button's action: closes the session, then goes where the button goes. */
const closingFirst = (game: OnlineGameActions | null, then: () => void) => (): void => {
  game?.close();
  then();
};

/** Home's action on the game over panel, or undefined when the screen has no home. */
const homeAction = (game: OnlineGameActions | null, onHome: (() => void) | undefined) =>
  onHome && closingFirst(game, onHome);

export function OnlineGameView({
  snapshot,
  game,
  label,
  question,
  rules,
  points,
  affiliation,
  ratingChange,
  onBack,
  onHome,
  onReplay,
}: Readonly<OnlineGameViewProps>) {
  const { frame, turn, deadline } = snapshot;
  const showing = frame !== null && turn !== "loading";
  const timed = showing && turn !== "over" && deadline !== null ? deadline : null;
  // While a move plays or an era's scoring walks, the screen shows an earlier step: the menu's turn and deadline lines
  // and the Details deadline keep that step's, and the time left keeps counting from the newest read (heldAt.tsx).
  const seq = frame?.seq;
  const back = closingFirst(game, onBack);
  const home = homeAction(game, onHome);
  const backButton = (
    <button type="button" style={TAP} onClick={back}>
      Back
    </button>
  );
  // While loading there is no game screen, so nothing plays and the lines are the newest.
  const lines = (deadlineLine: ReactNode) => (
    <>
      {deadlineLine}
      {turn === "over" && ratingChange?.kind === "changed" && (
        <p data-testid="rating-change">Rating: {ratingChangeText(ratingChange)}</p>
      )}
      {turn === "over" && ratingChange?.kind === "waiting" && (
        <p data-testid="rating-change">{RATING_WORDS.notUpdated}</p>
      )}
    </>
  );
  const signedOut = snapshot.signedOut ? <p role="alert">{LOBBY_REFUSAL.notSignedIn}</p> : null;
  // Calm and small: it is a status, not an alert, and it sits in the thin banner with no button (#1167).
  const lost = snapshot.connectionLost ? <output>{CONNECTION_LOST}</output> : null;
  const notices = (
    <>
      {signedOut}
      {lost}
    </>
  );
  // In a game, Back and the lines wait in the status strip's menu and the sign-in warning shows in the thin banner, so
  // the map gets the whole screen (L5, #485; #770). The strip's own status announces the changes.
  return (
    <GamePage theme={themeOfPage(frame, snapshot.era)}>
      {showing ? (
        <GameScreen
          frame={frame}
          recent={snapshot.recent}
          log={snapshot.log}
          seenHands={snapshot.seenHands}
          era={snapshot.era}
          label={label}
          question={question}
          rules={rules}
          points={points}
          affiliation={affiliation}
          onAnswer={
            turn === "mine" && game !== null && snapshot.answering !== true
              ? (value) => void game.answer(value)
              : undefined
          }
          sending={turn === "mine" && snapshot.answering === true}
          refusal={snapshot.refusal?.code ?? null}
          menu={
            <>
              {backButton}
              {turn !== "over" && game?.resign && snapshot.answering !== true && (
                <ResignItem onResign={() => void game.resign?.()} />
              )}
              <HeldTurnLine turn={turn} frame={frame} />
              {lines(<HeldDeadline deadline={timed} seq={seq} />)}
            </>
          }
          alert={notices}
          // New game goes back to the lobby, the Play online screen (#779).
          endPanels={{ onReplay, onNewGame: back, onHome: home }}
          deadlines={turn === "over" ? undefined : snapshot.rings}
          // Details shows the deadline in full, with whose it is (#504).
          // Held like the menu's line: while the last walk shows a step that had a deadline, both still show it.
          extraDetails={<HeldDeadline deadline={timed} seq={seq} viewer={frame.viewer} />}
        />
      ) : (
        <div style={BAR}>
          {backButton}
          <p role="status">{turnText(snapshot)}</p>
          {lines(timed === null ? null : <p>{deadlineText(timed)}</p>)}
          {notices}
        </div>
      )}
    </GamePage>
  );
}
