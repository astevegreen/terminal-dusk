// Ends the online matches left on older rules when a server with new ones is deployed (docs/workflow.md, "Releasing a
// rules change"). Such a match cannot go on: the server no longer has its ruleset, so every move is refused. A person
// runs this through scripts/end-old-matches.mjs; nothing calls it by itself. With no options it only counts.
//
// A match is ended with `voidMatch`, through the same seq-guarded commit as every move: no winner, nobody rated, and
// the reason `rulesChanged`, which the app puts into words. It prints ruleset ids, counts and match ids, and no more.
import { RULES_CHANGED_REASON } from "@terminal-dusk/host";
import type { ActiveMatch, ActiveMatchStore } from "./activeMatchStore.ts";
import type { MatchStore } from "./store.ts";
import { voidMatch } from "./submit.ts";

export const USAGE = "Usage: end-old-matches [--end <ruleset id> --expect <number of matches>]";

/** How many matches one query lists. */
export const PAGE = 500;

export type EndOldMatchesDeps = {
  store: MatchStore & ActiveMatchStore;
  /** The id of the rules in this checkout, whose matches are never ended. */
  current: string;
  now: () => number;
  out: (line: string) => void;
  err: (line: string) => void;
};

type Options = { kind: "count" } | { kind: "end"; ruleset: string; expected: number };

/** The options in `argv`, or null when they are not exactly none, or both `--end` and `--expect`. */
export function parseOptions(argv: readonly string[]): Options | null {
  if (argv.length === 0) return { kind: "count" };
  if (argv.length !== 4) return null;
  const given = new Map([
    [argv[0], argv[1]],
    [argv[2], argv[3]],
  ]);
  const ruleset = given.get("--end");
  const expect = given.get("--expect");
  if (!ruleset || ruleset.startsWith("--") || !expect || !/^[1-9]\d{0,8}$/.test(expect)) return null;
  return { kind: "end", ruleset, expected: Number(expect) };
}

/** Every active match, a page at a time. */
async function allActive(store: ActiveMatchStore): Promise<ActiveMatch[]> {
  const found: ActiveMatch[] = [];
  for (;;) {
    const page = await store.active(found.at(-1)?.matchId ?? null, PAGE); // NOSONAR: each page starts where the last ended
    if (page.length === 0) return found;
    found.push(...page);
  }
}

/** Runs the tool. Returns the exit code: 0 when it did all it was asked. It never throws. */
export async function runEndOldMatches(argv: readonly string[], deps: EndOldMatchesDeps): Promise<number> {
  const { current, err } = deps;
  const options = parseOptions(argv);
  if (options === null) {
    err(`${USAGE}. Nothing was changed.`);
    return 1;
  }
  if (options.kind === "end" && options.ruleset === current) {
    err(`${current} is this checkout's own ruleset, so its matches can go on. Nothing was changed.`);
    return 1;
  }
  let matches: ActiveMatch[];
  try {
    matches = await allActive(deps.store);
  } catch {
    err("The matches could not be listed. Nothing was changed.");
    return 1;
  }
  return options.kind === "count" ? count(matches, deps) : end(matches, options, deps);
}

/** Prints how many active matches each ruleset has. */
function count(matches: readonly ActiveMatch[], { current, out }: EndOldMatchesDeps): number {
  const perRuleset = new Map<string, number>([[current, 0]]);
  for (const { ruleset } of matches) perRuleset.set(ruleset, (perRuleset.get(ruleset) ?? 0) + 1);
  const old = matches.length - perRuleset.get(current)!;
  out(`Active matches: ${matches.length}. On other rules than this checkout's: ${old}.`);
  for (const [ruleset, total] of perRuleset) {
    out(`  ${total}  ${ruleset}${ruleset === current ? "  (this checkout's rules: never ended)" : ""}`);
  }
  out("Nothing was changed.");
  return 0;
}

/** Ends every active match on `ruleset`, when there are exactly as many as expected. */
async function end(
  matches: readonly ActiveMatch[],
  { ruleset, expected }: { ruleset: string; expected: number },
  { store, now, out, err }: EndOldMatchesDeps,
): Promise<number> {
  const chosen = matches.filter((match) => match.ruleset === ruleset);
  if (chosen.length !== expected) {
    err(`${chosen.length} active matches are on ${ruleset}, not ${expected}. Nothing was changed.`);
    return 1;
  }
  let ended = 0;
  let alreadyOver = 0;
  for (const { matchId } of chosen) {
    const result = await voidMatch({ store }, { matchId, now: now(), reason: RULES_CHANGED_REASON }); // NOSONAR: one match at a time
    if (result.ok) ended++;
    else if (result.error.code === "gameOver") alreadyOver++;
    else err(`Match ${matchId} was not ended: ${result.error.code}.`);
  }
  const left = chosen.length - ended - alreadyOver;
  out(`Ended with no winner: ${ended}. Finished by themselves meanwhile: ${alreadyOver}. Not ended: ${left}.`);
  if (left > 0) err("Run it again with no options to count what is left.");
  return left === 0 ? 0 : 1;
}
