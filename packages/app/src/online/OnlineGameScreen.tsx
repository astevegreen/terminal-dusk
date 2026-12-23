// The online game screen's wiring: makes A9a's online game session for one match id with the setup's Supabase
// project, the sign-in's token, the clock and the timers, draws OnlineGameView from its snapshots, and closes
// the session when the screen goes. Drawing and pressing are tested on OnlineGameView; this only connects them.
import { useEffect, useState, useSyncExternalStore } from "react";
import type { CardId } from "@terminal-dusk/engine";
import { isVoided } from "@terminal-dusk/host";
import type { CardAffiliation, CardQuestion } from "../decisionPrompts.tsx";
import type { CardPoints, CardRules } from "../displayText.ts";
import { createOnlineGame } from "./onlineGame.ts";
import type { OnlineGame, OnlineGameOptions, OnlineGameSnapshot } from "./onlineGame.ts";
import { OnlineGameView } from "./OnlineGameView.tsx";
import { ReplayScreen } from "../replay/ReplayScreen.tsx";
import type { LoadReplay } from "./replayHttp.ts";
import { useReplay } from "./useReplay.ts";
import { exposeForPlaytest } from "../vsAi/playtestProbe.ts";
import { useRatingChange } from "./useRatingChange.ts";
import type { RatingSource } from "./useRatingChange.ts";
import type { SignIn } from "./signIn.ts";
import type { Timers } from "./timers.ts";
import type { Connection } from "../platform/connection.ts";
import type { AuthEndpoint } from "../transport/emailAuth.ts";

/** What every online game is played with: the clock, the timers, and how cards are named and asked about. */
export type PlaySetup = {
  clock: () => number;
  timers: Timers;
  label: (id: CardId) => string;
  question: CardQuestion;
  rules?: CardRules | undefined;
  /** A card's points for its chip in the hand strip; left out, the chips show names only. */
  points?: CardPoints | undefined;
  affiliation: CardAffiliation;
  /** Home on the game over panel (#779): the home screen; left out, the panel has no Home button. */
  onHome?: (() => void) | undefined;
};

/** The snapshot shown before the session is made: loading, with nothing else. */
export const LOADING_SNAPSHOT: OnlineGameSnapshot = {
  frame: null,
  log: [],
  era: null,
  turn: "loading",
  deadline: null,
  refusal: null,
  signedOut: false,
};

/** What the session for `matchId` is built from: the setup's project, the sign-in's token, the clock and timers. */
export function onlineGameOptions(
  auth: AuthEndpoint,
  signIn: Pick<SignIn, "accessToken">,
  playerId: string,
  matchId: string,
  play: PlaySetup,
  connection?: Connection,
): OnlineGameOptions {
  return {
    url: auth.url,
    anonKey: auth.anonKey,
    matchId,
    playerId,
    accessToken: () => signIn.accessToken(),
    fetch: auth.fetch,
    now: play.clock,
    label: play.label,
    timers: play.timers,
    ...(connection ? { connection } : {}),
  };
}

/**
 * Starts a session, shows it, and returns the clean-up that closes it when the screen goes. It runs as an
 * effect, so React's development double start makes and closes a spare session, nothing worse.
 */
export function openGame(start: () => OnlineGame, show: (game: OnlineGame) => void): () => void {
  const game = start();
  show(game);
  return () => game.close();
}

type ShownProps = { play: PlaySetup; onBack: () => void };

export function Shown({
  game,
  play,
  onBack,
  ratings = null,
  matchId = "",
  loadReplay,
}: Readonly<
  ShownProps & {
    game: OnlineGame;
    ratings?: RatingSource | null;
    matchId?: string;
    loadReplay?: LoadReplay | undefined;
  }
>) {
  const snapshot = useSyncExternalStore(game.subscribe, game.getSnapshot, game.getSnapshot);
  // Only a build for the AI playtest harness reads the game this way (playtestProbe.ts); any other build adds nothing.
  useEffect(() => exposeForPlaytest(game.getSnapshot, true), [game]);
  const over = snapshot.turn === "over";
  // A game voided by account deletion rates nobody (the owner's decision, 9 Dec 2026), so there is no change to wait for.
  const voided = snapshot.frame !== null && isVoided(snapshot.frame.view.public.status);
  const ratingChange = useRatingChange(voided ? null : ratings, over);
  // Asked once, when the game is over (#811); only a recording gives See the replay (none and expired give nothing).
  const found = useReplay(over, matchId, loadReplay);
  const recording = found === null || found === "none" || found === "expired" ? null : found;
  const [watching, setWatching] = useState(false);
  if (watching && recording !== null) {
    return (
      <ReplayScreen
        recording={recording}
        label={play.label}
        question={play.question}
        rules={play.rules}
        affiliation={play.affiliation}
        onClose={() => setWatching(false)}
      />
    );
  }
  return (
    <OnlineGameView
      onReplay={recording === null ? undefined : () => setWatching(true)}
      snapshot={snapshot}
      game={game}
      label={play.label}
      question={play.question}
      rules={play.rules}
      points={play.points}
      affiliation={play.affiliation}
      ratingChange={ratingChange}
      onBack={onBack}
      onHome={play.onHome}
    />
  );
}

export type OnlineGameFlowProps = ShownProps & {
  auth: AuthEndpoint;
  signIn: SignIn;
  playerId: string;
  matchId: string;
  /** Loads the finished game's recording for See the replay (#811); left out, the panel has no such button. */
  loadReplay?: LoadReplay | undefined;
  /** The Platform's connection (#1167), for the lost connection notice; left out, only failing polls show it. */
  connection?: Connection | undefined;
};

export function OnlineGameFlow({
  auth,
  signIn,
  playerId,
  matchId,
  play,
  onBack,
  loadReplay,
  connection,
}: Readonly<OnlineGameFlowProps>) {
  // Made once per screen; the screen is keyed by the match id, so another game gets a fresh one.
  const [start] = useState(
    () => () => createOnlineGame(onlineGameOptions(auth, signIn, playerId, matchId, play, connection)),
  );
  const [game, setGame] = useState<OnlineGame | null>(null);
  // One source per screen, so the rating reads run once, not on every draw.
  const [ratings] = useState<RatingSource>(() => ({
    endpoint: auth,
    token: () => signIn.accessToken(),
    playerId,
    matchId,
  }));
  useEffect(() => openGame(start, setGame), [start]);
  if (game === null)
    return (
      <OnlineGameView
        snapshot={LOADING_SNAPSHOT}
        game={null}
        label={play.label}
        question={play.question}
        rules={play.rules}
        points={play.points}
        affiliation={play.affiliation}
        onBack={onBack}
      />
    );
  return <Shown game={game} play={play} onBack={onBack} ratings={ratings} matchId={matchId} loadReplay={loadReplay} />;
}
