// The tutorial's coach panel (#642, #781; docs/design/screen-layout.md, "Tutorial coach"): the step's words beside the
// piece of the screen they explain, with a ring round that piece. OK brings the next words waiting, or folds the panel
// and ring to a small "Coach" tab, which opens again by itself at the next step; between steps, with nothing to say, it
// folds by itself, and its tab brings back the last words (playtest round 3). Why? opens the fuller words, for the
// player who wants them (owner, 24 Dec 2026). End coaching ends the coaching for this game (owner's decision on #781);
// its closing line folds by itself once the game moves on (playtest round 5). The ring is decoration; the panel names
// the piece for a screen reader. Where the two go is coachLayout.ts's work.
import type { Lesson } from "@terminal-dusk/host";
import type { PublicState } from "@terminal-dusk/engine";
import { useLayoutEffect, useRef, useState } from "react";
import { useScrollCue } from "./coachCue.ts";
import { useCoachLayout } from "./coachLayout.ts";
import { pieceName } from "./coachTarget.ts";
import { CoachingPanel } from "./CoachingPanel.tsx";
import { useHeldCoaching } from "./heldCoaching.ts";
import { useScreenFlags } from "../screenFlags.tsx";
import type { TutorialCoaching } from "./tutorialMatch.ts";
import "./tutorial.css";

/** Shown while the lesson is a placeholder, so nobody takes it for the real lesson. */
export const PLACEHOLDER_LABEL = "Placeholder lesson";
/** The panel's line once the coaching has ended (docs/design/tutorial.md, "Tips"); it drops its second sentence once the
 *  game is over. */
export const COACHING_OVER = "That's the coaching. From here it's a normal game.";
export const COACHING_OVER_GAME_ENDED = "That's the coaching.";

export type TutorialCoachProps = {
  lesson: Lesson;
  coaching: TutorialCoaching;
  /** The step of the newest frame, which `coaching` came with: while a move plays, the coach keeps an earlier step's
   *  coaching (heldCoaching.ts, #885). Left out, it always shows `coaching`. */
  seq?: number | undefined;
  /** The frame's public map, for the name of a region or country the step explains. */
  map?: PublicState["map"];
  onSkip?: (() => void) | undefined;
  /** The player's OK to the words of the step with this name. */
  onOk?: ((step: string) => void) | undefined;
  /** The game is over, so the end line doesn't say the game goes on. */
  gameOver?: boolean | undefined;
};

/** The heading over a tip's words. */
const TIP = "Tip";

type WordsProps = Readonly<{ coaching: TutorialCoaching; gameOver: boolean; about: string | null; whyOpen: boolean }>;

/** The box's or the tip's words (the List's own while it is open), or the end line once the coaching is over with
 *  nothing more to say. */
function CoachWords({ coaching, gameOver, about, whyOpen }: WordsProps) {
  const { over, tip, chapter, box, style } = coaching;
  const { list } = useScreenFlags();
  const { text, why } = (list ? coaching.inList : null) ?? coaching;
  if (over && text === null)
    return <CoachingPanel text={gameOver ? COACHING_OVER_GAME_ENDED : COACHING_OVER} title={null} style="hint" />;
  return (
    <CoachingPanel
      text={text}
      title={tip ? TIP : chapter}
      box={box}
      style={style}
      about={about}
      why={whyOpen ? why : null}
    />
  );
}

/** The placeholder label while the lesson is one, then the box's title, its number and words, or the end line. */
export function TutorialCoach({
  lesson,
  coaching: newest,
  seq,
  map,
  onSkip,
  onOk,
  gameOver,
}: Readonly<TutorialCoachProps>) {
  const held = useHeldCoaching(newest, seq);
  // The last coaching with words, for the tab between steps, when the runner gives only the chapter's title.
  const [said, setSaid] = useState<TutorialCoaching | null>(null);
  if (held.text !== null && held !== said) setSaid(held);
  const quiet = !held.over && held.text === null;
  const coaching = quiet && said !== null ? { ...said, step: held.step, piece: null } : held;
  // The step the player folded the panel at, and the step whose fuller words are open.
  const [foldedAt, setFoldedAt] = useState<string | null>(null);
  const [whyAt, setWhyAt] = useState<string | null>(null);
  // The step after which the player opened the panel again to read its last words.
  const [reopenedAt, setReopenedAt] = useState<string | null>(null);
  // The frame End coaching was pressed at: from the next one on, the closing line is folded as between steps.
  const [endedAt, setEndedAt] = useState<number | null>(null);
  const ended = held.over && endedAt !== null && seq !== undefined && seq > endedAt;
  const foldsItself = quiet || ended;
  const folded = foldsItself ? reopenedAt !== coaching.step : foldedAt === coaching.step;
  const whyOpen = whyAt === coaching.step;
  const panel = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const ok = useRef<HTMLButtonElement>(null);
  const tab = useRef<HTMLButtonElement>(null);
  // A tap does not focus a button everywhere, so a press in the panel asks for focus itself.
  const pressed = useRef(false);
  // A phone has no room for the coach beside the Lead cards panel, so it waits until that closes (playtest round 6).
  const { opening } = useScreenFlags();
  const piece = folded || opening ? null : coaching.piece;
  useCoachLayout(panel, ring, piece);
  useScrollCue(body);
  // Focus stays in the panel when what held it folds away or opens; focus on the game is never taken.
  useLayoutEffect(() => {
    if (!pressed.current && !panel.current?.contains(document.activeElement)) return;
    pressed.current = false;
    (folded ? tab : ok).current?.focus();
  }, [folded]);

  if (quiet && said === null) return null;
  const about = coaching.piece === null ? null : pieceName(coaching.piece, map);
  return (
    <>
      <div className="tutorial-ring" ref={ring} aria-hidden="true" hidden />
      <div className="tutorial-coach" ref={panel} data-folded={folded} hidden={opening}>
        {/* First, as coachLayout.ts measures it: it scrolls when the panel is capped; the buttons stay below it. */}
        <div className="tutorial-coach-body" ref={body} hidden={folded}>
          {lesson.placeholder && <p className="tutorial-label">{PLACEHOLDER_LABEL}</p>}
          <CoachWords coaching={coaching} gameOver={gameOver === true} about={about} whyOpen={whyOpen} />
        </div>
        <div className="tutorial-coach-actions" hidden={folded}>
          {coaching.why !== null && (
            <button
              type="button"
              className="tutorial-coach-why"
              aria-expanded={whyOpen}
              onClick={() => setWhyAt(whyOpen ? null : coaching.step)}
            >
              Why?
            </button>
          )}
          {!coaching.over && (
            <button
              type="button"
              onClick={() => {
                // The button takes itself away, so focus moves to OK first.
                ok.current?.focus();
                setEndedAt(seq ?? null);
                onSkip?.();
              }}
            >
              End coaching
            </button>
          )}
          <button
            type="button"
            ref={ok}
            onClick={() => {
              pressed.current = true;
              setReopenedAt(null);
              setFoldedAt(coaching.step);
              onOk?.(coaching.step);
            }}
          >
            OK
          </button>
        </div>
        <button
          type="button"
          ref={tab}
          className="tutorial-coach-tab"
          hidden={!folded}
          onClick={() => {
            pressed.current = true;
            setFoldedAt(null);
            if (foldsItself) setReopenedAt(coaching.step);
          }}
        >
          Coach
        </button>
      </div>
    </>
  );
}
