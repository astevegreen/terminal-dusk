// The replay viewer: steps through a finished game's recorded frames, both hands showing. It shows what the
// recording holds and never runs the rules. Since #493 it is the game screen itself (GameScreen), as a spectator
// sees it: the drawn map fills the screen with each step's influence and lights the countries that step touched, the
// thin banner says what the step did (its newest move, and the result on the last step), and since #780 the step
// controls sit at the hand strip's left end, where the hand would be, with a Hands button that opens both hands
// (ReplayControls). Close is in the menu, with an owner's Save replay (saveReplay.tsx), and the seed check in the Details panel's This game section.
import type { CardId, EraId } from "@terminal-dusk/engine";
import type { Frame, ReplayFrame } from "@terminal-dusk/host";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { eraText, mapNames } from "../displayText.ts";
import { logEntry } from "../eventPresentation.ts";
import type { CardAffiliation, CardQuestion } from "../decisionPrompts.tsx";
import type { CardRules } from "../displayText.ts";
import { ReplayEraEvent } from "../game/eraEventPanel.tsx";
import { GameScreen } from "../game/GameScreen.tsx";
import { logLines } from "../online/gameText.ts";
import type { ReplayRecording } from "./recording.ts";
import { ReplayControls } from "./ReplayControls.tsx";
import { ReplayGuard } from "./ReplayGuard.tsx";
import { SaveReplay } from "./saveReplay.tsx";
import { difficultyText } from "../vsAi/difficulty.tsx";
import "./replayScreen.css";

export type ReplayScreenProps = {
  recording: ReplayRecording;
  label: (card: CardId) => string;
  /** A card's yes/no question, for the read-only prompts. Display data only. */
  question: CardQuestion;
  affiliation: CardAffiliation;
  /** A card's rules text, shown on a card when it opens; left out, cards show names only. */
  rules?: CardRules | undefined;
  onClose: () => void;
  /** Set for a replay opened from a file: it is saved already, so there is no Save replay. */
  fromFile?: boolean;
  /** How long Play waits between steps, in milliseconds; 1500 when left out. */
  stepMs?: number;
};

import { SCREEN_THEME, themeOfPage } from "../game/themes/eraTheme.ts";

const TAP = { minHeight: 44, minWidth: 44 } as const;

/** The era of the latest eraStarted event in the frames up to and including `index`, or null. */
function eraAt(frames: readonly ReplayFrame[], index: number): EraId | null {
  for (let i = index; i >= 0; i--) {
    for (const event of frames[i]!.events.toReversed()) if (event.kind === "eraStarted") return event.era;
  }
  return null;
}

/**
 * One recorded step as a spectator's frame, so the game screen draws it: the public state, the counts and that
 * step's events (which light the countries it touched). No hand of its own and no decision to answer; both hands
 * are shown apart, from the Hands button, exactly as the recording holds them.
 */
export function spectatorFrame(recording: ReplayRecording, frame: ReplayFrame): Frame {
  const { public: pub, counts, meta } = frame.view;
  return {
    matchId: recording.matchId,
    seq: frame.seq,
    viewer: "spectator",
    ruleset: meta.ruleset,
    view: { public: pub, mine: null, counts, meta },
    events: frame.events,
    decision: null,
  };
}

/** The viewer at step `index` (counting from 0). It uses no state of its own, so a test can drive it. */
export function ReplayView({
  recording,
  label,
  question,
  affiliation,
  rules,
  onClose,
  save,
  index,
  onGo,
  playing = false,
  onPlay = () => {},
}: Readonly<
  Omit<ReplayScreenProps, "stepMs" | "fromFile"> & {
    /** Save replay, under Close in the menu; left out, the replay can't be saved. */
    save?: ReactNode;
    index: number;
    onGo: (index: number) => void;
    playing?: boolean;
    onPlay?: (playing: boolean) => void;
  }
>) {
  const { frames } = recording;
  const frame = frames[index];
  if (!frame)
    return (
      <main className="screen" data-theme={SCREEN_THEME}>
        <p role="alert">This replay has no frames.</p>
      </main>
    );
  const atLast = index === frames.length - 1;
  // A step the host played for a late side reads as the live online log does: one stand-in run over its events.
  const log = frames
    .slice(0, index + 1)
    .flatMap((f) =>
      logLines(f.events, f.standIn ? [{ side: f.standIn, start: 0, count: f.events.length }] : undefined, (event) =>
        logEntry(event, { card: label, era: eraText, ...mapNames(f.view.public) }),
      ),
    );
  const { lio, sae } = frame.view.sides;
  return (
    <main className="game-page replay" data-theme={themeOfPage(spectatorFrame(recording, frame), eraAt(frames, index))}>
      <GameScreen
        frame={spectatorFrame(recording, frame)}
        log={log}
        era={eraAt(frames, index)}
        label={label}
        question={question}
        affiliation={affiliation}
        rules={rules}
        onAnswer={undefined}
        refusal={null}
        menu={
          <>
            <button type="button" style={TAP} onClick={onClose}>
              Close
            </button>
            {save}
          </>
        }
        foot={<ReplayControls index={index} count={frames.length} playing={playing} onGo={onGo} onPlay={onPlay} />}
        hands={{ lio: lio.hand, sae: sae.hand }}
        // Only a single step forward sounds: First, Last and Back are silent.
        soundPace="step"
        // The step's move goes in the banner (#780), and no home box pulses on a recorded step (#771).
        turnCues={false}
        {...(recording.aiTier === undefined ? {} : { detailsNote: difficultyText(recording.aiTier) })}
        extraDetails={atLast ? <p>{`Seed checked: ${recording.seedHash}`}</p> : undefined}
      />
    </main>
  );
}

/** The viewer, or a line saying so when the recording can't be drawn. */
export function ReplayScreen(props: Readonly<ReplayScreenProps>) {
  return (
    <ReplayGuard onClose={props.onClose}>
      <ReplaySteps {...props} />
    </ReplayGuard>
  );
}

function ReplaySteps({ stepMs = 1500, fromFile = false, ...props }: Readonly<ReplayScreenProps>) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = props.recording.frames.length - 1;
  // Play steps on every `stepMs` and stops at the last step.
  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => {
      setIndex((at) => Math.min(at + 1, last));
    }, stepMs);
    return () => clearInterval(timer);
  }, [playing, stepMs, last]);
  if (playing && index >= last) setPlaying(false);
  const step = props.recording.frames[index];
  const view = (
    <ReplayView
      {...props}
      save={fromFile ? undefined : <SaveReplay recording={props.recording} />}
      index={index}
      onGo={(to) => {
        setPlaying(false);
        setIndex(to);
      }}
      playing={playing}
      onPlay={setPlaying}
    />
  );
  // The step that starts an era's event shows it large, and Play stops there (#1106).
  return step === undefined ? (
    view
  ) : (
    <ReplayEraEvent frame={spectatorFrame(props.recording, step)} onShown={() => setPlaying(false)}>
      {view}
    </ReplayEraEvent>
  );
}
