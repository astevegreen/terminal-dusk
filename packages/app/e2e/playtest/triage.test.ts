// Triage of a round (triage.ts, dossier.ts): every complaint gets an id, the agent only groups ids, and the harness
// counts the runs behind each group, so a count is never the model's guess.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildDossier, loadRound } from "./dossier.ts";
import {
  FINDINGS_SCHEMA,
  TRIAGE_SYSTEM,
  normalizeFindings,
  parseTriageArgs,
  roundPlants,
  triageAnswer,
  triageArgs,
  triagePrompt,
} from "./triage.ts";
import { cell, findingsMarkdown } from "./triageReport.ts";

const truth = (over: Record<string, unknown> = {}) => ({
  inGame: true,
  screen: "game",
  side: "lio",
  turn: 2,
  era: "era-1",
  score: -1,
  escalation: 3,
  status: "active",
  decisionKind: "pickCard",
  handCount: 5,
  lastLog: "SAE plays a card for its points.",
  seq: 14,
  ...over,
});

/** A round folder on disk: two testers, one with a cited note, a stall and a debrief. */
function fixtureRound(): string {
  const dir = mkdtempSync(join(tmpdir(), "triage-"));
  const tester = (name: string, summary: object, signals: object, actions: object[]): void => {
    mkdirSync(join(dir, name));
    writeFileSync(join(dir, name, "summary.json"), JSON.stringify(summary));
    writeFileSync(join(dir, name, "signals.json"), JSON.stringify(signals));
    writeFileSync(join(dir, name, "actions.jsonl"), actions.map((a) => JSON.stringify(a)).join("\n") + "\n");
  };
  tester(
    "haiku-newcomer-r1",
    {
      model: "haiku",
      persona: "newcomer",
      ended: "quit",
      quitReason: "I could not tell what the numbers at the top meant",
      notes: [
        { step: 2, text: "Which button plays the card?" },
        { step: 3, text: "Nice map." },
      ],
      lastTruth: truth({ turn: 3 }),
      debrief: {
        confusing: ["the track at the top"],
        stuck: [],
        frustrating: ["clicking cards did nothing"],
        one_change: "a first-turn guide",
        keep_playing: "no",
        rating: 4,
        how_you_think_it_works: { winning: "most points", escalation: null, events_vs_actions: null },
      },
    },
    {
      arc: { inGame: 1 },
      stalls: [{ from: 2, to: 5, length: 3, screen: "game", inputs: ["click on game"] }],
      noEffect: [],
      perception: null,
    },
    [
      { step: 1, tool: "click", args: {}, shot: "shots/0001.jpg", truth: { inGame: false, screen: "home" } },
      { step: 2, tool: "click", args: {}, shot: "shots/0002.jpg", truth: truth() },
      { step: 2, tool: "note", text: "Which button plays the card?" },
      { step: 3, tool: "click", args: {}, shot: "shots/0003.jpg", truth: truth() },
    ],
  );
  tester(
    "haiku-newcomer-r2",
    {
      model: "haiku",
      persona: "newcomer",
      ended: "error_max_turns",
      notes: [{ step: 4, text: "No idea how to play a card." }],
      debrief: { confusing: [] },
    },
    { arc: {}, stalls: [], noEffect: [] },
    [{ step: 4, tool: "look", shot: "shots/0004.jpg", truth: truth({ screen: "dialog: Card" }) }],
  );
  mkdirSync(join(dir, "probe-1"));
  writeFileSync(
    join(dir, "round.json"),
    JSON.stringify({ opts: { game: "purchase" }, arc: { reached: {} }, agreement: { runs: 2 } }),
  );
  return dir;
}

