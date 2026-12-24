// The tool that ends online matches left on older rules (docs/workflow.md, "Releasing a rules change"): it only counts
// unless told exactly what to end, never touches a match on the current rules, and ends a match with no result.
import { RULES_CHANGED_REASON } from "@terminal-dusk/host";
import { describe, expect, it } from "vitest";
import { PAGE, parseOptions, runEndOldMatches, USAGE } from "./endOldMatches.ts";
import type { EndOldMatchesDeps } from "./endOldMatches.ts";
import { MemoryStore } from "./store.ts";
import { NOW } from "./test/match.ts";
import { officialRuleset, rankedMatch } from "./test/ranked.ts";

const CURRENT = officialRuleset.id;
const OLD = "rules-before";
const ENDED = { kind: "over", winner: null, reason: RULES_CHANGED_REASON };

/** A store of ranked matches, one for each id given with its ruleset, and what the tool prints. */
function world(matches: Record<string, string>) {
  const store = new MemoryStore();
  for (const [matchId, ruleset] of Object.entries(matches)) {
    const made = rankedMatch({ matchId });
    const { secret, frames } = made;
    store.insert(matchId, { record: { ...made.record, ruleset }, secret, frames });
  }
  const printed: string[] = [];
  const errors: string[] = [];
  const deps: EndOldMatchesDeps = {
    store,
    current: CURRENT,
    now: () => NOW + 5,
    out: (line) => printed.push(line),
    err: (line) => errors.push(line),
  };
  const statusOf = (matchId: string) => store.stored(matchId)!.record.status;
  return { store, deps, printed, errors, statusOf, run: (...argv: string[]) => runEndOldMatches(argv, deps) };
}

const TWO_OLD = { "old-1": OLD, "new-1": CURRENT, "old-2": OLD, "other-1": "rules-long-ago" };

describe("counting", () => {
  it("with no options says how many matches each ruleset has, and changes nothing", async () => {
    const { store, run, printed, errors } = world(TWO_OLD);
    const before = Object.keys(TWO_OLD).map((id) => store.stored(id));
    expect(await run()).toBe(0);
    expect(printed).toEqual([
      "Active matches: 4. On other rules than this checkout's: 3.",
      `  1  ${CURRENT}  (this checkout's rules: never ended)`,
      `  2  ${OLD}`,
      "  1  rules-long-ago",
      "Nothing was changed.",
    ]);
    expect(errors).toEqual([]);
    expect(Object.keys(TWO_OLD).map((id) => store.stored(id))).toEqual(before);
  });

  it("does not count a match that is over", async () => {
    const { run, printed } = world({ "old-1": OLD });
    expect(await run("--end", OLD, "--expect", "1")).toBe(0);
    printed.length = 0;
    await run();
    expect(printed[0]).toBe("Active matches: 0. On other rules than this checkout's: 0.");
  });

  it("counts past one page, and past a server that gives shorter pages than asked for", async () => {
    const { store, run, printed } = world(Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`old-${n}`, OLD])));
    const active = store.active.bind(store);
    store.active = (after, limit) => {
      expect(limit).toBe(PAGE);
      return active(after, 2);
    };
    expect(await run()).toBe(0);
    expect(printed).toContain(`  5  ${OLD}`);
  });
});

describe("ending", () => {
  it("ends the named ruleset's matches with no winner and nobody rated, and no other match", async () => {
    const { store, run, printed, statusOf } = world(TWO_OLD);
    expect(await run("--expect", "2", "--end", OLD)).toBe(0);
    expect(printed).toEqual(["Ended with no winner: 2. Finished by themselves meanwhile: 0. Not ended: 0."]);
    expect(statusOf("old-1")).toEqual(ENDED);
    expect(statusOf("old-2")).toEqual(ENDED);
    expect(statusOf("new-1")).toEqual({ kind: "active" });
    expect(statusOf("other-1")).toEqual({ kind: "active" });
    expect(store.ratingChanges("old-1")).toEqual([]);
    expect(await store.ratings(["alice", "bob"])).toEqual([]);
  });

  const refused: [string, string[], RegExp][] = [
    ["the checkout's own ruleset", ["--end", CURRENT, "--expect", "1"], /own ruleset/],
    ["another count than expected", ["--end", OLD, "--expect", "3"], /2 active matches are on rules-before, not 3/],
    ["a ruleset no match is on", ["--end", "rules-typo", "--expect", "2"], /0 active matches/],
    ["--end with no count", ["--end", OLD], /Usage/],
    ["a count of nothing", ["--end", OLD, "--expect", "0"], /Usage/],
    ["a count that is not a whole number", ["--end", OLD, "--expect", "2x"], /Usage/],
    ["an unknown option", ["--all"], /Usage/],
  ];
  for (const [what, argv, message] of refused)
    it(`refuses ${what}, and changes nothing`, async () => {
      const { run, errors, printed, statusOf } = world(TWO_OLD);
      expect(await run(...argv)).toBe(1);
      expect(errors).toHaveLength(1);
      expect(errors[0]).toMatch(message);
      expect(errors[0]).toContain("Nothing was changed.");
      expect(printed).toEqual([]);
      for (const id of Object.keys(TWO_OLD)) expect(statusOf(id)).toEqual({ kind: "active" });
    });

  it("a match that moved on meanwhile is named, left as it is, and ended by the next run", async () => {
    const { store, run, errors, printed, statusOf } = world(TWO_OLD);
    const commit = store.commit.bind(store);
    store.commit = (matchId, seq, write) =>
      matchId === "old-1" ? Promise.resolve("conflict") : commit(matchId, seq, write);
    expect(await run("--end", OLD, "--expect", "2")).toBe(1);
    expect(errors[0]).toBe("Match old-1 was not ended: staleSeq.");
    expect(printed[0]).toContain("Not ended: 1.");
    expect(statusOf("old-1")).toEqual({ kind: "active" });
    expect(statusOf("old-2")).toEqual(ENDED);
    store.commit = commit;
    expect(await run("--end", OLD, "--expect", "1")).toBe(0);
    expect(statusOf("old-1")).toEqual(ENDED);
  });

  it("a match that finished by itself meanwhile keeps its result", async () => {
    const { store, run, printed } = world({ "old-1": OLD });
    const load = store.load.bind(store);
    store.load = async (matchId) => {
      const loaded = (await load(matchId))!;
      return { ...loaded, record: { ...loaded.record, status: { kind: "over", winner: "lio", reason: "resigned" } } };
    };
    expect(await run("--end", OLD, "--expect", "1")).toBe(0);
    expect(printed).toEqual(["Ended with no winner: 0. Finished by themselves meanwhile: 1. Not ended: 0."]);
  });

  it("a list that can't be read ends nothing, and says nothing of why", async () => {
    const { store, run, errors } = world(TWO_OLD);
    store.active = () => Promise.reject(new Error("a row with a secret"));
    expect(await run("--end", OLD, "--expect", "2")).toBe(1);
    expect(errors).toEqual(["The matches could not be listed. Nothing was changed."]);
  });
});

describe("parseOptions", () => {
  it("knows counting and ending only", () => {
    expect(parseOptions([])).toEqual({ kind: "count" });
    expect(parseOptions(["--end", OLD, "--expect", "12"])).toEqual({ kind: "end", ruleset: OLD, expected: 12 });
    expect(parseOptions(["--end", "--expect", "--expect", "2"])).toBeNull();
    expect(USAGE).toContain("--expect");
  });
});
