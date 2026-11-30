// Playing against the AI: a difficulty and a side picker, then the game screen for the human's side. The AI runs in a
// Web Worker (createWorkerAi) unless a test passes another opponent. Seeds and the clock come from appRoot.tsx.
import { SIDES } from "@terminal-dusk/engine";
import type { AnswerValue, CardId, Ruleset, Side } from "@terminal-dusk/engine";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { FocusingGameScreen } from "../game/decisionFocus.tsx";
import { ReplayScreen } from "../replay/ReplayScreen.tsx";
import type { ReplayRecording } from "../replay/recording.ts";
import type { CardAffiliation, CardQuestion } from "../decisionPrompts.tsx";
import { SIDE_NAME, SIDE_WHO, pointsOf, sideFullName } from "../displayText.ts";
import type { CardPoints, CardRules } from "../displayText.ts";
import { cardAffiliation as fixtureAffiliation, cardName, cardQuestion, fixtureRuleset } from "../testMode/fixture.ts";
import { FullGameOffer } from "../tutorial/FullGameOffer.tsx";
import type { AiTier, MakeAi } from "./aiOpponent.ts";
import type { KeyValueStore } from "../platform/storage.ts";
import { DEFAULT_TIER, DifficultyPicker, difficultyText, loadTier, saveTier } from "./difficulty.tsx";
import { createVsAiSession } from "./session.ts";
import type { VsAiOptions } from "./session.ts";
import type { VsAiSession, VsAiSnapshot } from "./session.ts";
import { createWorkerAi } from "./workerAi.ts";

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
};

