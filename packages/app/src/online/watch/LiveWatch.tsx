// A live watched game's board with the replay's step controls (#780): First, Back, Play or Pause, Forward, Last and
// "Move k of N", N counting the moves so far. It steps through the frames the session has seen. At the newest
// move it follows: a move that arrives moves the view and the counter. Stepped back, it keeps the viewed move and
// only N grows. A watcher holds no hand, so no hidden card is ever in a frame it steps through.
import type { ComponentProps, ReactNode } from "react";
import { useEffect, useMemo, useState } from "react";
import { GameScreen } from "../../game/GameScreen.tsx";
import { useShownTheme } from "../../game/pageTheme.ts";
import { themeOfPage } from "../../game/themes/eraTheme.ts";
import { ReplayControls, moveText } from "../../replay/ReplayControls.tsx";
import type { OnlineGameSnapshot, SeenFrame } from "../onlineGame.ts";
import type { Frame } from "@terminal-dusk/host";

type ScreenProps = Omit<ComponentProps<typeof GameScreen>, "frame" | "log" | "era" | "foot" | "menu" | "hands">;

export type LiveWatchProps = ScreenProps & {
  snapshot: OnlineGameSnapshot & { frame: Frame };
  menu: ReactNode;
  /** How long Play waits between steps, in milliseconds; 1500 when left out. */
  stepMs?: number;
};

/** The frames to step through: those seen, or just the latest where the snapshot keeps none. */
function framesOf(snapshot: LiveWatchProps["snapshot"]): readonly SeenFrame[] {
  const seen = snapshot.seen ?? [];
  if (seen.at(-1)?.frame.seq === snapshot.frame.seq) return seen;
  return [...seen, { frame: snapshot.frame, logCount: snapshot.log.length, era: snapshot.era }];
}

/**
 * Tells the page the theme of the move stepped back to (#785): the screen, stepping, draws no scoring hold, the part
 * that reports the theme while following the newest move, so without this the page would wear the newest era's theme
 * round an older era's game. The same choice as the game screen's own root.
 */
function SteppedTheme({ seen }: Readonly<{ seen: SeenFrame }>) {
  useShownTheme(themeOfPage(seen.frame, seen.era));
  return null;
}

/** `since` while the watcher looks at an older move. */
const STEPPED = Number.POSITIVE_INFINITY;

export function LiveWatch({ snapshot, menu, deadlines, stepMs = 1500, ...screen }: Readonly<LiveWatchProps>) {
  // The seq being viewed, or null while following the newest move.
  const [viewed, setViewed] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const seen = framesOf(snapshot);
  const last = seen.length - 1;
  const found = viewed === null ? -1 : seen.findIndex((s) => s.frame.seq === viewed);
  const index = found < 0 ? last : found;
  const goTo = (to: number): void => setViewed(to >= last ? null : seen[Math.max(to, 0)]!.frame.seq);
  // Play steps on every `stepMs` and stops at the newest move. Each tick steps from the view it finds, so ticks
  // that arrive together still each take one step.
  const frames = seen;
  useEffect(() => {
    if (!playing) return undefined;
    const timer = setInterval(() => {
      setViewed((at) => {
        const from = at === null ? last : frames.findIndex((s) => s.frame.seq === at);
        const next = (from < 0 ? last : from) + 1;
        return next >= last ? null : frames[next]!.frame.seq;
      });
    }, stepMs);
    return () => clearInterval(timer);
  }, [playing, stepMs, last, frames]);
  if (playing && index >= last) setPlaying(false);
  const here = seen[index]!;
  const following = index === last;
  // Frames that reached the page together play in order (game/movePlayer/recentFrames.ts), but none from before the
  // watcher came back to the newest: Last after a step back shows the newest at once, with no move between replayed.
  const [since, setSince] = useState(0);
  if (!following && since !== STEPPED) setSince(STEPPED);
  if (following && since === STEPPED) setSince(here.frame.seq);
  const all = snapshot.recent;
  const recent = useMemo(() => (following ? all?.filter((f) => f.seq >= since) : undefined), [following, all, since]);
  return (
    <>
      {following ? null : <SteppedTheme seen={here} />}
      <GameScreen
        {...screen}
        frame={here.frame}
        recent={recent}
        log={snapshot.log.slice(0, here.logCount)}
        era={here.era}
        deadlines={following ? deadlines : undefined}
        menu={menu}
        {...(following ? {} : { soundPace: "step" as const, turnCues: false })}
        foot={
          <ReplayControls
            index={index}
            count={seen.length}
            playing={playing}
            moveLabel={moveText(here.frame.seq, snapshot.frame.seq + 1)}
            onGo={(to) => {
              setPlaying(false);
              goTo(to);
            }}
            onPlay={setPlaying}
          />
        }
      />
    </>
  );
}
