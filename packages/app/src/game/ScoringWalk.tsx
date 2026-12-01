// The walk through an era's scoring (#777; docs/design/screen-layout.md): when a new frame brings `regionScored`
// events, the scoring card shows each region in their order while the map zooms to it (ScoringFocus), then the total
// panel shows the era. Next region, Skip to the end and Continue (Escape skips, then closes) move on. The walk keeps
// the events and the public part of the frame it began with, so a newer frame (an AI move, an online update) does not
// cut it short: the board behind already shows that frame, and a second scoring waits its turn. The first frame a
// screen sees, and a frame already seen again, never walk. Wrapped in `memo` and given the map as its children, like
// GamePanels: the test walkers that call function components step over its hooks and walk on into the children.
import type { Frame } from "@terminal-dusk/host";
import { memo, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ScoringCard, ScoringTotal } from "./scoringCard.tsx";
import { ScoringFocus } from "./scoringFocus.ts";
import { scoringBatch } from "./scoringWalk.ts";
import type { ScoringEntry } from "./scoringWalk.ts";

type Heard = { matchId: string; seq: number };

function ScoringWalkInner({ frame, children }: Readonly<{ frame: Frame; children: ReactNode }>) {
  const [queue, setQueue] = useState<readonly ScoringEntry[]>([]);
  const [at, setAt] = useState(0);
  const heard = useRef<Heard | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const was = heard.current;
    heard.current = { matchId: frame.matchId, seq: frame.seq };
    if (was === null || was.matchId !== frame.matchId || frame.seq <= was.seq) return;
    const batch = scoringBatch(frame.events);
    if (batch !== null) setQueue((q) => [...q, { batch, pub: frame.view.public }]);
  }, [frame]);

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
      if (event.key !== "Escape") return;
      event.preventDefault();
      if (walking) skip();
      else done();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // skip and done only set state from `count`, which `entry` and `walking` stand for.
  }, [entry, walking]);

  // The keyboard starts on the button that moves on, for each region and for the total.
  useEffect(() => {
    if (entry !== undefined) button.current?.focus({ preventScroll: true });
  }, [entry, at]);

  return (
    <ScoringFocus.Provider value={walking ? entry.batch.regions[at]!.region : null}>
      {children}
      {entry !== undefined &&
        (walking ? (
          <ScoringCard entry={entry} at={at} onNext={() => setAt(at + 1)} onSkip={skip} nextRef={button} />
        ) : (
          <ScoringTotal entry={entry} onDone={done} doneRef={button} />
        ))}
    </ScoringFocus.Provider>
  );
}

export const ScoringWalk = memo(ScoringWalkInner);
