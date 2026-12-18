// Playing against the AI: a side picker, then the game screen for the human's side, at the difficulty chosen on the
// home panel (#769). The AI runs in a Web Worker (createWorkerAi) unless a test passes another opponent. Seeds and
// the clock come from appRoot.tsx.
import { SIDES } from "@terminal-dusk/engine";
import type { CardId, Ruleset, Side } from "@terminal-dusk/engine";
import type { Unavailable } from "@terminal-dusk/host";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { FocusingGameScreen } from "../game/decisionFocus.tsx";
import { HomeItem } from "../game/homeItem.tsx";
import { GamePage } from "../game/GamePage.tsx";
import { ReplayScreen } from "../replay/ReplayScreen.tsx";
import type { ReplayRecording } from "../replay/recording.ts";
import type { CardAffiliation, CardQuestion } from "../decisionPrompts.tsx";
import { SIDE_NAME, SIDE_WHO, pointsOf, sideFullName } from "../displayText.ts";
import type { CardPoints, CardRules } from "../displayText.ts";
import { cardAffiliation as fixtureAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { FullGameOffer } from "../tutorial/FullGameOffer.tsx";
import type { AiTier, MakeAi } from "./aiOpponent.ts";
import { DEFAULT_TIER, difficultyText } from "./difficulty.tsx";
import type { KeyValueStore } from "../platform/storage.ts";
import type { SavedAiGame, SavedGameKey } from "./savedGame.ts";
import { vsAiOptions } from "./sessionOptions.ts";
import { createVsAiSession } from "./session.ts";
import type { VsAiOptions } from "./session.ts";
import type { VsAiSession, VsAiSnapshot } from "./session.ts";
import { SAVE_REFUSED, aiRefusalLine, startFailureLine } from "../refusalText.ts";
import { SCREEN_THEME, themeOfPage } from "../game/themes/eraTheme.ts";
import { SharpTilesWanted } from "../game/map/SharpTiles.tsx";

const TAP = { minHeight: 44, minWidth: 44 } as const;
export const PRACTICE_NOTE = "Practice game with developer test cards";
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
  /** A free player's game: its end shows the Full Game offer (#668, #686). App sets it, never for an owner. */
  offerFullGame?: boolean | undefined;
  /** Which of the home menu's games this is: set, an unfinished game is kept on the device for Continue game. The
   *  tutorial and Test mode's games have none, so they are never saved. */
  saveKey?: SavedGameKey | undefined;
};

/** The side picker opens with the keyboard on its first side, not on the page the home menu's button left behind
 *  (#1041). A ref, not a hook: the side picker's tests call it as a plain function. Called once, when the button is
 *  drawn, since it is one function for every render. */
const focusFirstSide = (button: HTMLButtonElement | null): void => button?.focus();

export function SidePicker({
  onPick,
  note = PRACTICE_NOTE,
  notice,
  onBack,
}: Readonly<{
  onPick: (side: Side) => void;
  note?: string | undefined;
  /** Anything the app has to say before a game starts (#686). */
  notice?: ReactNode;
  /** Back to the home panel, where the difficulty is chosen (#769); left out, there is no Back button. */
  onBack?: (() => void) | undefined;
}>) {
  return (
    <main className="screen" data-theme={SCREEN_THEME}>
      <h1>Play against the AI</h1>
      <p>{note}</p>
      {notice}
      {SIDES.map((side, i) => (
        <div key={side}>
          <button type="button" style={TAP} ref={i === 0 ? focusFirstSide : undefined} onClick={() => onPick(side)}>
            {`Play as ${SIDE_NAME[side]}`}
          </button>
          <p>{`${sideFullName(side)}: ${SIDE_WHO[side]}`}</p>
        </div>
      ))}
      {onBack && (
        <button type="button" style={TAP} onClick={onBack}>
          Back
        </button>
      )}
    </main>
  );
}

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
  coach,
  offer,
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
  /** Shown in the game over panel: a free game's Full Game offer (#668, #779). */
  offer?: ReactNode;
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
  /** The tutorial's coaching, drawn over the game (#642); left out in every other game. */
  coach?: ReactNode;
}>) {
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
          // The tutorial ends on the same Game over panel (#1084); its coach explains the lead cards, so it has no
          // Lead cards panel over the coach.
          endPanels={{
            onReplay: snapshot.replayReady ? () => setWatching(session.replay()) : undefined,
            onNewGame,
            onHome,
            offer,
            withoutOpeningPanel: coach !== undefined,
          }}
        />
      ) : (
        <>
          <p>{note}</p>
          {aiRefused}
          <p role="alert">{startFailureLine(snapshot.refusal)}</p>
          {actions}
        </>
      )}
      {frame && coach}
    </GamePage>
  );
}

/**
 * Starts a session, shows it, and returns the clean-up that stops it (and so the AI) when the screen goes.
 * It runs as an effect, so React's development double start makes and stops a spare session, nothing worse.
 */
export function openSession(start: () => VsAiSession, show: (session: VsAiSession) => void): () => void {
  const session = start();
  show(session);
  return () => session.stop();
}

