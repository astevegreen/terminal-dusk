// Before and after (compare.ts): a round set beside an earlier one, milestone by milestone and finding by finding.
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { compareFindings, compareRoundDirs, similarity } from "./compare.ts";
import type { ComparedFinding } from "./compare.ts";

const reach = (testers: number, of = 2, medianStep: number | null = testers ? 5 : null) => ({
  testers,
  of,
  medianStep,
});
const finding = (title: string, explanation = "", runs = 1, code: { path: string }[] = []): ComparedFinding => ({
  title,
  explanation,
  runs,
  of: 2,
  code,
});

describe("before and after", () => {
  it("pairs differently worded findings about one problem, and leaves unrelated ones apart", () => {
    const a = finding("The Escalation track and its crisis are never explained");
    const b = finding("Escalation track shows a crisis number that nobody has explained");
    const c = finding("The hand strip hides the second card behind the menu");
    expect(similarity(a, b).match).toBe(true);
    expect(similarity(a, c).match).toBe(false);
    const sameFile = finding("Turn counter unclear", "", 1, [{ path: "packages/app/src/game/statusStrip.tsx" }]);
    const other = finding("Which turn it is", "", 1, [{ path: "packages/app/src/game/statusStrip.tsx" }]);
    expect(similarity(sameFile, other).sameFile).toBe(true);
    // The closest pair is taken first, and each earlier finding pairs once.
    const { rows, gone } = compareFindings([c, a], [b, finding("The scoring walk plays too fast to follow")]);
    expect(rows.map((r) => r.before?.title ?? "new")).toEqual(["new", b.title]);
    expect(gone.map((g) => g.title)).toEqual(["The scoring walk plays too fast to follow"]);
  });

  it("writes compare.md beside the newer round, with or without triage", () => {
    const root = mkdtempSync(join(tmpdir(), "compare-"));
    const round = (name: string, reached: Record<string, ReturnType<typeof reach>>, findings?: unknown): string => {
      const dir = join(root, name);
      mkdirSync(dir);
      const agreement = {
        runs: 2,
        noEffect: name === "old" ? [{ input: "click on game", runs: 2 }] : [],
        stallScreens: [],
      };
      const furthestTurn = name === "old" ? { median: 1, max: 2 } : { median: 3, max: 3 };
      writeFileSync(join(dir, "round.json"), JSON.stringify({ arc: { reached, furthestTurn }, agreement }));
      if (findings) writeFileSync(join(dir, "findings.json"), JSON.stringify(findings));
      return dir;
    };
    const old = round(
      "old",
      { inGame: reach(2), gameOver: reach(0) },
      {
        findings: [finding("Escalation is never explained", "", 2)],
      },
    );
    const now = round(
      "now",
      { inGame: reach(2), gameOver: reach(1) },
      {
        findings: [finding("Escalation and crisis are not explained", "", 1)],
        plants: [],
      },
    );
    const c = compareRoundDirs(now, old);
    expect(c.arc.find((r) => r.milestone === "gameOver")?.change).toBe("+50 pts");
    expect(c.arc.find((r) => r.milestone === "inGame")?.change).toBe("=");
    expect(c.agreement.noEffect).toEqual([{ input: "click on game", before: "2/2", now: "–" }]);
    expect(c.findings?.rows[0]?.before?.title).toBe("Escalation is never explained");
    const md = readFileSync(join(now, "compare.md"), "utf8");
    expect(md).toContain("| gameOver | 0/2 | 1/2 (step 5) | +50 pts |");
    expect(md).toContain("Furthest turn: median 1, max 2 before, median 3, max 3 now.");
    expect(md).toContain("| Escalation and crisis are not explained | 1/2 | Escalation is never explained | 2/2 |");
    expect((JSON.parse(readFileSync(join(now, "compare.json"), "utf8")) as { before: string }).before).toBe("old");
    const bare = round("bare", { inGame: reach(1) });
    compareRoundDirs(bare, old);
    expect(readFileSync(join(bare, "compare.md"), "utf8")).toContain("run triage on it to compare findings");
  });
});
