// A watched game drawn from an online game snapshot: a "Watching" line, who is being waited for or how the
// game ended, Back, and the board through the same GameScreen with no way to answer. A finished game shows its
// replay when there is one. Its live board is LiveWatch, which steps through the moves seen (#780).
import type { CardId } from "@terminal-dusk/engine";
import type { CardAffiliation, CardQuestion } from "../../decisionPrompts.tsx";
import type { CardPoints, CardRules } from "../../displayText.ts";
import { ReplayScreen } from "../../replay/ReplayScreen.tsx";
import type { ReplayRecording } from "../../replay/recording.ts";
import { CONNECTION_LOST } from "../gameText.ts";
import { HeldWatchLine } from "../heldLines.tsx";
import { LiveWatch } from "./LiveWatch.tsx";
import type { OnlineGameSnapshot } from "../onlineGame.ts";

import { GamePage } from "../../game/GamePage.tsx";
import { themeOfPage } from "../../game/themes/eraTheme.ts";

const TAP = { minHeight: 44, minWidth: 44 } as const;
const BAR = { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 12 } as const;

/** The replay state of a finished game: not asked for yet, the recording, "expired" (5 days passed) or "none". */
export type WatchReplay = ReplayRecording | "expired" | "none" | null;

/** What a finished game's watch link says when it has no replay to open. */
export const REPLAY_WORDS = {
  none: "The replay is not available yet.",
  expired: "Replays are kept for 5 days after the game ends. This one has expired.",
} as const;

export type WatchViewProps = {
  snapshot: OnlineGameSnapshot;
  replay: WatchReplay;
  label: (id: CardId) => string;
  question: CardQuestion;
  rules?: CardRules | undefined;
  /** A card's points, as the online screen passes the game screen; a watcher holds no hand, so none show today. */
  points?: CardPoints | undefined;
  affiliation: CardAffiliation;
  /** Leaves the watch screen, after the session is closed. */
  onBack: () => void;
};

import { watchText } from "./watchText.ts";

export function WatchView({
  snapshot,
  replay,
  label,
  question,
  rules,
  points,
  affiliation,
  onBack,
}: Readonly<WatchViewProps>) {
  const { frame, turn } = snapshot;
  if (turn === "over" && replay !== null && replay !== "none" && replay !== "expired") {
    return (
      <ReplayScreen
        recording={replay}
        label={label}
        question={question}
        rules={rules}
        affiliation={affiliation}
        onClose={onBack}
      />
    );
  }
  // Decision (architect, #822): a watcher's game over panel offers Home only, going where Back goes; no New game
  // (they did not play) and no replay button (the replay screen takes over when there is a recording, #811).
  const endPanels = { onHome: onBack };
  const showing = frame !== null && turn !== "loading";
  const backButton = (
    <button type="button" style={TAP} onClick={onBack}>
      Back
    </button>
  );
  // The same calm status the player's screen shows (#1167): a frozen board is otherwise taken for a finished game.
  const lost = snapshot.connectionLost ? <output>{CONNECTION_LOST}</output> : null;
  const missing = turn === "over" && (replay === "none" || replay === "expired") && <p>{REPLAY_WORDS[replay]}</p>;
  // In a game, Back and the lines wait in the status strip's menu, so the map gets the whole screen (L5, #485; #770).
  // The strip's own status announces the changes.
  return (
    <GamePage theme={themeOfPage(frame, snapshot.era)}>
      {showing ? (
        <LiveWatch
          snapshot={{ ...snapshot, frame }}
          deadlines={turn === "over" ? undefined : snapshot.rings}
          label={label}
          question={question}
          rules={rules}
          points={points}
          affiliation={affiliation}
          onAnswer={undefined}
          refusal={null}
          alert={lost}
          endPanels={endPanels}
          menu={
            <>
              {backButton}
              <p>Watching</p>
              {/* While a move plays or an era's scoring walks, the line keeps the step the screen shows. */}
              <HeldWatchLine turn={turn} frame={frame} />
              {missing}
            </>
          }
        />
      ) : (
        <div style={BAR}>
          {backButton}
          <p>Watching</p>
          <output>{watchText(snapshot)}</output>
          {lost}
          {missing}
        </div>
      )}
    </GamePage>
  );
}
