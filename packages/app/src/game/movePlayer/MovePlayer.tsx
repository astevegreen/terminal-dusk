// The move player (#885, piece 1 of docs/proposals/visible-events.md; docs/design/screen-layout.md, "The move player").
// It wraps the whole game screen, outside the scoring walk: when a newer frame arrives with events to watch, the screen
// keeps the frame it showed before, with no decision, nothing pending and no answers, while the new frame's events play
// one beat each. The thin banner says what happens now, with Skip beside it (beatLine.tsx), the map highlights the
// event's countries and moves to their region, and each event sounds as its beat starts. Then the frame shows and the
// next one waiting plays. A frame that scores an era plays the events before the scoring and then goes to the scoring
// walk; the frames after it wait until the walk closes. Skip, a tap anywhere or Escape jumps to the end. At Instant
// (and with reduced motion) every frame shows at once, as before. Decision (architect) on #885. Wrapped in `memo`, like
// ScoringHold: the test walkers that call function components step over its hooks and walk on into `children`.
import type { Frame } from "@terminal-dusk/host";
import {
  cloneElement,
  isValidElement,
  memo,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { ReactElement, ReactNode } from "react";
import { AudioPlayerContext, playSounds, SoundedFrom } from "../../audio/useEventSounds.tsx";
import type { Pace } from "../../audio/useEventSounds.tsx";
import { eraText, mapNames } from "../../displayText.ts";
import type { Label } from "../../displayText.ts";
import { logEntry } from "../../eventPresentation.ts";
import { realTimers } from "../../online/timers.ts";
import type { Timers } from "../../online/timers.ts";
import { applyDecisionFocus } from "../decisionFocusRule.ts";
import { beatLength, cardShown } from "./cardBeat.ts";
import { beatMs } from "./moveSpeed.ts";
import { contingencyBeat } from "./contingencyDraw.ts";
import { cardShowsDraw, countdownAt, countdownText, countryFx, overlayOf, resultAfterMs } from "./countryBeat.ts";
import { advance, beatNow, held, playing, skip, start, walkClosed } from "./moveQueue.ts";
import type { MoveOptions, MoveState } from "./moveQueue.ts";
import { MoveBeat, MoveTrail, useReportShowing, WalkReport } from "./movePlaying.ts";
import type { MoveBeatValue } from "./movePlaying.ts";
import { NotesProvider } from "./NotesProvider.tsx";
import { receiveRecent } from "./recentFrames.ts";
import { useMoveSpeed } from "./SpeedControl.tsx";

const NO_FRAMES: readonly Frame[] = [];

type Screen = ReactElement<{ frame?: Frame; heldFor?: string | null; children?: ReactNode }>;

type MovePlayerProps = {
  /** The newest frame the screen was given. */
  frame: Frame;
  /** The session's latest frames, oldest first (recentFrames.ts): those skipped before `frame` play first. */
  recent?: readonly Frame[] | undefined;
  /** How the beat's line names cards. */
  label: Label;
  /** A live game plays every newer frame; a replay (`step`) only its next step. */
  pace: Pace;
  /** The screen walks an era's scoring (ScoringHold sits inside): a scoring frame waits for its walk. */
  walks: boolean;
  /** The screen can answer its decision: when the move ends, the keyboard goes to the decision (#851). */
  answers: boolean;
  /** The clock; a test may give its own. */
  timers?: Timers;
  /** The screen, or the scoring hold with the screen inside it. */
  children: Screen;
};

/**
 * The screen while frames wait: `frame` (held: no decision, nobody pending) on it and on the scoring hold around it,
 * and no answers or end panels on the screen itself. The scoring hold is also told the decision held back from the
 * frame (`heldFor`): a scoring frame's walk still closes a menu or drawer left open with it, as when nothing waits.
 * The caller names the newest frame's era, so both are told the held frame's own: the strip names the era on screen.
 */
function withHeld(element: Screen, frame: Frame, heldFor: string | null): ReactElement {
  const inner = element.props.children;
  const { era } = frame.view.public;
  const own = era === undefined ? { frame } : { frame, era };
  if (isValidElement(inner)) return cloneElement(element, { ...own, heldFor }, withHeld(inner as Screen, frame, null));
  const props: Record<string, unknown> = { ...own, onAnswer: undefined, endPanels: undefined };
  return cloneElement(element, props);
}

function MovePlayerInner({
  frame,
  recent = NO_FRAMES,
  label,
  pace,
  walks,
  answers,
  timers = realTimers,
  children,
}: Readonly<MovePlayerProps>) {
  const speed = useMoveSpeed();
  const options = useMemo((): MoveOptions => ({ pace, walks, instant: speed === "instant" }), [pace, walks, speed]);
  const [state, setState] = useState<MoveState>(() => start(frame));
  // A new frame is taken while this render draws, not in an effect after it: React then draws again before anything
  // reaches the screen, so a frame with events to play is never shown before them (as in ScoringHold). Frames the page
  // skipped (two reached it in one render) are taken first, in order.
  const received = receiveRecent(state, recent, frame, options);
  if (received !== state) setState(received);
  const toEnd = useCallback(() => setState((s) => skip(s, options)), [options]);
  const toNext = useCallback(() => setState((s) => advance(s, options)), [options]);

  // Each beat lasts as long as cardBeat.ts's beatLength says; a speed of Instant ends the move.
  const play = state.queue[0];
  const beat = beatNow(state);
  // An intervention or a realignment shows its draw first; its result lands a little into the beat (#887).
  const [landed, setLanded] = useState<unknown>(null);
  useEffect(() => {
    // A hand shown to the viewer waits for its panel's Close, however long.
    if (beat === undefined || beat.holds) return;
    // A draw's beat is longer: its card turns, shows its number, holds and lands (#888); so is a card shown large (#891).
    const ms = beatLength(beat, speed);
    if (ms === 0) {
      toEnd();
      return;
    }
    // An Escalation crisis waits for a tap on its banner, like a decision (crisisBanner.tsx); Skip and Escape pass it.
    if (beat.event.kind === "escalationCrisis") return;
    const handle = timers.setTimer(() => setState((s) => advance(s, options)), ms);
    // A held result (OWN_RESULT_MS) lands as soon as in an ordinary beat: the hold is for reading it.
    const upTo = Math.min(ms, beatMs(speed));
    const lands = resultAfterMs(beat.event, upTo, play !== undefined && cardShowsDraw(play.frame.events, beat.index));
    const result = lands === 0 ? null : timers.setTimer(() => setLanded(beat), lands);
    return () => {
      timers.clearTimer(handle);
      if (result !== null) timers.clearTimer(result);
    };
  }, [beat, play, speed, options, timers, toEnd]);

  // Each event sounds as its beat starts, with the events before it that have no beat; the frames handed on in one go
  // sound as they pass. The shown frame's own sounds are EventSounds' (from `shownFrom`).
  const audio = useContext(AudioPlayerContext);
  useEffect(() => {
    if (beat !== undefined && play !== undefined)
      playSounds(play.frame.events.slice(beat.cueFrom, beat.index + 1), audio);
    // Only a new beat sounds.
  }, [beat]);
  useEffect(() => playSounds(state.cues, audio), [state.cues]);
  const soundedFrom = useCallback(
    (f: Frame): number => (f.matchId === state.shown.matchId && f.seq === state.shown.seq ? state.shownFrom : 0),
    [state.shown, state.shownFrom],
  );

  // The scoring walk says when it is open and when it closes. A frame handed to it that it does not walk (it has seen
  // it already) leaves nothing to wait for: the scoring hold's layout effect runs before this one.
  const walkOpen = useRef(false);
  const optionsNow = useRef(options);
  optionsNow.current = options;
  const [walkShows, setWalkShows] = useState<number | null>(null);
  const report = useCallback((showing: number | null): void => {
    walkOpen.current = showing !== null;
    setWalkShows(showing);
    if (showing === null) setState((s) => walkClosed(s, optionsNow.current));
  }, []);
  useLayoutEffect(() => {
    if (state.walk && !walkOpen.current) setState((s) => walkClosed(s, options));
  }, [state.walk, state.shown]);

  // Skip, a tap anywhere or Escape jumps to the end. The tap is taken after it has done what it does on the screen
  // it hit (a menu opens, a card opens to read), so it can never land on a choice that the end of the move brings.
  // A click the page cancelled is no tap: the map cancels the click that ends a drag or pinch (mapControl.ts), which
  // only moves the map.
  const live = playing(state) && beat?.holds !== true;
  useEffect(() => {
    if (!live) return;
    let tapped: unknown = null;
    const onTap = (event: Event): void => {
      // A tap on the crisis banner only goes on to the next beat (the banner's own button does that).
      if (event.target instanceof Element && event.target.closest("[data-crisis-banner]") !== null) return;
      tapped ??= timers.setTimer(() => {
        tapped = null;
        if (!event.defaultPrevented) toEnd();
      }, 0);
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      event.preventDefault();
      toEnd();
    };
    // Capture phase, so it is taken before anything on the page can stop it.
    document.addEventListener("click", onTap, true);
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("click", onTap, true);
      document.removeEventListener("keydown", onKey, true);
      if (tapped !== null) timers.clearTimer(tapped);
    };
  }, [live, timers, toEnd]);

  // When the move ends with a decision the player can answer, the keyboard goes to its first choice, as for a new
  // decision (FocusingGameScreen waits while a move plays). Frames that waited behind a scoring walk count too: the walk
  // closed over the held screen, which had no decision. A walk with nothing waiting behind it gives the focus itself.
  const holding = state.queue.length > 0;
  const heldBack = useRef(false);
  useEffect(() => {
    if (holding) heldBack.current = true;
    else if (state.walk) heldBack.current = false;
    else if (heldBack.current) {
      heldBack.current = false;
      applyDecisionFocus(null, frame.decision, answers, document);
    }
    // The decision and answers are read only at the moment the move ends.
  }, [holding, state.walk]);
  // While a walk is open the page keeps the step before the scoring, as the walk's screen does, even with nothing
  // waiting behind it.
  useReportShowing(walkShows ?? (holding ? state.shown.seq : null));

  const closeReveal = useCallback(() => setState((s) => advance(s, optionsNow.current)), []);
  const onCard = beat !== undefined && play !== undefined && cardShowsDraw(play.frame.events, beat.index);
  const resolved = beat !== undefined && (resultAfterMs(beat.event, 1, onCard) === 0 || landed === beat);
  // One number for each beat played, going up by one, so two beats on one country in a row start the animation again.
  const counted = useRef<{ beat: unknown; id: number }>({ beat: null, id: 0 });
  if (beat !== undefined && counted.current.beat !== beat) counted.current = { beat, id: counted.current.id + 1 };
  const fxId = counted.current.id;
  const beatValue = useMemo((): MoveBeatValue | null => {
    if (beat === undefined || play === undefined) return null;
    const { event } = beat;
    const events = play.frame.events;
    const count = countdownAt(state.spend, events, beat.index);
    const decks = contingencyBeat(state.shown.view.public.contingency, events, beat.index);
    const ms = beatLength(beat, speed);
    const card = cardShown(beat, events, speed);
    const names = { card: label, era: eraText, viewer: play.frame.viewer, ...mapNames(play.frame.view.public) };
    return {
      line: logEntry(event, names),
      events: beat.events,
      // The viewer's own move leaves the map where they left it, so it never moves between their clicks (#915).
      region: beat.own ? null : beat.region,
      own: beat.own,
      overlay: overlayOf(events, resolved ? beat.index : beat.index - 1),
      fx: countryFx(fxId, state.shown.view.public, events, beat.index, resolved),
      points: count === null ? null : countdownText(count),
      skip: toEnd,
      next: toNext,
      reveal:
        beat.holds && event.kind === "handRevealed"
          ? { key: `${play.frame.seq}:${beat.index}`, side: event.side, cards: event.cards, close: closeReveal }
          : null,
      seenHand: event.kind === "handRevealedHidden" && event.side === play.frame.viewer,
      contingency: { ...decks, id: fxId, ms },
      card: card === null ? null : { ...card, id: fxId, ms },
    };
  }, [beat, play, label, toEnd, toNext, closeReveal, resolved, fxId, state.spend, state.shown, speed]);
  const shownHeld = useMemo(() => held(state.shown), [state.shown]);
  return (
    <SoundedFrom.Provider value={soundedFrom}>
      <WalkReport.Provider value={report}>
        <MoveTrail.Provider value={state.trail}>
          <MoveBeat.Provider value={beatValue}>
            <NotesProvider state={state} options={options} setState={setState} label={label} beat={beat}>
              {holding ? withHeld(children, shownHeld, state.shown.decision?.id ?? null) : children}
            </NotesProvider>
          </MoveBeat.Provider>
        </MoveTrail.Provider>
      </WalkReport.Provider>
    </SoundedFrom.Provider>
  );
}

export const MovePlayer = memo(MovePlayerInner);
