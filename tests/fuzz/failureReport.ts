// The text a failing fuzz game throws (play.ts): where it failed, the verdict of playing it again, and its record.
import type { GameRecord } from "./play.ts";

/** "at the start" before any answer, else "at answer n". */
export function answerAt(n: number): string {
  return n === 0 ? "at the start" : `at answer ${n}`;
}

/** The failure report. The verdict goes on the first line, which the gate's short output keeps. */
export function report(label: string, record: GameRecord, message: string, verdict: string | null): string {
  const at = answerAt(record.answers.length);
  const because = verdict === null ? "" : " (" + verdict + ")";
  return [
    `${label} failed ${at}${because}: ${message}`,
    `Seed: ${JSON.stringify(record.seed)}. The game's record (setup, seed and every answer so far):`,
    JSON.stringify(record),
    "Once it is fixed, add that record to tests/fuzz/fixedGames.ts so it is checked on every run.",
  ].join("\n");
}
