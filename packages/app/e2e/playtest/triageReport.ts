// findings.md: a triaged round's findings as a ranked table, then each finding with its evidence and code, the
// planted problems' recall and the warnings (triage.ts).

export type Evidence = {
  source: string;
  tester: string;
  kind: string;
  step: number | null;
  shot: string | null;
  text: string;
};
export type Finding = {
  id: string;
  title: string;
  verdict: string | null;
  runs: number;
  of: number;
  testers: string[];
  backedBySignals: boolean;
  signals: string;
  explanation: string;
  code: { path: string; line: number | null; why: string }[];
  evidence: Evidence[];
};
export type PlantRecallLine = {
  id: string;
  about: string;
  planted: number | null;
  raised: { runs: number; of: number; testers?: string[] };
  inFindings: string[];
  found: boolean;
  misread: { field: string; wrong: number; answered: number } | null;
};
export type TriageResult = {
  runs: number;
  findings: Finding[];
  ungrouped: number;
  warnings: string[];
  plants?: PlantRecallLine[];
};

/** A table cell: backslashes first, so an escaped pipe can't be undone by the text before it. */
export const cell = (s: unknown): string =>
  String(s ?? "")
    .replaceAll("\\", String.raw`\\`)
    .replaceAll("|", String.raw`\|`)
    .replaceAll(/\r?\n/g, " ");
const verdictOf = (f: Finding): string => f.verdict ?? "?";
const codeRef = (c: Finding["code"][number]): string => (c.line ? `${c.path}:${c.line}` : c.path);

function evidenceLine(e: Evidence): string {
  const at = e.step === null ? e.kind : `step ${e.step}`;
  return `- ${[e.tester, at, e.shot].filter(Boolean).join(", ")}: "${e.text}"`;
}

function tableLines(findings: Finding[]): string[] {
  if (!findings.length) return [];
  const rows = findings.map(
    (f) =>
      `| ${f.id} | ${cell(f.title)} | ${verdictOf(f)} | ${f.runs} of ${f.of} | ${f.backedBySignals ? "yes" : "no"} |`,
  );
  return ["| # | Finding | Verdict | Runs | Signals back it |", "|---|---|---|---|---|", ...rows, ""];
}

function findingLines(f: Finding): string[] {
  const lines = [
    `## ${f.id}. ${f.title}`,
    "",
    `**${verdictOf(f)}**, ${f.runs} of ${f.of} runs (${f.testers.join(", ")}).`,
    "",
  ];
  if (f.explanation) lines.push(f.explanation, "");
  if (f.signals) lines.push(`Signals: ${f.signals}`, "");
  lines.push("Evidence:", ...f.evidence.map(evidenceLine));
  if (f.code.length) lines.push("", "Code:", ...f.code.map((c) => `- \`${codeRef(c)}\`: ${c.why}`));
  lines.push("");
  return lines;
}

function plantLines(p: PlantRecallLine): string[] {
  const found = p.found ? `found, in ${p.inFindings.join(", ")}` : "not found by triage";
  const lines = [`- **${p.id}** (${p.about}): ${found}; raised in ${p.raised.runs} of ${p.raised.of} runs' own words.`];
  if (p.misread)
    lines.push(`  - ${p.misread.field} misread in ${p.misread.wrong} of ${p.misread.answered} perception answers.`);
  if (p.planted === 0)
    lines.push("  - planted: 0 changes, so the plant never reached the page: check its target in plants.ts.");
  return lines;
}

/** findings.md: a ranked table, then each finding with its evidence and code. */
export function findingsMarkdown(result: TriageResult, { round = "", model = "" } = {}): string {
  const title = round ? `# Playtest findings: ${round}` : "# Playtest findings";
  const by = model ? `, triaged by ${model}` : "";
  const lines = [
    title,
    "",
    `${result.findings.length} findings from ${result.runs} runs${by}; ${result.ungrouped} complaints in no group.`,
    "",
  ];
  lines.push(...tableLines(result.findings));
  for (const f of result.findings) lines.push(...findingLines(f));
  if (result.plants?.length) lines.push("## Planted problems", "", ...result.plants.flatMap(plantLines), "");
  if (result.warnings.length) lines.push("## Warnings", "", ...result.warnings.map((w) => `- ${w}`), "");
  return lines.join("\n");
}
