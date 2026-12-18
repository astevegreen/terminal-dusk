// The walk through an era's scoring (#777; docs/design/screen-layout.md). ScoringHold wraps the whole game screen: when
// a new frame brings `regionScored` events it keeps that frame on screen while the scoring card shows each region in
// the events' order (the map zooms to it: ScoringFocus), then the total panel shows the era. Next region, Skip to the
// end and Continue (Escape skips, then closes) move on. A newer frame (an AI move, an online update) does not cut the
// walk short: the screen shows it once the walk ends or is skipped; a second scoring waits its turn. No decision shows
// or can be answered during the walk, the scoring frame's own included (owner, 2 Dec, #785). The first frame a screen sees, and a frame already seen, never walk. Both are wrapped in `memo`, like
// GamePanels: the test walkers that call function components step over their hooks and walk on into `children`.
import type { EraId } from "@terminal-dusk/engine";
import type { Frame } from "@terminal-dusk/host";
import { playsInTurn } from "../displayText.ts";
import type { LogLine } from "../eventPresentation.ts";
import {
  cloneElement,
  createContext,
  memo,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactElement, RefObject } from "react";
import { applyDecisionFocus } from "./decisionFocusRule.ts";
import { WalkReport } from "./movePlayer/movePlaying.ts";
import { useShownTheme } from "./pageTheme.ts";
import { ScoringCard, ScoringTotal } from "./scoringCard.tsx";
import { ScoringFocus } from "./scoringFocus.ts";
import { ScoringSwing } from "./scoringSwing.ts";
import type { Swing } from "./scoringSwing.ts";
import { placeAt, scoringBatch } from "./scoringWalk.ts";
import type { ScoringBatch, ScoringEntry } from "./scoringWalk.ts";
import { themeFor } from "./themes/eraTheme.ts";

/** The last frame the screen took, with the era and turn it showed then: a scoring frame's walk shows those again. */
type Heard = { matchId: string; seq: number; pub: Frame["view"]["public"]; era: EraId | null; frame: Frame };

type Walk = {
  entry: ScoringEntry | undefined;
  at: number;
  next: () => void;
  skip: () => void;
  done: () => void;
  button: RefObject<HTMLButtonElement | null>;
};

const WalkContext = createContext<Walk | null>(null);

/**
 * The props the held game screen is drawn with: the frame being walked, with no decision in it (heldEntry), and no
 * answers. `walking` keeps the thin banner and the status text back until Continue (owner, 2 Dec, #785). `panelsFor`
 * is the scoring frame's own decision: it still closes a menu or drawer left open, which would cover the scoring card.
 */
type Held = {
  frame: Frame;
  log: readonly LogLine[];
  era: EraId | null;
  walking: true;
  panelsFor: string | null;
  onAnswer?: undefined;
  endPanels?: undefined;
};

/** `heldFor`: the decision the move player (#885) held back from `frame` while a newer frame waits behind it. */
type HoldProps = {
  frame: Frame;
  log: readonly LogLine[];
  era: EraId | null;
  heldFor?: string | null;
  children: ReactElement<Partial<Held>>;
};

function ScoringHoldInner({ frame, log, era, heldFor = null, children }: Readonly<HoldProps>) {
  const [queue, setQueue] = useState<readonly ScoringEntry[]>([]);
  const [at, setAt] = useState(0);
  const [heard, setHeard] = useState<Heard | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  // A new frame's scoring is taken while this render draws, not in an effect after it: React then draws again before
  // anything reaches the screen, so the scoring frame's own state (the next era, a game over panel) is never shown.
  if (heard?.frame !== frame) {
    setHeard({ matchId: frame.matchId, seq: frame.seq, pub: frame.view.public, era, frame });
    const newer = heard !== null && heard.matchId === frame.matchId && frame.seq > heard.seq;
    const batch = newer ? scoringBatch(frame.events, frame.view.public.map?.scoring?.maxMove) : null;
    if (newer && batch !== null) {
      // A second pass over the same render (Strict Mode) must not queue the frame twice.
      setQueue((q) => (q.some((e) => e.frame === frame) ? q : [...q, heldEntry(batch, frame, log, heard)]));
    }
  }
  const entry = queue[0];
  const count = entry?.batch.regions.length ?? 0;
  const walking = entry !== undefined && at < count;
  // The move player around the screen (#885) waits while a walk is open: the frames after the scoring play after it.
  const reportWalk = useContext(WalkReport);
  // It also says which step the walk stands for, so the page keeps that step's words while it walks (#785 follow-up).
  const showing = entry === undefined ? null : entry.before;
  useLayoutEffect(() => {
    reportWalk?.(showing);
  }, [reportWalk, showing]);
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
          frame: entry.shown,
          log: entry.log,
          era: entry.era,
          walking: true,
          panelsFor: entry.frame.decision?.id ?? (entry.frame.seq === frame.seq ? heldFor : null),
          // The lead cards and game over panels (#779) come after the scoring walk and its total.
          endPanels: undefined,
          onAnswer: undefined,
        };
  // The page around the game wears what the game shows: the same choice as GameScreenView's own root.
  const shownEra = entry === undefined ? (frame.view.public.era ?? era) : (entry.pub.era ?? entry.era);
  useShownTheme(themeFor(shownEra));
  // The score track stands where the region on the card left it, with that region's swing beside it (#889).
  const finalScore = entry?.pub.score ?? 0;
  const swing = useMemo(
    (): Swing | null =>
      walking ? { place: placeAt(entry.batch, at, finalScore), move: entry.batch.regions[at]!.move, step: at } : null,
    [walking, entry, at, finalScore],
  );
  return (
    <ScoringFocus.Provider value={walking ? entry.batch.regions[at]!.region : null}>
      <ScoringSwing.Provider value={swing}>
        <WalkContext.Provider value={walk}>{cloneElement(children, held)}</WalkContext.Provider>
      </ScoringSwing.Provider>
    </ScoringFocus.Provider>
  );
}

export const ScoringHold = memo(ScoringHoldInner);

/**
 * The walk of `frame`'s scoring. The engine has moved on to the next era and its first turn when the frame is sent, so
 * the walk shows the era of the frame before (`heard`): the screen wears the era being scored, its theme and its name
 * on the strip, until Continue (owner, 2 Dec, #785). The map's lists and the card's levels read that era too. When an
 * era did start after the scoring, the turn is the last one this screen saw, with all its plays made. A watcher whose
 * tab slept may be shown an earlier turn than the era's last: the exact one would need rules logic here (architect).
 * The frame's decision, and the sides it waits on, are left out: the next decision and every cue that points at it
 * (the side-to-move marks, the home box's pulse) show after Continue (owner, 2 Dec, #785).
 */
function heldEntry(batch: ScoringBatch, frame: Frame, log: readonly LogLine[], heard: Heard): ScoringEntry {
  const now = frame.view.public;
  const kinds = frame.events.map((event) => event.kind);
  const movedOn = kinds.lastIndexOf("eraStarted") > kinds.lastIndexOf("regionScored");
  const pub = {
    ...now,
    ...(movedOn ? { turn: heard.pub.turn, playsMade: playsInTurn(now) } : {}),
    ...(heard.pub.era === undefined ? {} : { era: heard.pub.era }),
  };
  const shown = { ...frame, decision: null, view: { ...frame.view, public: { ...pub, pending: [] } } };
  return { batch, pub, frame, shown, log, era: heard.era, before: heard.seq };
}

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
