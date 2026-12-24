// Test mode (docs/architecture.md, Decision 3): the Local transport with a switch to view the game as LIO,
// as SAE or as a spectator. A developer tool, not the game's UI: it offers every choice and shows the refusal.
import type { Viewer } from "@terminal-dusk/engine";
import { useState, useSyncExternalStore } from "react";
import { GamePage } from "../game/GamePage.tsx";
import { GameScreen } from "../game/GameScreen.tsx";
import { ReplayScreen } from "../replay/ReplayScreen.tsx";
import type { ReplayRecording } from "../replay/recording.ts";
import { pointsOf } from "../displayText.ts";
import { refusalLine } from "../refusalText.ts";
import { cardAffiliation, cardName, cardQuestion, fixtureRuleset } from "./fixture.ts";
import { createTestSession } from "./session.ts";
import type { Snapshot, TestSession } from "./session.ts";

/** Each fixture card's points, shown on its chip in the hand strip (L6, #486). */
const cardPoints = pointsOf(fixtureRuleset);

const VIEWERS: readonly { viewer: Viewer; text: string }[] = [
  { viewer: "lio", text: "LIO" },
  { viewer: "sae", text: "SAE" },
  { viewer: "spectator", text: "Spectator" },
];
import { themeOfPage } from "../game/themes/eraTheme.ts";

/** A refusal takes what is left of the controls' row and wraps inside it, so it never adds a row and costs the game
 *  its height. */
const REFUSAL_ROOM = { flex: "1 1 8em", minWidth: 0 } as const;
const TAP = { minHeight: 44, minWidth: 44 } as const;

/** The screen's two controls and the frame, drawn from a snapshot. */
export function TestModeView({
  snapshot,
  session,
  onPlayThreePlays,
  onPlayHandsOfSix,
}: Readonly<{
  snapshot: Snapshot;
  session: TestSession;
  onPlayThreePlays?: (() => void) | undefined;
  onPlayHandsOfSix?: (() => void) | undefined;
}>) {
  const [seedText, setSeedText] = useState(snapshot.seed);
  const [watching, setWatching] = useState<ReplayRecording | null>(null);
  const { frame, viewer } = snapshot;
  if (watching)
    return (
      <ReplayScreen
        recording={watching}
        label={cardName}
        question={cardQuestion}
        affiliation={cardAffiliation}
        onClose={() => setWatching(null)}
      />
    );
  const viewers = (
    <nav aria-label="Viewer">
      {VIEWERS.map(({ viewer: v, text }) => (
        <button key={v} type="button" style={TAP} aria-pressed={v === viewer} onClick={() => session.setViewer(v)}>
          {text}
        </button>
      ))}
    </nav>
  );
  return (
    <GamePage theme={themeOfPage(frame, snapshot.era)}>
      {/* One row of developer controls where the screen is wide enough, so the game keeps its height (L7, #487). In a
          game the viewer switcher waits in the status strip's menu (#770). */}
      <div className="test-mode-bar">
        <h1>Test mode</h1>
        {!frame && viewers}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            session.restart(seedText);
          }}
        >
          <label>
            Seed <input value={seedText} style={{ minHeight: 44 }} onChange={(e) => setSeedText(e.target.value)} />
          </label>
          <button type="submit" style={TAP}>
            Restart
          </button>
        </form>
        {onPlayThreePlays && (
          <button type="button" style={TAP} onClick={onPlayThreePlays}>
            Real game vs Medium AI, 3 plays
          </button>
        )}
        {onPlayHandsOfSix && (
          <button type="button" style={TAP} onClick={onPlayHandsOfSix}>
            Test: hands of 6, 3 plays
          </button>
        )}
        {snapshot.replayReady && (
          <button type="button" style={TAP} onClick={() => setWatching(session.replay())}>
            Watch replay
          </button>
        )}
        <p data-testid="refusal" role="status" style={REFUSAL_ROOM}>
          {snapshot.refusal ? refusalLine(snapshot.refusal) : "No refusal"}
        </p>
      </div>
      {frame && (
        <GameScreen
          frame={frame}
          recent={snapshot.recent}
          log={snapshot.log}
          era={snapshot.era}
          label={cardName}
          question={cardQuestion}
          affiliation={cardAffiliation}
          points={cardPoints}
          onAnswer={(value) => void session.answer(value)}
          everyChoice
          refusal={snapshot.refusal}
          menu={viewers}
          pageHasTitle
        />
      )}
    </GamePage>
  );
}

/**
 * Starts a local match on mount and shows it. `clock` comes from appRoot.tsx (hard rule 8). `onPlayThreePlays` opens the
 * owner's playtest of 3 plays a turn against the Medium AI (#940) and `onPlayHandsOfSix` the one with hands of 6 too
 * (#1106); left out, there is no such button.
 */
export function TestModeScreen({
  clock,
  onPlayThreePlays,
  onPlayHandsOfSix,
}: Readonly<{
  clock: () => number;
  onPlayThreePlays?: (() => void) | undefined;
  onPlayHandsOfSix?: (() => void) | undefined;
}>) {
  const [session] = useState(() => createTestSession(clock));
  const snapshot = useSyncExternalStore(session.subscribe, session.getSnapshot, session.getSnapshot);
  return (
    <TestModeView
      snapshot={snapshot}
      session={session}
      onPlayThreePlays={onPlayThreePlays}
      onPlayHandsOfSix={onPlayHandsOfSix}
    />
  );
}