/** The running session's game view, drawn with the chosen game's names, and note. */
export function Game({
  session,
  onNewGame,
  onHome,
  confirmHome,
  game,
}: Readonly<{
  session: VsAiSession;
  onNewGame: () => void;
  onHome?: (() => void) | undefined;
  /** The menu's Home asks "Are you sure?" first: a game that is not kept (#1186). */
  confirmHome?: boolean | undefined;
  game?: VsAiGame | undefined;
}>) {
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  // The free game, the one that ends with the Full Game offer, plays with the network off and asks for nothing (#668;
  // freeGameOffer.e2e.ts counts every request), so its map keeps the first picture, as the tutorial's does (#878).
  return (
    <SharpTilesWanted value={!game?.offerFullGame}>
      <VsAiView
        snapshot={snapshot}
        session={session}
        onNewGame={onNewGame}
        note={game?.note}
        label={game?.cardName}
        question={game?.cardQuestion}
        affiliation={game?.cardAffiliation}
        rules={game?.cardRules}
        points={game ? pointsOf(game.ruleset) : undefined}
        offer={game?.offerFullGame ? <FullGameOffer /> : undefined}
        onHome={onHome}
        confirmHome={confirmHome}
      />
    </SharpTilesWanted>
  );
}

/** Keeps the keyboard on the page while the game starts (B21, #1041): the side picker's button is gone, and the first
 *  frame, which moves focus onto the first question, can take a second on a slow device. Not tabbable (-1). */
const NO_RING = { outline: "none" } as const;
const focusStarting = (main: HTMLElement | null): void => main?.focus();

/** What the screen is between the side pick and the first frame: empty, and holding the keyboard. */
export function StartingGame() {
  return <main aria-label="Starting the game" aria-busy="true" tabIndex={-1} ref={focusStarting} style={NO_RING} />;
}

function Playing({
  start,
  onNewGame,
  onHome,
  confirmHome,
  game,
}: Readonly<{
  start: () => VsAiSession;
  onNewGame: () => void;
  onHome?: (() => void) | undefined;
  confirmHome?: boolean | undefined;
  game?: VsAiGame | undefined;
}>) {
  const [session, setSession] = useState<VsAiSession | null>(null);
  useEffect(() => openSession(start, setSession), [start]);
  return session ? (
    <Game session={session} onNewGame={onNewGame} onHome={onHome} confirmHome={confirmHome} game={game} />
  ) : (
    <StartingGame />
  );
}

export type VsAiScreenProps = {
  clock: () => number;
  newSeed: () => string;
  newAiSeed: () => number;
  /** The AI opponent; the Web Worker one when left out. */
  makeAi?: MakeAi;
  /** The game to play; the developer fixture when left out. */
  game?: VsAiGame;
  /** The AI's difficulty a game starts with (#508), chosen on the home panel; Medium when left out. */
  tier?: AiTier;
  /** Shown on the side picker. */
  notice?: ReactNode;
  /** The side picker's Back button; left out, it has none. */
  onBack?: () => void;
  /** Home on the game over panel (#779); left out, the panel has no Home button. */
  onHome?: () => void;
  /** The menu's Home asks "Are you sure?" first: a game that is not kept, as Test mode's (#1186). */
  confirmHome?: boolean;
  /** Where an unfinished game is kept (Platform.storage) when the game has a `saveKey`; left out, nothing is kept. */
  store?: KeyValueStore;
  /** A saved game to open where it stands, in place of the side picker (Continue game). `game` must be its game. */
  resume?: SavedAiGame;
};

export { vsAiOptions } from "./sessionOptions.ts";

export function VsAiScreen(props: Readonly<VsAiScreenProps>) {
  const {
    clock,
    newSeed,
    newAiSeed,
    makeAi,
    game,
    tier = DEFAULT_TIER,
    notice,
    onBack,
    onHome,
    confirmHome,
    store,
  } = props;
  // The saved game opens first; New game afterwards goes to the side picker as ever.
  const [resume, setResume] = useState(props.resume);
  // The side, the game and the difficulty as they were when the side was picked: a running game is never swapped or
  // restarted when what the player owns changes (#686), or when the saved difficulty is read late (#508); the next
  // game is the new one.
  const [chosen, setChosen] = useState<{ side: Side; game: VsAiGame | undefined; tier: AiTier } | null>(
    resume ? { side: resume.human, game, tier: resume.tier } : null,
  );
  const side = chosen?.side ?? "lio";
  const played = chosen?.game;
  const level = chosen?.tier;
  const start = useCallback(
    () =>
      createVsAiSession(
        vsAiOptions(side, { clock, newSeed, newAiSeed, makeAi, game: played, tier: level, store }, resume),
      ),
    [side, newSeed, newAiSeed, clock, makeAi, played, level, store, resume],
  );
  if (!chosen) {
    const pickSide = (next: Side): void => setChosen({ side: next, game, tier });
    return <SidePicker onPick={pickSide} note={game?.note} notice={notice} onBack={onBack} />;
  }
  // The offer is for a free player's game, and goes as soon as the player is an owner.
  const shown = played && { ...played, offerFullGame: played.offerFullGame && game?.offerFullGame };
  const newGame = (): void => {
    setResume(undefined);
    setChosen(null);
  };
  return <Playing start={start} onNewGame={newGame} onHome={onHome} confirmHome={confirmHome} game={shown} />;
}
