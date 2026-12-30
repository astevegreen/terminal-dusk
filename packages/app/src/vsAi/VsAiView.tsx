// The game against the AI drawn from a session's snapshot: the game screen, its menu and its end panels, or why the game
// did not start. The tutorial draws its game with it too (split from VsAiScreen.tsx).
import type { CardId, Ruleset } from "@terminal-dusk/engine";
import type { Unavailable } from "@terminal-dusk/host";
import { useContext, useState } from "react";
import type { ReactNode } from "react";
import { FocusingGameScreen } from "../game/decisionFocus.tsx";
import { HomeItem } from "../game/homeItem.tsx";
import { GamePage } from "../game/GamePage.tsx";
import { ReplayScreen } from "../replay/ReplayScreen.tsx";
import type { ReplayRecording } from "../replay/recording.ts";
import { SaveReplayContext } from "../replay/saveContext.ts";
import type { CardAffiliation, CardQuestion } from "../decisionPrompts.tsx";
import { pointsOf } from "../displayText.ts";
import type { CardPoints, CardRules } from "../displayText.ts";
import { cardAffiliation as fixtureAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { difficultyText } from "./difficulty.tsx";
import type { SavedGameKey } from "./savedGame.ts";
import type { VsAiOptions, VsAiSession, VsAiSnapshot } from "./session.ts";
import { REMOVE_SAVED, SAVED_GAME_STUCK, SAVE_REFUSED, aiRefusalLine, startFailureLine } from "../refusalText.ts";
import { themeOfPage } from "../game/themes/eraTheme.ts";
import { StartingGame } from "./startingGame.tsx";
import { PRACTICE_NOTE } from "./sidePicker.tsx";

const TAP = { minHeight: 44, minWidth: 44 } as const;
/** The game over panel's word on the replay, which only this screen holds. */
export const REPLAY_NOT_KEPT = "The replay is not kept: it is gone once you leave with New game or Home.";
/** The same for a player who can save it to a file. */
export const REPLAY_SAVE_IT =
  "The replay is gone once you leave with New game or Home. To keep it, open it and choose Save replay in its menu.";
const fixturePoints = pointsOf(fixtureRuleset);

/** A game to play against the AI: its rules, how it starts, how its cards are named and the note shown above it. */
export type VsAiGame = {
  ruleset: Ruleset;
  makeMatch: NonNullable<VsAiOptions["makeMatch"]>;
  cardName: (id: CardId) => string;
  /** A card's yes/no question, shown in its prompt (undefined: the plain "yes or no?" text). */
  cardQuestion: CardQuestion;
  /** Whose each card is, so a prompt offers only the plays the card allows. */
  cardAffiliation: CardAffiliation;
  /** A card's rules text, shown under its name in the hand; left out, the hand shows names only. */
  cardRules?: CardRules | undefined;
  note: string;
  /** Set for the short game: its map keeps the first picture, so with the network off it asks for nothing (#668). */
  firstPictureOnly?: boolean;
  /** Which of the home menu's games this is: set, an unfinished game is kept on the device for Continue game. The
   *  tutorial and Test mode's games have none, so they are never saved. */
  saveKey?: SavedGameKey | undefined;
};

/** The game against the AI, drawn from a snapshot. */
export function VsAiView({
  snapshot,
  session,
  onNewGame,
  note = PRACTICE_NOTE,
  label = cardName,
  question = cardQuestion,
  affiliation = fixtureAffiliation,
  rules,
  points = fixturePoints,
  unavailable,
  noIntervention,
  coach,
  onHome,
  confirmHome,
}: Readonly<{
  snapshot: VsAiSnapshot;
  session: VsAiSession;
  onNewGame: () => void;
  /** Home on the game over panel: the home menu (#779); left out, the panel has no Home button. */
  onHome?: (() => void) | undefined;
  /** The menu's Home item asks "Are you sure?" first: the tutorial, whose game is not kept (#1186). */
  confirmHome?: boolean | undefined;
  note?: string | undefined;
  label?: ((id: CardId) => string) | undefined;
  question?: CardQuestion | undefined;
  affiliation?: CardAffiliation | undefined;
  /** A card's rules text for the hand; left out, as for the developer fixture, the hand shows names only. */
  rules?: CardRules | undefined;
  /** A card's points for its chip in the hand strip; the developer fixture's when left out. */
  points?: CardPoints | undefined;
  /** Why the tutorial's coach refuses an answer (#641, #916); left out, the coach refuses none. */
  unavailable?: Unavailable | undefined;
  /** The tutorial's coach leaves no intervention to choose now (credibilityWarning.ts). */
  noIntervention?: boolean | undefined;
  /** The tutorial's coaching, drawn over the game (#642); left out in every other game. */
  coach?: ReactNode;
}>) {
  const canSave = useContext(SaveReplayContext) !== null;
  const [watching, setWatching] = useState<ReplayRecording | null>(null);
  const { frame } = snapshot;
  if (watching)
    return (
      <ReplayScreen
        recording={watching}
        label={label}
        question={question}
        affiliation={affiliation}
        rules={rules}
        onClose={() => setWatching(null)}
      />
    );
  // The session is made, but its first frame has not come yet (a slow device): the keyboard keeps its place, as before
  // the session was made, and nothing says the start failed. A failed start always gives its reason (session.ts).
  if (!frame && snapshot.refusal === null && snapshot.aiRefusal === null) return <StartingGame />;
  const aiRefused = snapshot.aiRefusal ? <p role="alert">{aiRefusalLine(snapshot.aiRefusal)}</p> : null;
  const saveNote = snapshot.saveRefused ? <p role="alert">{SAVE_REFUSED}</p> : null;
  const over = frame?.view.public.status.kind === "over";
  // Watch replay once the game can be watched, and New game once it is over or when it never started.
  const actions = (
    <>
      {snapshot.replayReady && (
        <button type="button" style={TAP} onClick={() => setWatching(session.replay())}>
          Watch replay
        </button>
      )}
      {frame && onHome && <HomeItem onHome={onHome} confirm={confirmHome} />}
      {(!frame || over) && (
        <button type="button" style={TAP} onClick={onNewGame}>
          New game
        </button>
      )}
    </>
  );
  // In a game the note, Watch replay and New game wait in the status strip's menu, and the AI's refusal shows in the
  // thin banner, so the map gets the whole screen (L5, #485; #770).
  return (
    <GamePage theme={themeOfPage(frame, snapshot.era)}>
      {frame ? (
        <FocusingGameScreen
          frame={frame}
          recent={snapshot.recent}
          log={snapshot.log}
          seenHands={snapshot.seenHands}
          era={snapshot.era}
          label={label}
          question={question}
          affiliation={affiliation}
          rules={rules}
          points={points}
          onAnswer={(value) => void session.answer(value)}
          unavailable={unavailable}
          noIntervention={noIntervention}
          refusal={snapshot.refusal}
          menu={
            <>
              <p>{note}</p>
              {actions}
            </>
          }
          alert={
            <>
              {aiRefused}
              {saveNote}
            </>
          }
          detailsNote={difficultyText(snapshot.tier)}
          // The tutorial ends on the same Game over panel (#1084); its coach explains turn 1's lead cards, so the
          // Lead cards panel shows from turn 2 (playtest round 6).
          endPanels={{
            onReplay: snapshot.replayReady ? () => setWatching(session.replay()) : undefined,
            onNewGame,
            onHome,
            onResultShown: () => session.resultShown(),
            replayNote: canSave ? REPLAY_SAVE_IT : REPLAY_NOT_KEPT,
            withoutOpeningPanel: coach !== undefined && frame.view.public.turn <= 1,
          }}
        />
      ) : (
        <>
          <p>{note}</p>
          {aiRefused}
          <p role="alert">{snapshot.saveStuck ? SAVED_GAME_STUCK : startFailureLine(snapshot.refusal)}</p>
          {actions}
          {snapshot.saveStuck && (
            <button
              type="button"
              style={TAP}
              onClick={() => {
                session.removeSave();
                onNewGame();
              }}
            >
              {REMOVE_SAVED}
            </button>
          )}
        </>
      )}
      {frame && coach}
    </GamePage>
  );
}
