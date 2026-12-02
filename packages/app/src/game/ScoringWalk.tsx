// The walk through an era's scoring (#777; docs/design/screen-layout.md). ScoringHold wraps the whole game screen: when
// a new frame brings `regionScored` events it keeps that frame on screen while the scoring card shows each region in
// the events' order (the map zooms to it: ScoringFocus), then the total panel shows the era. Next region, Skip to the
// end and Continue (Escape skips, then closes) move on. A newer frame (an AI move, an online update) does not cut the
// walk short: the screen shows it, and can answer its decision, once the walk ends or is skipped; a second scoring
// waits its turn. The first frame a screen sees, and a frame already seen, never walk. Both are wrapped in `memo`, like
// GamePanels: the test walkers that call function components step over their hooks and walk on into `children`.
import type { EraId } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import type { LogLine } from "../eventPresentation.ts";
import { cloneElement, createContext, memo, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactElement, RefObject } from "react";
import { applyDecisionFocus } from "./decisionFocusRule.ts";
import { ScoringCard, ScoringTotal } from "./scoringCard.tsx";
import { ScoringFocus } from "./scoringFocus.ts";
import { scoringBatch } from "./scoringWalk.ts";
import type { ScoringEntry } from "./scoringWalk.ts";

type Heard = { matchId: string; seq: number; era: string | undefined; frame: Frame };

type Walk = {
  entry: ScoringEntry | undefined;
  at: number;
  next: () => void;
  skip: () => void;
  done: () => void;
  button: RefObject<HTMLButtonElement | null>;
};

const WalkContext = createContext<Walk | null>(null);

/** The props the held game screen is drawn with: the frame being walked, and no answers while it is out of date. */
type Held = { frame: Frame; log: readonly LogLine[]; era: EraId | null; onAnswer?: undefined; endPanels?: undefined };

type HoldProps = { frame: Frame; log: readonly LogLine[]; era: EraId | null; children: ReactElement<Partial<Held>> };

function ScoringHoldInner({ frame, log, era, children }: Readonly<HoldProps>) {
  const [queue, setQueue] = useState<readonly ScoringEntry[]>([]);
  const [at, setAt] = useState(0);
  const [heard, setHeard] = useState<Heard | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  // A new frame's scoring is taken while this render draws, not in an effect after it: React then draws again before
  // anything reaches the screen, so the scoring frame's own state (the next era, a game over panel) is never shown.
  if (heard?.frame !== frame) {
    setHeard({ matchId: frame.matchId, seq: frame.seq, era: frame.view.public.era, frame });
    const newer = heard !== null && heard.matchId === frame.matchId && frame.seq > heard.seq;
    const batch = newer ? scoringBatch(frame.events) : null;
    if (newer && batch !== null) {
      // The engine has moved on to the next era when the frame is sent, so the era that scored is the one before.
      const pub = { ...frame.view.public, ...(heard.era === undefined ? {} : { era: heard.era }) };
      // A second pass over the same render (Strict Mode) must not queue the frame twice.
      setQueue((q) => (q.some((e) => e.frame === frame) ? q : [...q, { batch, pub, frame, log, era }]));
    }
  }
  const entry = queue[0];
  const count = entry?.batch.regions.length ?? 0;
  const walking = entry !== undefined && at < count;
  const skip = (): void => setAt(count);
  const done = (): void => {
    setQueue((q) => q.slice(1));
    setAt(0);
  };

  useEffect(() => {
    if (entry === undefined) return;
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      if (walking) skip();
      else done();
    };
    // Capture phase, so the walk's Escape is taken before the card in play's and anything else on `document`.
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
    // skip and done only set state from `count`, which `entry` and `walking` stand for.
  }, [entry, walking]);

  // The keyboard starts on the button that moves on, for each region and for the total.
  // When the last walk closes, its button goes away and focus would fall to the page: if the screen under it already
  // has a decision the player can answer, focus goes to that decision's first choice (#851), as for a new decision.
  const walked = useRef(false);
  const live = children.props as { frame?: Frame; onAnswer?: unknown };
  useEffect(() => {
    if (entry !== undefined) {
      walked.current = true;
      button.current?.focus({ preventScroll: true });
    } else if (walked.current) {
      walked.current = false;
      applyDecisionFocus(null, live.frame?.decision ?? null, live.onAnswer !== undefined, document);
    }
    // The decision and answers are read only at the moment the walk closes.
  }, [entry, at]);

  // One object until the walk moves, so the panels it feeds are not redrawn for nothing.
  const walk = useMemo(
    (): Walk => ({
      entry,
      at,
      next: () => setAt(at + 1),
      skip: () => setAt(count),
      done: () => {
        setQueue((q) => q.slice(1));
        setAt(0);
      },
      button,
    }),
    [entry, at, count],
  );
  const held: Partial<Held> =
    entry === undefined
      ? {}
      : {
          frame: entry.frame,
          log: entry.log,
          era: entry.era,
          // The opening picks and game over panels (#779) come after the scoring walk and its total.
          endPanels: undefined,
          ...(entry.frame === frame ? {} : { onAnswer: undefined }),
        };
  return (
    <ScoringFocus.Provider value={walking ? entry.batch.regions[at]!.region : null}>
      <WalkContext.Provider value={walk}>{cloneElement(children, held)}</WalkContext.Provider>
    </ScoringFocus.Provider>
  );
}

export const ScoringHold = memo(ScoringHoldInner);

/** The scoring card or the total panel, drawn inside the game screen's grid; nothing when no scoring walks. */
function ScoringPanelsInner() {
  const walk = useContext(WalkContext);
  if (walk === null || walk.entry === undefined) return null;
  const { entry, at } = walk;
  return at < entry.batch.regions.length ? (
    <ScoringCard entry={entry} at={at} onNext={walk.next} onSkip={walk.skip} nextRef={walk.button} />
  ) : (
    <ScoringTotal entry={entry} onDone={walk.done} doneRef={walk.button} />
  );
}

export const ScoringPanels = memo(ScoringPanelsInner);