export function SidePicker({
  onPick,
  note = PRACTICE_NOTE,
  tier = DEFAULT_TIER,
  onTier = () => {},
  notice,
}: Readonly<{
  onPick: (side: Side) => void;
  note?: string | undefined;
  /** The AI's difficulty the next game starts with (#508). */
  tier?: AiTier | undefined;
  onTier?: ((tier: AiTier) => void) | undefined;
  /** Anything the app has to say before a game starts (#686). */
  notice?: ReactNode;
}>) {
  return (
    <main>
      <h1>Play against the AI</h1>
      <p>{note}</p>
      {notice}
      <DifficultyPicker tier={tier} onTier={onTier} />
      {SIDES.map((side) => (
        <div key={side}>
          <button type="button" style={TAP} onClick={() => onPick(side)}>
            {`Play as ${SIDE_NAME[side]}`}
          </button>
          <p>{`${sideFullName(side)}: ${SIDE_WHO[side]}`}</p>
        </div>
      ))}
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
  allows,
  coach,
  ending,
}: Readonly<{
  snapshot: VsAiSnapshot;
  session: VsAiSession;
  onNewGame: () => void;
  note?: string | undefined;
  label?: ((id: CardId) => string) | undefined;
  question?: CardQuestion | undefined;
  affiliation?: CardAffiliation | undefined;
  /** A card's rules text for the hand; left out, as for the developer fixture, the hand shows names only. */
  rules?: CardRules | undefined;
  /** A card's points for its chip in the hand strip; the developer fixture's when left out. */
  points?: CardPoints | undefined;
  /** The answers the tutorial's coach allows (#641); left out, every choice can be tapped. */
  allows?: ((value: AnswerValue) => boolean) | undefined;
  /** The tutorial's coaching, drawn over the game (#642); left out in every other game. */
  coach?: ReactNode;
  /** Drawn under the game once it is over: a free game's Full Game offer (#647, #668). */
  ending?: ReactNode;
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
  const aiRefused = snapshot.aiRefusal ? <p role="alert">{`AI refused: ${snapshot.aiRefusal}`}</p> : null;
  const over = frame?.view.public.status.kind === "over";
  // Watch replay once the game can be watched, and New game once it is over or when it never started.
  const actions = (
    <>
      {snapshot.replayReady && (
        <button type="button" style={TAP} onClick={() => setWatching(session.replay())}>
          Watch replay
        </button>
      )}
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
    <main className="game-page">
      {frame ? (
        <FocusingGameScreen
          frame={frame}
          log={snapshot.log}
          era={snapshot.era}
          label={label}
          question={question}
          affiliation={affiliation}
          rules={rules}
          points={points}
          onAnswer={(value) => void session.answer(value)}
          allows={allows}
          refusal={snapshot.refusal}
          menu={
            <>
              <p>{note}</p>
              {actions}
            </>
          }
          alert={aiRefused}
          detailsNote={difficultyText(snapshot.tier)}
        />
      ) : (
        <>
          <p>{note}</p>
          {aiRefused}
          <p role="alert">{`Could not start the game: ${snapshot.refusal ?? "unknown"}`}</p>
          {actions}
        </>
      )}
      {frame && coach}
      {over && ending}
    </main>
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

/** The running session's game view, drawn with the chosen game's names, note and ending. */
export function Game({
  session,
  onNewGame,
  game,
}: Readonly<{ session: VsAiSession; onNewGame: () => void; game?: VsAiGame | undefined }>) {
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  return (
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
      ending={game?.offerFullGame ? <FullGameOffer /> : undefined}
    />
  );
}

function Playing({
  start,
  onNewGame,
  game,
}: Readonly<{ start: () => VsAiSession; onNewGame: () => void; game?: VsAiGame | undefined }>) {
  const [session, setSession] = useState<VsAiSession | null>(null);
  useEffect(() => openSession(start, setSession), [start]);
  return session ? <Game session={session} onNewGame={onNewGame} game={game} /> : null;
}

export type VsAiScreenProps = {
  clock: () => number;
  newSeed: () => string;
  newAiSeed: () => number;
  /** The AI opponent; the Web Worker one when left out. */
  makeAi?: MakeAi;
  /** The game to play; the developer fixture when left out. */
  game?: VsAiGame;
  /** Where the chosen difficulty is kept between visits (Platform.storage); left out, it is not kept. */
  store?: KeyValueStore;
  /** Shown on the side picker. */
  notice?: ReactNode;
};

type SessionInputs = Readonly<
  Omit<VsAiScreenProps, "makeAi" | "game" | "notice"> & {
    makeAi?: MakeAi | undefined;
    game?: VsAiGame | undefined;
    tier?: AiTier | undefined;
  }
>;

/** The session for one game on this screen: the chosen game's rules, match and card names, or the fixture's. */
export function vsAiOptions(
  side: Side,
  { clock, newSeed, newAiSeed, makeAi = createWorkerAi, game, tier = DEFAULT_TIER }: SessionInputs,
): VsAiOptions {
  return {
    human: side,
    gameSeed: newSeed(),
    aiSeed: newAiSeed(),
    clock,
    makeAi,
    tier,
    ...(game ? { ruleset: game.ruleset, makeMatch: game.makeMatch, label: game.cardName } : {}),
  };
}

export function VsAiScreen(props: Readonly<VsAiScreenProps>) {
  const { clock, newSeed, newAiSeed, makeAi, game, store, notice } = props;
  // The side and the game as they were when the side was picked: a running game is never swapped for another when
  // what the player owns changes (#686); the next game is the new one.
  const [chosen, setChosen] = useState<{ side: Side; game: VsAiGame | undefined } | null>(null);
  // Kept here, above the game, so New game offers the difficulty last chosen (#508).
  const [tier, setTier] = useState<AiTier>(DEFAULT_TIER);
  // The saved difficulty replaces Medium once it is read, unless the player has already picked one by then.
  const picked = useRef(false);
  useEffect(() => {
    if (!store) return;
    let live = true;
    void loadTier(store).then((saved) => {
      if (live && !picked.current) setTier(saved);
    });
    return () => {
      live = false;
    };
  }, [store]);
  // Starting a game also settles the difficulty, so a late read of the saved one never restarts it.
  const pickSide = (next: Side) => {
    picked.current = true;
    setChosen({ side: next, game });
  };
  const chooseTier = (next: AiTier) => {
    picked.current = true;
    setTier(next);
    if (store) void saveTier(store, next);
  };
  const side = chosen?.side ?? "lio";
  const played = chosen?.game;
  const start = useCallback(
    () => createVsAiSession(vsAiOptions(side, { clock, newSeed, newAiSeed, makeAi, game: played, tier })),
    [side, newSeed, newAiSeed, clock, makeAi, played, tier],
  );
  if (!chosen) {
    return <SidePicker onPick={pickSide} note={game?.note} tier={tier} onTier={chooseTier} notice={notice} />;
  }
  // The offer is for a free player's game, and goes as soon as the player is an owner.
  const shown = played && { ...played, offerFullGame: played.offerFullGame && game?.offerFullGame };
  return <Playing start={start} onNewGame={() => setChosen(null)} game={shown} />;
}