describe("triage", () => {
  it("gives every complaint an id, with the input and state its note was written beside", () => {
    const dossier = buildDossier(loadRound(fixtureRound()));
    expect(dossier.runs).toBe(2);
    expect(dossier.game).toBe("purchase");
    const [t1, t2] = dossier.testers;
    expect(t1!.folder).toBe("haiku-newcomer-r1");
    expect(t1!.complaints.map((c) => c.id)).toEqual([
      "t1.n2",
      "t1.n3",
      "t1.confusing.0",
      "t1.frustrating.0",
      "t1.one_change",
      "t1.quit",
    ]);
    expect(t1!.complaints[0]!.at).toMatchObject({
      tool: "click",
      shot: "shots/0002.jpg",
      truth: { turn: 2, era: "era-1", score: -1, escalation: 3, side: "lio" },
    });
    expect(t1!.complaints[0]!.at?.truth).not.toHaveProperty("seq");
    expect(t1!.thinksItWorks).toEqual({ winning: "most points", escalation: null, events_vs_actions: null });
    expect(t2!.complaints.map((c) => c.id)).toEqual(["t2.n4"]);
    expect(t2!.complaints[0]!.at?.truth).toMatchObject({ screen: "dialog: Card" });
    expect(t1!.stalls).toHaveLength(1);
    expect(triagePrompt(dossier)).toContain('"t1.quit"');
  });

  it("counts runs from the ids, drops unknown ones, and ranks by runs, then signals, then real", () => {
    const dossier = buildDossier(loadRound(fixtureRound()));
    const finding = (title: string, sources: string[], verdict: string, backedBySignals: boolean) => ({
      title,
      sources,
      verdict,
      backedBySignals,
      signals: "",
      explanation: "",
      code: [],
    });
    const answer = {
      findings: [
        finding("Too few turns", ["t1.frustrating.0"], "by-design", false),
        finding("Ghost", ["t9.n1"], "real", true),
        finding("Map", ["t1.n3"], "real", true),
        {
          ...finding("Playing a card is hard to find", ["t1.n2", "t1.quit", "t2.n4", "t2.n4", "nope"], "real", true),
          signals: "a stall on game at steps 2-5",
          explanation: "y",
          code: [{ path: "packages/app/src/game/handStrip.tsx", line: 12, why: "no hint" }],
        },
      ],
    };
    const r = normalizeFindings(answer, dossier);
    expect(r.findings.map((f) => [f.id, f.title, f.runs])).toEqual([
      ["F1", "Playing a card is hard to find", 2],
      ["F2", "Map", 1],
      ["F3", "Too few turns", 1],
    ]);
    expect(cell("a\\|b|c\nd")).toBe(String.raw`a\\\|b\|c d`);
    expect(r.findings[0]!.evidence.map((e) => [e.tester, e.step, e.shot])).toEqual([
      ["haiku-newcomer-r1", 2, "shots/0002.jpg"],
      ["haiku-newcomer-r1", null, null],
      ["haiku-newcomer-r2", 4, "shots/0004.jpg"],
    ]);
    expect(r.warnings).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/unknown complaint id nope/),
        expect.stringMatching(/Ghost.*dropped/),
      ]),
    );
    expect(r.ungrouped).toBe(2);
    const md = findingsMarkdown(r, { round: "r", model: "opus" });
    expect(md).toContain("| F1 | Playing a card is hard to find | real | 2 of 2 | yes |");
    expect(md).toContain('- haiku-newcomer-r1, step 2, shots/0002.jpg: "Which button plays the card?"');
    expect(md).toContain("`packages/app/src/game/handStrip.tsx:12`: no hint");
    expect(normalizeFindings(null, dossier).findings).toEqual([]);
  });

  it("runs read-only in the repo with a JSON schema, and reads the structured answer first", () => {
    const args = triageArgs({ model: "opus" });
    const at = (flag: string): string => args[args.indexOf(flag) + 1]!;
    expect(at("--tools")).toBe("Read,Grep,Glob");
    expect(at("--allowedTools")).toBe("Read,Grep,Glob");
    expect(JSON.parse(at("--settings"))).toMatchObject({ disableAllHooks: true });
    expect(JSON.parse(at("--json-schema"))).toEqual(FINDINGS_SCHEMA);
    expect(args).toContain("--strict-mcp-config");
    expect(args).not.toContain("--mcp-config");
    expect(triageAnswer({ result: { type: "result", structured_output: { findings: [] } }, lastText: "" })).toEqual({
      findings: [],
    });
    expect(triageAnswer({ result: { type: "result", result: 'Here: {"findings": [1]}' }, lastText: "" })).toEqual({
      findings: [1],
    });
    expect(triageAnswer({ result: null, lastText: "nothing" })).toBeNull();
  });

  it("sends the agent to the design docs for by-design checks", () => {
    expect(TRIAGE_SYSTEM).toContain("docs/design/");
    expect(TRIAGE_SYSTEM).toContain("packages/engine");
    expect(TRIAGE_SYSTEM).toContain("thinksItWorks");
  });

  it("parses its own arguments", () => {
    expect(parseTriageArgs(["r", "--model", "sonnet"])).toEqual({ roundDir: "r", model: "sonnet", timeoutMin: 20 });
    expect(() => parseTriageArgs([])).toThrow(/usage/);
    expect(() => parseTriageArgs(["a", "b"])).toThrow(/One round folder/);
    expect(() => parseTriageArgs(["a", "--timeout-min", "0"])).toThrow(/above 0/);
  });

  it("names each plant a round played with, and the most changes it made on any page", () => {
    const testers = [
      { summary: { plant: { id: "hide-turn", planted: 0 } } },
      { summary: { plant: { id: "hide-turn", planted: 2 } } },
      { summary: {} },
    ];
    expect(roundPlants(testers)).toEqual([{ id: "hide-turn", planted: 2 }]);
  });
});
