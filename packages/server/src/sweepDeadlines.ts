// The deadline sweep (docs/architecture.md, Decision 5, "Scheduled jobs", Deadlines): for every match
// past a deadline, apply its deadline rule through the host and save the result with the same seq check
// as `submit`. Plain TypeScript; the scheduled job that calls it every minute is a later task.
import type { Ruleset, RulesetId } from "@terminal-dusk/engine";
import { hostDeadline } from "@terminal-dusk/host";
import { writeArchive } from "./archive.ts";
import type { ArchiveStore } from "./archiveStore.ts";
import type { DeadlineStore } from "./deadlineStore.ts";
import { commitStep } from "./finalize.ts";
import type { NotifyStore } from "./notifyStore.ts";
import { keepWaiting, queueAlerts } from "./queueAlerts.ts";
import type { LoadedMatch, MatchStore, MatchWrite, SaveResult } from "./store.ts";

/**
 * One due match's outcome. `extended`: a grace extension was saved. `timedOut`: the deadline step that was saved
 * ended the game: a loss or a draw on time, or default answers that finished it (#616). `answered`: under the
 * "defaultAnswer" rule the host's default answers for the late side were saved, and the game goes on (#605).
 * `conflict`: the stored seq moved on first, so nothing was written. `skipped`: no step was written, with
 * the host's refusal code (for example `notDue`), or `unknownRuleset`, `notFound` or `storageFailed`. A stand-in
 * that finds no legal answer ends the game in a draw on time, so it is `timedOut` (#629).
 */
export type SweepResult = { matchId: string } & (
  { status: "extended" | "timedOut" | "answered" | "conflict" } | { status: "skipped"; code: string }
);

/**
 * Applies the deadline rule to every match `store.due(now)` gives, one at a time in that order, and
 * returns one result per match. One match's refusal or storage failure never stops the sweep, and the
 * sweep never throws. Running it twice at the same `now` changes nothing the second time. A saved step that
 * ends the game stores its replay archive in `archives` (#811; `undefined` only in tests that want none); a
 * failure there changes no result, and the replay function builds the archive on its first request. A saved step
 * (a stand-in's or a loss on time) queues its turn alerts in `notify` through the same code as `submit` (#1169;
 * `undefined` only in tests that want none); a failing queue changes no result.
 */
export async function sweepDeadlines(
  store: MatchStore & DeadlineStore,
  rulesetFor: (id: RulesetId) => Ruleset | null,
  now: number,
  archives: ArchiveStore | undefined,
  notify: NotifyStore | undefined,
): Promise<SweepResult[]> {
  const due = await attempt(() => store.due(now));
  if (!due.ok) return [];
  const results: SweepResult[] = [];
  // One match at a time on purpose: each sweep commits its step before the next match is read.
  for (const matchId of due.value) results.push(await sweepOne(store, rulesetFor, matchId, now, archives, notify)); // NOSONAR: await in a loop, sequential on purpose
  return results;
}

async function sweepOne(
  store: MatchStore & DeadlineStore,
  rulesetFor: (id: RulesetId) => Ruleset | null,
  matchId: string,
  now: number,
  archives: ArchiveStore | undefined,
  notify: NotifyStore | undefined,
): Promise<SweepResult> {
  const skip = (code: string): SweepResult => ({ matchId, status: "skipped", code });
  const loaded = await attempt<LoadedMatch | null>(() => store.load(matchId));
  if (!loaded.ok) return skip("storageFailed");
  if (loaded.value === null) return skip("notFound");
  const { record, secret } = loaded.value;
  const ruleset = findRuleset(rulesetFor, record.ruleset);
  if (ruleset === null) return skip("unknownRuleset");
  const result = hostDeadline(ruleset, record, secret, now);
  if (!result.ok) return skip(result.error.code);
  const { effects } = result.value;
  const write: MatchWrite = { record: result.value.record, secret: result.value.secret, frames: result.value.frames };
  // An extension keeps the seq (the game has not moved on); a loss or draw on time or a stand-in is an accepted step.
  const extended = write.record.seq === record.seq;
  const saved = await attempt<SaveResult>(() =>
    extended ? store.saveClock(matchId, record.seq, write.record) : commitStep(store, record, write, now),
  );
  if (!saved.ok) return skip("storageFailed");
  if (saved.value === "conflict") return { matchId, status: "conflict" };
  if (extended) return { matchId, status: "extended" };
  // The same alerts a saved `submit` step queues: the stand-in's move hands the other player their turn.
  await queueAlerts(notify, matchId, write.record.seq, effects, now);
  await keepWaiting(notify, matchId, write, effects);
  if (write.record.status.kind === "over") {
    await writeArchive(archives, ruleset, write.record, write.secret);
    return { matchId, status: "timedOut" };
  }
  return { matchId, status: write.frames.lio.standIn === undefined ? "timedOut" : "answered" };
}

/** The ruleset for `id`, or null when the server does not have it (or the lookup throws). */
function findRuleset(rulesetFor: (id: RulesetId) => Ruleset | null, id: RulesetId): Ruleset | null {
  try {
    return rulesetFor(id) ?? null;
  } catch {
    return null;
  }
}

/** Runs one storage call. A throw or a rejection becomes `{ ok: false }`, with none of the thrown text. */
async function attempt<T>(call: () => Promise<T>): Promise<{ ok: true; value: T } | { ok: false }> {
  try {
    return { ok: true, value: await call() };
  } catch {
    return { ok: false };
  }
}
