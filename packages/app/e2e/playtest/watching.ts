// How a tester watches a move at Normal speed, the players' default: after an input, the harness waits while the move
// player shows its beats, and keeps a picture of each beat that stays long enough to read (a card shown large, a drawn
// result's 2-second hold), as a player would have seen it, and the words of every beat, the quick ones too. Pure over the reads and the clock it is given.

/** How often the banner is read while a move plays. */
export const LOOK_MS = 100;
/** A beat still there after this long is one to read: its picture is kept. An ordinary beat is 0.7 s at Normal. */
export const READ_MS = 1_000;
/** A beat unchanged this long waits for a tap (a crisis, a hand shown). The longest timed one is 3.5 s (the bid). */
export const WAITS_MS = 5_000;
/** A move is watched no longer than this, whatever it still shows. */
export const WATCH_MS = 45_000;
/** At most this many pictures for one input, so a long rival turn can't flood the tester. */
export const MAX_PICTURES = 3;
/** Reads in a row with no beat that end the move: the gap between two frames shows none for a moment. */
const QUIET_LOOKS = 3;

/** Online, a move begins only once the server has answered: how long to wait for its first beat. */
export const ONLINE_START_MS = 2_000;

export type Watching = {
  /** How long the first beat may take to come; left out, it is there at once or not at all. */
  startsWithin?: number;
  /** What the beat's banner says now, or null when no move plays. */
  beat: () => Promise<string | null>;
  sleep: (ms: number) => Promise<void>;
  now: () => number;
  /** Takes the picture of the beat showing now. */
  picture: () => Promise<void>;
};

/** Gives how long the line it is handed has now been showing. */
function heldFor(now: () => number): (line: string) => number {
  let showing: string | null = null;
  let since = 0;
  return (line) => {
    if (line !== showing) {
      showing = line;
      since = now();
    }
    return now() - since;
  };
}

/**
 * Waits until no move plays, or the one playing waits for the player; calls `picture` for each beat held to be read.
 * Gives every line the banner showed, in order: most beats go by too quickly for a picture, but a player reads them.
 */
export async function watchMove({ startsWithin = 0, beat, sleep, now, picture }: Watching): Promise<string[]> {
  const lines: string[] = [];
  let last: string | null = null;
  const began = now();
  const held = heldFor(now);
  let pictured: string | null = null;
  let pictures = 0;
  let quiet = 0;
  let started = false;
  while (now() - began < WATCH_MS && quiet < QUIET_LOOKS) {
    const line = await beat();
    // Until the first beat, a quiet look counts only once the move has had its time to start.
    started ||= line !== null || now() - began >= startsWithin;
    quiet = line === null && started ? quiet + 1 : 0;
    if (line !== null && line !== last) lines.push(line);
    last = line;
    const ms = line === null ? 0 : held(line);
    if (ms >= WAITS_MS) return lines;
    if (ms >= READ_MS && line !== pictured && pictures < MAX_PICTURES) {
      pictured = line;
      pictures++;
      await picture();
    }
    await sleep(LOOK_MS);
  }
  return lines;
}
