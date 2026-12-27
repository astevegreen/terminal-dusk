// Playing against the AI: a side picker, then the game screen for the human's side, at the difficulty chosen on the
// home panel (#769). The AI runs in a Web Worker (createWorkerAi) unless a test passes another opponent. Seeds and
// the clock come from appRoot.tsx.
import type { Side } from "@terminal-dusk/engine";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { pointsOf } from "../displayText.ts";
import { FullGameOffer } from "../tutorial/FullGameOffer.tsx";
import type { AiTier, MakeAi } from "./aiOpponent.ts";
import { DEFAULT_TIER } from "./difficulty.tsx";
import type { KeyValueStore } from "../platform/storage.ts";
import type { SavedAiGame } from "./savedGame.ts";
import { vsAiOptions } from "./sessionOptions.ts";
import { exposeForPlaytest } from "./playtestProbe.ts";
import { createVsAiSession } from "./session.ts";
import type { VsAiSession } from "./session.ts";
import { SharpTilesWanted } from "../game/map/SharpTiles.tsx";
import { StartingGame } from "./startingGame.tsx";
import { SidePage } from "./sidePage.tsx";
import type { Continuing } from "./sidePage.tsx";
import { VsAiView } from "./VsAiView.tsx";
import type { VsAiGame } from "./VsAiView.tsx";

export { PRACTICE_NOTE, SidePicker } from "./sidePicker.tsx";
export { REPLAY_NOT_KEPT, VsAiView } from "./VsAiView.tsx";
export type { VsAiGame } from "./VsAiView.tsx";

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
  // Only a build for the AI playtest harness reads the game this way (playtestProbe.ts); any other build adds nothing.
  useEffect(() => (session ? exposeForPlaytest(session.getSnapshot) : undefined), [session]);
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
  /** Opens the device's saved game from the side picker, for the games this player is given (Continue game). */
  continuing?: Continuing;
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
    continuing,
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
    return (
      <SidePage
        onPick={pickSide}
        note={game?.note}
        notice={notice}
        onBack={onBack}
        store={game?.saveKey ? store : undefined}
        rules={game?.ruleset.id}
        continuing={continuing}
      />
    );
  }
  // The offer is for a free player's game, and goes as soon as the player is an owner.
  const shown = played && { ...played, offerFullGame: played.offerFullGame && game?.offerFullGame };
  const newGame = (): void => {
    setResume(undefined);
    setChosen(null);
  };
  return <Playing start={start} onNewGame={newGame} onHome={onHome} confirmHome={confirmHome} game={shown} />;
}
