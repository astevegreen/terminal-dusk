// The watch screen's wiring: a watch session for one match id (always a spectator, no sign-in needed), drawn by
// WatchView, closed when the screen goes. When the game is over it asks for the replay once, if the build has a
// way to load one. Drawing is tested on WatchView; this only connects.
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Connection } from "../../platform/connection.ts";
import type { AuthEndpoint } from "../../transport/emailAuth.ts";
import { LOADING_SNAPSHOT, openGame } from "../OnlineGameScreen.tsx";
import type { PlaySetup } from "../OnlineGameScreen.tsx";
import type { LoadReplay } from "../replayHttp.ts";
import { useReplay } from "../useReplay.ts";
import { createWatchGame } from "./watchGame.ts";
import { WatchView } from "./WatchView.tsx";
import type { OnlineGame } from "../onlineGame.ts";

export type WatchScreenProps = {
  auth: AuthEndpoint;
  matchId: string;
  play: PlaySetup;
  /** Loads a finished game's replay; null when there is none, "expired" after 5 days. Left out: no replay. */
  loadReplay?: LoadReplay | undefined;
  /** The Platform's connection, for the lost connection notice; left out, only failing polls show it. */
  connection?: Connection | undefined;
  onBack: () => void;
};

// Moved to useReplay.ts (it would otherwise be imported back from here); re-exported for existing importers.
export { replayFor, useReplay } from "../useReplay.ts";

function Shown({
  game,
  play,
  matchId,
  loadReplay,
  onBack,
}: Readonly<Omit<WatchScreenProps, "auth"> & { game: OnlineGame }>) {
  const snapshot = useSyncExternalStore(game.subscribe, game.getSnapshot, game.getSnapshot);
  const replay = useReplay(snapshot.turn === "over", matchId, loadReplay);
  return (
    <WatchView
      snapshot={snapshot}
      replay={replay}
      label={play.label}
      question={play.question}
      rules={play.rules}
      points={play.points}
      affiliation={play.affiliation}
      onBack={() => {
        game.close();
        onBack();
      }}
    />
  );
}

export function WatchScreen({ auth, matchId, play, loadReplay, connection, onBack }: Readonly<WatchScreenProps>) {
  const [start] = useState(
    () => () =>
      createWatchGame({
        url: auth.url,
        anonKey: auth.anonKey,
        matchId,
        fetch: auth.fetch,
        now: play.clock,
        label: play.label,
        timers: play.timers,
        ...(connection ? { connection } : {}),
      }),
  );
  const [game, setGame] = useState<OnlineGame | null>(null);
  useEffect(() => openGame(start, setGame), [start]);
  if (game === null) {
    return (
      <WatchView
        snapshot={LOADING_SNAPSHOT}
        replay={null}
        label={play.label}
        question={play.question}
        rules={play.rules}
        points={play.points}
        affiliation={play.affiliation}
        onBack={onBack}
      />
    );
  }
  return <Shown game={game} play={play} matchId={matchId} loadReplay={loadReplay} onBack={onBack} />;
}
