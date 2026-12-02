// Shared helpers of the online game view tests (OnlineGameView.test.tsx and OnlineGameView.deadline.test.tsx).
import { isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";
import { renderToString } from "react-dom/server";
import type { Frame } from "@terminal-dusk/host";
import { GameScreen } from "../../game/GameScreen.tsx";
import type { GameScreenProps } from "../../game/GameScreen.tsx";
import { cardAffiliation, cardName, cardQuestion } from "../../testMode/fixture.ts";
import { settle } from "../../transport/test/remoteGame.ts";
import type { OnlineGameSnapshot } from "../onlineGame.ts";
import { OnlineGameView } from "../OnlineGameView.tsx";
import type { OnlineGameActions } from "../OnlineGameView.tsx";
import { clockWith, onlineRig } from "./onlineRig.ts";

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;

export type Calls = { closed: number; back: number };

export const view = (snapshot: OnlineGameSnapshot, game: OnlineGameActions | null, calls?: Calls) => (
  <OnlineGameView
    snapshot={snapshot}
    game={game}
    label={cardName}
    question={cardQuestion}
    affiliation={cardAffiliation}
    onBack={() => {
      if (calls) calls.back++;
    }}
  />
);
export const page = (snapshot: OnlineGameSnapshot, game: OnlineGameActions | null = null): string =>
  renderToString(view(snapshot, game));
/** The turn line: a role=status line while loading, and in a game the first line after Back in the menu (#770). */
export const turnLine = (out: string): string | undefined =>
  (/<p role="status">([^<]*)<\/p>/.exec(out) ?? />Back<\/button><p>([^<]*)<\/p>/.exec(out))?.[1];

/** The GameScreen element the view returns, found without calling any component, or null. */
export function gameScreenIn(node: ReactNode): ReactElement<GameScreenProps> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = gameScreenIn(child);
      if (found) return found;
    }
    return null;
  }
  if (!isValidElement(node)) return null;
  if (node.type === GameScreen) return node as ReactElement<GameScreenProps>;
  return gameScreenIn((node.props as { children?: ReactNode }).children);
}
export const shown = (snapshot: OnlineGameSnapshot, game: OnlineGameActions | null) =>
  gameScreenIn(
    OnlineGameView({
      snapshot,
      game,
      label: cardName,
      question: cardQuestion,
      affiliation: cardAffiliation,
      onBack: () => {},
    }),
  );

export const started = async (player = "alice", clock = clockWith({ lio: null, sae: null })) => {
  const r = onlineRig(player, { clock });
  await settle();
  return r;
};
export const withStatus = (s: OnlineGameSnapshot, status: unknown): OnlineGameSnapshot => {
  const frame = s.frame!;
  const pub = { ...frame.view.public, status, pending: [] };
  return { ...s, turn: "over", frame: { ...frame, decision: null, view: { ...frame.view, public: pub } } as Frame };
};
