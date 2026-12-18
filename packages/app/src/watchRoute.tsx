// A watched game as the app opens it: the screen with the game's card names and the app's timers (#1031: fetched only
// when a watch link or the Replays list opens one). Without a game of its own it uses the developer fixture's names.
import { pointsOf } from "./pointsOf.ts";
import type { Connection } from "./platform/connection.ts";
import type { AuthEndpoint } from "./transport/emailAuth.ts";
import type { LoadReplay } from "./online/replayHttp.ts";
import type { Timers } from "./online/timers.ts";
import { WatchScreen } from "./online/watch/WatchScreen.tsx";
import { cardAffiliation as fixtureAffiliation, cardName, cardQuestion } from "./testMode/fixture.ts";
import type { VsAiGame } from "./vsAi/VsAiScreen.tsx";

export type WatchRouteProps = Readonly<{
  game: VsAiGame | undefined;
  clock: () => number;
  timers: Timers;
  auth: AuthEndpoint;
  matchId: string;
  loadReplay: LoadReplay | undefined;
  connection?: Connection | undefined;
  onBack: () => void;
}>;

/** How a watched game's cards are named and asked about: the app's game's, or the developer fixture's. */
export function watchPlay(game: VsAiGame | undefined, clock: () => number, timers: Timers) {
  return {
    clock,
    timers,
    label: game?.cardName ?? cardName,
    question: game?.cardQuestion ?? cardQuestion,
    rules: game?.cardRules,
    points: game ? pointsOf(game.ruleset) : undefined,
    affiliation: game?.cardAffiliation ?? fixtureAffiliation,
  };
}

export function WatchRoute({ game, clock, timers, auth, matchId, loadReplay, connection, onBack }: WatchRouteProps) {
  return (
    <WatchScreen
      auth={auth}
      matchId={matchId}
      play={watchPlay(game, clock, timers)}
      loadReplay={loadReplay}
      connection={connection}
      onBack={onBack}
    />
  );
}
