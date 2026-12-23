// The scripted rival's loop (rival.ts), apart from the pages it plays through: look, act, and after a mistake start again
// from a fresh page. Only getting somewhere clears the count of mistakes, so a question it can never answer ends in
// "gave up" and not in an opponent who says nothing for hours.
export type RivalEnd = "never met" | "still playing" | "game over" | "gave up";

/** What one look came to: nothing to do yet, something done, or the game is over. */
export type Look = "waiting" | "moved" | "over";

/** Mistakes with nothing done in between before it gives up. */
export const MAX_FAILURES = 6;
/** Problems kept in the report; the rest are counted. */
export const MAX_PROBLEMS = 20;

export const firstLine = (e: unknown): string =>
  (e instanceof Error ? e.message : String(e)).split("\n")[0]!.slice(0, 200);

export async function playOn(o: {
  look: () => Promise<Look>;
  /** Goes back to a fresh page after a mistake. */
  startAgain: () => Promise<unknown>;
  pause: () => Promise<void>;
  stopped: () => boolean;
  report: { ended: RivalEnd; problems: string[] };
}): Promise<void> {
  for (let failures = 0; !o.stopped(); await o.pause()) {
    try {
      const seen = await o.look();
      if (seen === "moved") failures = 0;
      if (seen === "over") {
        o.report.ended = "game over";
        return;
      }
    } catch (e) {
      if (o.stopped()) return;
      o.report.problems.push(firstLine(e));
      if (++failures >= MAX_FAILURES) {
        o.report.ended = "gave up";
        return;
      }
      await o.startAgain().catch(() => {});
    }
  }
}

/** The first problems, and how many more there were. */
export const capped = (problems: readonly string[]): string[] =>
  problems.length <= MAX_PROBLEMS
    ? [...problems]
    : [...problems.slice(0, MAX_PROBLEMS), `and ${problems.length - MAX_PROBLEMS} more`];
